use sqlx::{
    any::{install_default_drivers, AnyPoolOptions},
    migrate::Migrator,
    AnyPool,
};
use std::{
    env,
    net::{IpAddr, SocketAddr},
    path::{Path, PathBuf},
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DatabaseEngine {
    PostgreSql,
    MariaDb,
}

impl DatabaseEngine {
    pub fn from_env() -> Result<Self, Box<dyn std::error::Error>> {
        match env::var("KONEKO_DATABASE")
            .unwrap_or_else(|_| "postgres".to_owned())
            .trim()
            .to_ascii_lowercase()
            .as_str()
        {
            "postgres" | "postgresql" => Ok(Self::PostgreSql),
            "mariadb" | "mysql" => Ok(Self::MariaDb),
            _ => Err("KONEKO_DATABASE harus postgres atau mariadb.".into()),
        }
    }

    pub fn validate_url(self, url: &str) -> Result<(), Box<dyn std::error::Error>> {
        let parsed = url::Url::parse(url)?;
        let valid = match self {
            Self::PostgreSql => parsed.scheme() == "postgres" || parsed.scheme() == "postgresql",
            Self::MariaDb => {
                let host = parsed.host_str().unwrap_or_default();
                parsed.scheme() == "mysql"
                    && (host.eq_ignore_ascii_case("localhost")
                        || host
                            .parse::<IpAddr>()
                            .map(|address| address.is_loopback())
                            .unwrap_or(false))
            }
        };
        if !valid {
            let message = match self {
                Self::PostgreSql => {
                    "DATABASE_URL harus menggunakan skema postgres:// atau postgresql://."
                }
                Self::MariaDb => {
                    "DATABASE_URL MariaDB uji harus memakai mysql:// dan host localhost."
                }
            };
            return Err(message.into());
        }
        Ok(())
    }

    pub fn validate_bind(self, address: SocketAddr) -> Result<(), Box<dyn std::error::Error>> {
        if self == Self::MariaDb && !address.ip().is_loopback() {
            return Err("Mode uji MariaDB hanya boleh bind ke localhost.".into());
        }
        Ok(())
    }

    pub fn validate_environment(self, environment: &str) -> Result<(), Box<dyn std::error::Error>> {
        if environment == "production" && self != Self::PostgreSql {
            return Err(
                "MariaDB/MySQL hanya untuk uji coba development; production wajib PostgreSQL."
                    .into(),
            );
        }
        Ok(())
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::PostgreSql => "postgres",
            Self::MariaDb => "mariadb",
        }
    }
}

pub async fn connect_pool(url: &str, max_connections: u32) -> Result<AnyPool, sqlx::Error> {
    install_default_drivers();
    AnyPoolOptions::new()
        .max_connections(max_connections)
        .connect(url)
        .await
}

pub async fn run_migrations(
    engine: DatabaseEngine,
    pool: &AnyPool,
) -> Result<(), Box<dyn std::error::Error>> {
    Migrator::new(migration_directory(engine))
        .await?
        .run(pool)
        .await?;
    Ok(())
}

fn migration_directory(engine: DatabaseEngine) -> PathBuf {
    let migration_path = match engine {
        DatabaseEngine::PostgreSql => "migrations",
        DatabaseEngine::MariaDb => "migrations/mariadb",
    };
    Path::new(env!("CARGO_MANIFEST_DIR")).join(migration_path)
}

#[cfg(test)]
mod tests {
    use super::DatabaseEngine;

    #[test]
    fn database_engine_accepts_only_matching_connection_urls() {
        assert!(DatabaseEngine::MariaDb
            .validate_url("mysql://test-user:test-password@127.0.0.1/koneko_pos")
            .is_ok());
        assert!(DatabaseEngine::MariaDb
            .validate_url("postgres://test-user:test-password@127.0.0.1/koneko_pos")
            .is_err());
        assert!(DatabaseEngine::MariaDb
            .validate_url("mysql://test-user:test-password@db.example/koneko_pos")
            .is_err());
        assert!(DatabaseEngine::PostgreSql
            .validate_url("postgres://test-user:test-password@db.example/koneko_pos")
            .is_ok());
        assert!(DatabaseEngine::PostgreSql
            .validate_url("mysql://test-user:test-password@127.0.0.1/koneko_pos")
            .is_err());
        assert!(DatabaseEngine::MariaDb
            .validate_environment("development")
            .is_ok());
        assert!(DatabaseEngine::MariaDb
            .validate_environment("production")
            .is_err());
        assert!(DatabaseEngine::PostgreSql
            .validate_environment("production")
            .is_ok());
        assert!(DatabaseEngine::MariaDb
            .validate_bind("127.0.0.1:8080".parse().unwrap())
            .is_ok());
        assert!(DatabaseEngine::MariaDb
            .validate_bind("0.0.0.0:8080".parse().unwrap())
            .is_err());
    }

    #[tokio::test]
    async fn each_database_engine_has_its_own_migration_set() {
        let postgres =
            sqlx::migrate::Migrator::new(super::migration_directory(DatabaseEngine::PostgreSql))
                .await
                .expect("PostgreSQL migrations must load");
        let mariadb =
            sqlx::migrate::Migrator::new(super::migration_directory(DatabaseEngine::MariaDb))
                .await
                .expect("MariaDB test migrations must load");

        assert_eq!(postgres.iter().count(), 2);
        assert_eq!(mariadb.iter().count(), 1);
    }
}

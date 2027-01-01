use koneko_pos_server::database::{connect_pool, run_migrations, DatabaseEngine};
use koneko_pos_server::{app, AppState};
use std::{env, net::SocketAddr};
use tower_http::{
    cors::{AllowOrigin, CorsLayer},
    trace::TraceLayer,
};
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();

    let environment = env::var("KONEKO_ENV")
        .unwrap_or_else(|_| "development".to_owned())
        .to_ascii_lowercase();
    if !matches!(environment.as_str(), "development" | "production") {
        return Err("KONEKO_ENV harus development atau production.".into());
    }
    let database_engine = DatabaseEngine::from_env()?;
    database_engine.validate_environment(&environment)?;
    let database_url = required_env("DATABASE_URL")?;
    database_engine.validate_url(&database_url)?;
    let migrator_url = env::var("MIGRATOR_DATABASE_URL").ok();
    if environment == "production" && migrator_url.is_none() {
        return Err("MIGRATOR_DATABASE_URL wajib diatur di production.".into());
    }

    let migration_url = migrator_url.as_deref().unwrap_or(&database_url);
    database_engine.validate_url(migration_url)?;
    let migration_pool = connect_pool(migration_url, 2).await?;
    run_migrations(database_engine, &migration_pool).await?;
    if migrator_url.is_some() {
        migration_pool.close().await;
    } else {
        tracing::warn!(
            "Memakai DATABASE_URL untuk migrasi; pisahkan role migrator pada deployment."
        );
    }

    let db = connect_pool(&database_url, 10).await?;
    if database_engine == DatabaseEngine::PostgreSql {
        validate_database_role(&db, &environment).await?;
    } else {
        tracing::warn!("Mode uji coba MariaDB aktif; PostgreSQL RLS tidak tersedia. Jangan gunakan untuk production.");
    }

    let jwt_secret = required_env("JWT_SECRET")?.into_bytes();
    if jwt_secret.len() < 32 {
        return Err("JWT_SECRET harus sedikitnya 32 byte acak.".into());
    }
    let address: SocketAddr = env::var("KONEKO_BIND")
        .unwrap_or_else(|_| "127.0.0.1:8080".to_owned())
        .parse()?;
    database_engine.validate_bind(address)?;
    let cors = cors_layer()?;
    let app = app(AppState::new(db, database_engine, jwt_secret))
        .layer(cors)
        .layer(TraceLayer::new_for_http());
    let listener = tokio::net::TcpListener::bind(address).await?;
    tracing::info!(%address, "Koneko POS API siap.");
    axum::serve(listener, app).await?;
    Ok(())
}

async fn validate_database_role(
    pool: &sqlx::AnyPool,
    environment: &str,
) -> Result<(), Box<dyn std::error::Error>> {
    let elevated: bool = sqlx::query_scalar(
        "SELECT rolsuper OR rolbypassrls
         FROM pg_roles WHERE rolname = current_user",
    )
    .fetch_one(pool)
    .await?;
    if elevated && environment == "production" {
        return Err("Role DATABASE_URL tidak boleh superuser atau BYPASSRLS.".into());
    }
    if elevated {
        tracing::warn!("Role database development melewati kebijakan RLS.");
    }
    Ok(())
}

fn cors_layer() -> Result<CorsLayer, Box<dyn std::error::Error>> {
    let configured = env::var("KONEKO_ALLOWED_ORIGINS").unwrap_or_else(|_| {
        "http://localhost:1420,tauri://localhost,http://tauri.localhost".to_owned()
    });
    if configured.trim() == "*" {
        return Err("KONEKO_ALLOWED_ORIGINS harus berisi origin tertentu, bukan wildcard.".into());
    }
    let origins = configured
        .split(',')
        .map(|origin| origin.trim().parse())
        .collect::<Result<Vec<axum::http::HeaderValue>, _>>()?;
    if origins.is_empty() {
        return Err("KONEKO_ALLOWED_ORIGINS tidak boleh kosong.".into());
    }
    Ok(CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_methods([
            axum::http::Method::GET,
            axum::http::Method::POST,
            axum::http::Method::PATCH,
        ])
        .allow_headers([
            axum::http::header::AUTHORIZATION,
            axum::http::header::CONTENT_TYPE,
        ]))
}

fn required_env(name: &str) -> Result<String, Box<dyn std::error::Error>> {
    env::var(name).map_err(|_| format!("{name} wajib diatur.").into())
}

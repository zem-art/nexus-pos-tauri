use nexus_pos_server::bootstrap_superadmin;
use sqlx::postgres::PgPoolOptions;
use std::env;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    let database_url = env::var("MIGRATOR_DATABASE_URL")
        .or_else(|_| env::var("DATABASE_URL"))
        .map_err(|_| "MIGRATOR_DATABASE_URL atau DATABASE_URL wajib diatur.")?;
    let username = required_env("NEXUS_SUPERADMIN_USERNAME")?;
    let display_name = required_env("NEXUS_SUPERADMIN_NAME")?;
    let password = required_env("NEXUS_SUPERADMIN_PASSWORD")?;
    let pool = PgPoolOptions::new()
        .max_connections(1)
        .connect(&database_url)
        .await?;
    sqlx::migrate!("./migrations").run(&pool).await?;
    bootstrap_superadmin(&pool, &username, &display_name, &password)
        .await
        .map_err(|error| format!("Bootstrap Super Admin gagal: {error}"))?;
    println!("Super Admin dibuat jika username tersebut belum terdaftar.");
    pool.close().await;
    Ok(())
}

fn required_env(name: &str) -> Result<String, Box<dyn std::error::Error>> {
    env::var(name).map_err(|_| format!("{name} wajib diatur.").into())
}

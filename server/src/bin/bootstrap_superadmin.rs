use koneko_pos_server::bootstrap_superadmin;
use koneko_pos_server::database::{connect_pool, run_migrations, DatabaseEngine};
use std::env;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    let database_engine = DatabaseEngine::from_env()?;
    let environment = env::var("KONEKO_ENV")
        .unwrap_or_else(|_| "development".to_owned())
        .trim()
        .to_ascii_lowercase();
    if !matches!(environment.as_str(), "development" | "production") {
        return Err("KONEKO_ENV harus development atau production.".into());
    }
    database_engine.validate_environment(&environment)?;
    let database_url = env::var("MIGRATOR_DATABASE_URL")
        .or_else(|_| env::var("DATABASE_URL"))
        .map_err(|_| "MIGRATOR_DATABASE_URL atau DATABASE_URL wajib diatur.")?;
    database_engine.validate_url(&database_url)?;
    let username = required_env("KONEKO_SUPERADMIN_USERNAME")?;
    let display_name = required_env("KONEKO_SUPERADMIN_NAME")?;
    let password = required_env("KONEKO_SUPERADMIN_PASSWORD")?;
    let pool = connect_pool(&database_url, 1).await?;
    run_migrations(database_engine, &pool).await?;
    bootstrap_superadmin(&pool, database_engine, &username, &display_name, &password)
        .await
        .map_err(|error| format!("Bootstrap Super Admin gagal: {error}"))?;
    println!("Super Admin dibuat jika username tersebut belum terdaftar.");
    pool.close().await;
    Ok(())
}

fn required_env(name: &str) -> Result<String, Box<dyn std::error::Error>> {
    env::var(name).map_err(|_| format!("{name} wajib diatur.").into())
}

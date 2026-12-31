pub mod database;
mod error;
mod model;
mod routes;
mod security;

use database::DatabaseEngine;
use sqlx::AnyPool;
use std::sync::Arc;

#[derive(Clone)]
pub struct AppState {
    db: AnyPool,
    database_engine: DatabaseEngine,
    jwt_secret: Arc<Vec<u8>>,
}

impl AppState {
    pub fn new(db: AnyPool, database_engine: DatabaseEngine, jwt_secret: Vec<u8>) -> Self {
        Self {
            db,
            database_engine,
            jwt_secret: Arc::new(jwt_secret),
        }
    }
}

pub fn app(state: AppState) -> axum::Router {
    routes::router(state)
}

pub async fn bootstrap_superadmin(
    pool: &AnyPool,
    database_engine: DatabaseEngine,
    username: &str,
    display_name: &str,
    password: &str,
) -> Result<(), String> {
    routes::bootstrap_superadmin(pool, database_engine, username, display_name, password)
        .await
        .map_err(|_| "Pembuatan Super Admin gagal.".to_owned())
}

mod error;
mod model;
mod routes;
mod security;

use sqlx::PgPool;
use std::sync::Arc;

#[derive(Clone)]
pub struct AppState {
    db: PgPool,
    jwt_secret: Arc<Vec<u8>>,
}

impl AppState {
    pub fn new(db: PgPool, jwt_secret: Vec<u8>) -> Self {
        Self {
            db,
            jwt_secret: Arc::new(jwt_secret),
        }
    }
}

pub fn app(state: AppState) -> axum::Router {
    routes::router(state)
}

pub async fn bootstrap_superadmin(
    pool: &PgPool,
    username: &str,
    display_name: &str,
    password: &str,
) -> Result<(), String> {
    routes::bootstrap_superadmin(pool, username, display_name, password)
        .await
        .map_err(|_| "Pembuatan Super Admin gagal.".to_owned())
}

use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde::Serialize;

#[derive(Debug)]
pub enum ApiError {
    BadRequest(&'static str),
    Unauthorized,
    Forbidden,
    NotFound,
    Conflict(&'static str),
    Internal,
}

#[derive(Serialize)]
struct ErrorBody {
    code: &'static str,
    error: &'static str,
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, code, message) = match self {
            Self::BadRequest(message) => (StatusCode::BAD_REQUEST, "bad_request", message),
            Self::Unauthorized => (
                StatusCode::UNAUTHORIZED,
                "unauthorized",
                "Kredensial atau sesi tidak valid.",
            ),
            Self::Forbidden => (StatusCode::FORBIDDEN, "forbidden", "Akses ditolak."),
            Self::NotFound => (StatusCode::NOT_FOUND, "not_found", "Data tidak ditemukan."),
            Self::Conflict(message) => (StatusCode::CONFLICT, "conflict", message),
            Self::Internal => {
                tracing::error!("Permintaan gagal karena kesalahan internal.");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "internal_error",
                    "Terjadi kesalahan server.",
                )
            }
        };

        (
            status,
            Json(ErrorBody {
                code,
                error: message,
            }),
        )
            .into_response()
    }
}

impl From<sqlx::Error> for ApiError {
    fn from(error: sqlx::Error) -> Self {
        if let sqlx::Error::Database(database_error) = &error {
            if matches!(
                database_error.code().as_deref(),
                Some("23505") | Some("1062")
            ) {
                return Self::Conflict("Kode company atau username sudah digunakan.");
            }
        }
        tracing::error!(error = %error, "Operasi database gagal.");
        Self::Internal
    }
}

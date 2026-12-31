use crate::{error::ApiError, model::Role};
use argon2::{
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use password_hash::rand_core::OsRng;
use serde::{Deserialize, Serialize};
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

pub const TOKEN_LIFETIME_SECONDS: i64 = 8 * 60 * 60;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Claims {
    pub sub: Uuid,
    pub company_id: Option<Uuid>,
    pub role: Role,
    pub exp: usize,
}

pub fn hash_password(password: &str) -> Result<String, ApiError> {
    validate_password(password)?;
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .map_err(|_| ApiError::Internal)
}

pub fn verify_password(password: &str, encoded: &str) -> Result<bool, ApiError> {
    let hash = PasswordHash::new(encoded).map_err(|_| ApiError::Internal)?;
    Ok(Argon2::default()
        .verify_password(password.as_bytes(), &hash)
        .is_ok())
}

pub fn validate_password(password: &str) -> Result<(), ApiError> {
    if password.chars().count() < 12 || password.len() > 256 {
        return Err(ApiError::BadRequest(
            "Password harus 12 sampai 256 karakter.",
        ));
    }
    Ok(())
}

pub fn create_token(
    user_id: Uuid,
    company_id: Option<Uuid>,
    role: Role,
    secret: &[u8],
) -> Result<(String, i64), ApiError> {
    let issued_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| ApiError::Internal)?
        .as_secs() as i64;
    let expires_at = issued_at + TOKEN_LIFETIME_SECONDS;
    let claims = Claims {
        sub: user_id,
        company_id,
        role,
        exp: expires_at as usize,
    };
    let token = encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(secret),
    )
    .map_err(|_| ApiError::Internal)?;
    Ok((token, expires_at))
}

pub fn decode_token(token: &str, secret: &[u8]) -> Result<Claims, ApiError> {
    decode::<Claims>(
        token,
        &DecodingKey::from_secret(secret),
        &Validation::default(),
    )
    .map(|data| data.claims)
    .map_err(|_| ApiError::Unauthorized)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn password_hash_verifies_only_the_original_password() {
        let encoded = hash_password("Strong-password-123").expect("hash");
        assert!(verify_password("Strong-password-123", &encoded).expect("verify"));
        assert!(!verify_password("different-password", &encoded).expect("verify"));
    }

    #[test]
    fn rejects_short_passwords() {
        assert!(validate_password("too-short").is_err());
    }

    #[test]
    fn signed_token_carries_company_and_role() {
        let company_id = Uuid::new_v4();
        let user_id = Uuid::new_v4();
        let (token, _) = create_token(
            user_id,
            Some(company_id),
            Role::Cashier,
            b"0123456789abcdef0123456789abcdef",
        )
        .expect("token");
        let claims = decode_token(&token, b"0123456789abcdef0123456789abcdef").expect("decode");
        assert_eq!(claims.sub, user_id);
        assert_eq!(claims.company_id, Some(company_id));
        assert_eq!(claims.role, Role::Cashier);
        assert!(decode_token(&token, b"incorrect-secret-0123456789abcdef").is_err());
    }
}

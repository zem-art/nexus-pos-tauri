use crate::{
    error::ApiError,
    model::{
        AuditEventRecord, BusinessType, CompanyRecord, CompanySummary, CompanyUserRecord,
        FeatureRecord, LoginResponse, Role, SessionUser,
    },
    security::{create_token, decode_token, hash_password, verify_password, Claims},
    AppState,
};
use axum::{
    extract::{Path, State},
    http::{header::AUTHORIZATION, HeaderMap},
    routing::{get, patch, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::{Postgres, Transaction};
use std::collections::BTreeMap;
use uuid::Uuid;

pub fn router(state: AppState) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/v1/auth/company-login", post(company_login))
        .route("/v1/auth/superadmin-login", post(superadmin_login))
        .route("/v1/auth/session", get(current_session))
        .route(
            "/v1/superadmin/companies",
            get(list_companies).post(create_company),
        )
        .route(
            "/v1/superadmin/companies/{company_id}/status",
            patch(set_company_status),
        )
        .route(
            "/v1/superadmin/account/password",
            post(change_superadmin_password),
        )
        .route("/v1/company/features", get(list_features))
        .route(
            "/v1/company/features/{feature_key}",
            patch(set_feature_status),
        )
        .route("/v1/company/business-type", patch(set_business_type))
        .route(
            "/v1/company/users",
            get(list_company_users).post(create_company_user),
        )
        .route(
            "/v1/company/users/{user_id}/status",
            patch(set_company_user_status),
        )
        .route("/v1/company/audit", get(list_audit_events))
        .route("/v1/company/account/password", post(change_password))
        .with_state(state)
}

async fn health() -> &'static str {
    "ok"
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CompanyLoginRequest {
    company_code: String,
    username: String,
    password: String,
}

#[derive(Deserialize)]
struct SuperAdminLoginRequest {
    username: String,
    password: String,
}

async fn company_login(
    State(state): State<AppState>,
    Json(request): Json<CompanyLoginRequest>,
) -> Result<Json<LoginResponse>, ApiError> {
    let company_code = normalize_company_code(&request.company_code)?;
    let username = normalize_username(&request.username)?;
    validate_login_password(&request.password)?;

    let mut transaction = state.db.begin().await?;
    set_setting(&mut transaction, "app.login_company_code", &company_code).await?;
    let company = sqlx::query_as::<_, (Uuid, String, String, String, String)>(
        "SELECT id, code, name, business_type, status FROM companies WHERE code = $1",
    )
    .bind(&company_code)
    .fetch_optional(&mut *transaction)
    .await?
    .ok_or(ApiError::Unauthorized)?;

    set_setting(
        &mut transaction,
        "app.login_company_id",
        &company.0.to_string(),
    )
    .await?;
    let user = sqlx::query_as::<_, (Uuid, String, String, String, bool)>(
        "SELECT id, username, display_name, password_hash, is_active
         FROM company_users WHERE company_id = $1 AND username = $2",
    )
    .bind(company.0)
    .bind(&username)
    .fetch_optional(&mut *transaction)
    .await?
    .ok_or(ApiError::Unauthorized)?;

    if company.4 != "active" || !user.4 || !verify_password(&request.password, &user.3)? {
        return Err(ApiError::Unauthorized);
    }

    let role = sqlx::query_scalar::<_, String>(
        "SELECT role FROM company_users WHERE id = $1 AND company_id = $2",
    )
    .bind(user.0)
    .bind(company.0)
    .fetch_one(&mut *transaction)
    .await?;
    let role = parse_role(&role)?;
    set_company_context(&mut transaction, company.0).await?;
    insert_audit_event(
        &mut transaction,
        Some(company.0),
        Some(user.0),
        None,
        "login",
        "company_user",
        Some(user.0),
        json!({}),
    )
    .await?;
    let (token, expires_at) = create_token(user.0, Some(company.0), role, &state.jwt_secret)?;
    let features = load_features(&mut transaction, company.0).await?;
    transaction.commit().await?;

    Ok(Json(LoginResponse {
        access_token: token,
        session: SessionUser {
            user_id: user.0,
            username: user.1,
            display_name: user.2,
            role,
            company: Some(CompanySummary {
                id: company.0,
                code: company.1,
                name: company.2,
                business_type: company.3,
            }),
            features,
            expires_at,
        },
    }))
}

async fn superadmin_login(
    State(state): State<AppState>,
    Json(request): Json<SuperAdminLoginRequest>,
) -> Result<Json<LoginResponse>, ApiError> {
    let username = normalize_username(&request.username)?;
    validate_login_password(&request.password)?;
    let mut transaction = state.db.begin().await?;
    set_setting(&mut transaction, "app.superadmin_login_username", &username).await?;
    let user = sqlx::query_as::<_, (Uuid, String, String, String, bool)>(
        "SELECT id, username, display_name, password_hash, is_active
         FROM super_admins WHERE username = $1",
    )
    .bind(&username)
    .fetch_optional(&mut *transaction)
    .await?
    .ok_or(ApiError::Unauthorized)?;
    if !user.4 || !verify_password(&request.password, &user.3)? {
        return Err(ApiError::Unauthorized);
    }
    let (token, expires_at) = create_token(user.0, None, Role::SuperAdmin, &state.jwt_secret)?;
    transaction.commit().await?;
    Ok(Json(LoginResponse {
        access_token: token,
        session: SessionUser {
            user_id: user.0,
            username: user.1,
            display_name: user.2,
            role: Role::SuperAdmin,
            company: None,
            features: BTreeMap::new(),
            expires_at,
        },
    }))
}

async fn current_session(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<SessionUser>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let mut transaction = state.db.begin().await?;
    let session = if claims.role == Role::SuperAdmin {
        authorize_superadmin(&mut transaction, &claims).await?;
        let user = sqlx::query_as::<_, (String, String)>(
            "SELECT username, display_name FROM super_admins WHERE id = $1",
        )
        .bind(claims.sub)
        .fetch_one(&mut *transaction)
        .await?;
        SessionUser {
            user_id: claims.sub,
            username: user.0,
            display_name: user.1,
            role: claims.role,
            company: None,
            features: BTreeMap::new(),
            expires_at: claims.exp as i64,
        }
    } else {
        let company_id = authorize_company(&mut transaction, &claims, None).await?;
        let company = sqlx::query_as::<_, (String, String, String)>(
            "SELECT code, name, business_type FROM companies WHERE id = $1",
        )
        .bind(company_id)
        .fetch_one(&mut *transaction)
        .await?;
        let user = sqlx::query_as::<_, (String, String)>(
            "SELECT username, display_name FROM company_users
             WHERE id = $1 AND company_id = $2",
        )
        .bind(claims.sub)
        .bind(company_id)
        .fetch_one(&mut *transaction)
        .await?;
        SessionUser {
            user_id: claims.sub,
            username: user.0,
            display_name: user.1,
            role: claims.role,
            company: Some(CompanySummary {
                id: company_id,
                code: company.0,
                name: company.1,
                business_type: company.2,
            }),
            features: load_features(&mut transaction, company_id).await?,
            expires_at: claims.exp as i64,
        }
    };
    transaction.commit().await?;
    Ok(Json(session))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateCompanyRequest {
    code: String,
    name: String,
    business_type: BusinessType,
    owner_username: String,
    owner_display_name: String,
    owner_password: String,
}

async fn create_company(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(request): Json<CreateCompanyRequest>,
) -> Result<Json<CompanyRecord>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let code = normalize_company_code(&request.code)?;
    let owner_username = normalize_username(&request.owner_username)?;
    validate_name(&request.name)?;
    validate_name(&request.owner_display_name)?;
    let password_hash = hash_password(&request.owner_password)?;
    let company_id = Uuid::new_v4();
    let owner_id = Uuid::new_v4();

    let mut transaction = state.db.begin().await?;
    let admin_id = authorize_superadmin(&mut transaction, &claims).await?;
    let created_at = sqlx::query_scalar::<_, String>(
        "INSERT INTO companies (id, code, name, business_type)
         VALUES ($1, $2, $3, $4)
         RETURNING created_at::text",
    )
    .bind(company_id)
    .bind(&code)
    .bind(request.name.trim())
    .bind(request.business_type.as_str())
    .fetch_one(&mut *transaction)
    .await?;
    sqlx::query(
        "INSERT INTO company_users
         (id, company_id, username, display_name, password_hash, role)
         VALUES ($1, $2, $3, $4, $5, 'owner')",
    )
    .bind(owner_id)
    .bind(company_id)
    .bind(&owner_username)
    .bind(request.owner_display_name.trim())
    .bind(password_hash)
    .execute(&mut *transaction)
    .await?;

    for (key, enabled) in default_features(request.business_type) {
        sqlx::query(
            "INSERT INTO company_features (company_id, feature_key, enabled)
             VALUES ($1, $2, $3)",
        )
        .bind(company_id)
        .bind(key)
        .bind(enabled)
        .execute(&mut *transaction)
        .await?;
    }
    insert_audit_event(
        &mut transaction,
        None,
        None,
        Some(admin_id),
        "company_created",
        "company",
        Some(company_id),
        json!({"code": code, "businessType": request.business_type.as_str()}),
    )
    .await?;
    transaction.commit().await?;

    Ok(Json(CompanyRecord {
        id: company_id,
        code,
        name: request.name.trim().to_owned(),
        business_type: request.business_type.as_str().to_owned(),
        status: "active".to_owned(),
        created_at,
    }))
}

async fn list_companies(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<CompanyRecord>>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let mut transaction = state.db.begin().await?;
    authorize_superadmin(&mut transaction, &claims).await?;
    let rows = sqlx::query_as::<_, (Uuid, String, String, String, String, String)>(
        "SELECT id, code, name, business_type, status, created_at::text
         FROM companies ORDER BY created_at DESC",
    )
    .fetch_all(&mut *transaction)
    .await?;
    transaction.commit().await?;
    Ok(Json(
        rows.into_iter()
            .map(
                |(id, code, name, business_type, status, created_at)| CompanyRecord {
                    id,
                    code,
                    name,
                    business_type,
                    status,
                    created_at,
                },
            )
            .collect(),
    ))
}

#[derive(Deserialize)]
struct CompanyStatusRequest {
    active: bool,
}

async fn set_company_status(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(company_id): Path<Uuid>,
    Json(request): Json<CompanyStatusRequest>,
) -> Result<Json<StatusResponse>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let mut transaction = state.db.begin().await?;
    let admin_id = authorize_superadmin(&mut transaction, &claims).await?;
    let status = if request.active {
        "active"
    } else {
        "suspended"
    };
    let result = sqlx::query("UPDATE companies SET status = $1, updated_at = now() WHERE id = $2")
        .bind(status)
        .bind(company_id)
        .execute(&mut *transaction)
        .await?;
    if result.rows_affected() == 0 {
        return Err(ApiError::NotFound);
    }
    insert_audit_event(
        &mut transaction,
        None,
        None,
        Some(admin_id),
        "company_status_changed",
        "company",
        Some(company_id),
        json!({"status": status}),
    )
    .await?;
    transaction.commit().await?;
    Ok(Json(StatusResponse {
        active: request.active,
    }))
}

#[derive(Serialize)]
struct StatusResponse {
    active: bool,
}

async fn list_features(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<FeatureRecord>>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let mut transaction = state.db.begin().await?;
    let company_id = authorize_company(&mut transaction, &claims, None).await?;
    let features = load_features(&mut transaction, company_id).await?;
    transaction.commit().await?;
    Ok(Json(
        features
            .into_iter()
            .map(|(key, enabled)| FeatureRecord { key, enabled })
            .collect(),
    ))
}

#[derive(Deserialize)]
struct FeatureStatusRequest {
    enabled: bool,
}

async fn set_feature_status(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(feature_key): Path<String>,
    Json(request): Json<FeatureStatusRequest>,
) -> Result<Json<FeatureRecord>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let key = feature_key.to_lowercase();
    if !all_feature_keys().contains(&key.as_str()) {
        return Err(ApiError::NotFound);
    }
    let mut transaction = state.db.begin().await?;
    let company_id = authorize_company(&mut transaction, &claims, Some(Role::Owner)).await?;
    let result = sqlx::query(
        "UPDATE company_features
         SET enabled = $1, updated_at = now()
         WHERE company_id = $2 AND feature_key = $3",
    )
    .bind(request.enabled)
    .bind(company_id)
    .bind(&key)
    .execute(&mut *transaction)
    .await?;
    if result.rows_affected() == 0 {
        return Err(ApiError::NotFound);
    }
    insert_audit_event(
        &mut transaction,
        Some(company_id),
        Some(claims.sub),
        None,
        "company_feature_changed",
        "company_feature",
        None,
        json!({"featureKey": key, "enabled": request.enabled}),
    )
    .await?;
    transaction.commit().await?;
    Ok(Json(FeatureRecord {
        key,
        enabled: request.enabled,
    }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct BusinessTypeRequest {
    business_type: BusinessType,
}

async fn set_business_type(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(request): Json<BusinessTypeRequest>,
) -> Result<Json<CompanySummary>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let mut transaction = state.db.begin().await?;
    let company_id = authorize_company(&mut transaction, &claims, Some(Role::Owner)).await?;
    let company = sqlx::query_as::<_, (String, String)>(
        "UPDATE companies SET business_type = $1, updated_at = now()
         WHERE id = $2 RETURNING code, name",
    )
    .bind(request.business_type.as_str())
    .bind(company_id)
    .fetch_optional(&mut *transaction)
    .await?
    .ok_or(ApiError::NotFound)?;
    insert_audit_event(
        &mut transaction,
        Some(company_id),
        Some(claims.sub),
        None,
        "business_type_changed",
        "company",
        Some(company_id),
        json!({"businessType": request.business_type.as_str()}),
    )
    .await?;
    transaction.commit().await?;
    Ok(Json(CompanySummary {
        id: company_id,
        code: company.0,
        name: company.1,
        business_type: request.business_type.as_str().to_owned(),
    }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateCompanyUserRequest {
    username: String,
    display_name: String,
    password: String,
    role: Role,
}

async fn list_company_users(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<CompanyUserRecord>>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let mut transaction = state.db.begin().await?;
    let company_id = authorize_user_management(&mut transaction, &claims, None).await?;
    let users = sqlx::query_as::<_, (Uuid, String, String, String, bool)>(
        "SELECT id, username, display_name, role, is_active
         FROM company_users WHERE company_id = $1 ORDER BY created_at, username",
    )
    .bind(company_id)
    .fetch_all(&mut *transaction)
    .await?;
    transaction.commit().await?;
    users
        .into_iter()
        .map(|(id, username, display_name, role, is_active)| {
            Ok(CompanyUserRecord {
                id,
                username,
                display_name,
                role: parse_role(&role)?,
                is_active,
            })
        })
        .collect::<Result<Vec<_>, ApiError>>()
        .map(Json)
}

async fn create_company_user(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(request): Json<CreateCompanyUserRequest>,
) -> Result<Json<CompanyUserRecord>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let username = normalize_username(&request.username)?;
    validate_name(&request.display_name)?;
    if matches!(request.role, Role::Owner | Role::SuperAdmin) {
        return Err(ApiError::BadRequest(
            "Akun Owner hanya dapat dibuat oleh Super Admin.",
        ));
    }
    if !matches!(claims.role, Role::Owner | Role::Admin) {
        return Err(ApiError::Forbidden);
    }
    let password_hash = hash_password(&request.password)?;

    let mut transaction = state.db.begin().await?;
    let company_id =
        authorize_user_management(&mut transaction, &claims, Some(request.role)).await?;
    let user_id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO company_users
         (id, company_id, username, display_name, password_hash, role)
         VALUES ($1, $2, $3, $4, $5, $6)",
    )
    .bind(user_id)
    .bind(company_id)
    .bind(&username)
    .bind(request.display_name.trim())
    .bind(password_hash)
    .bind(request.role.as_str())
    .execute(&mut *transaction)
    .await?;
    insert_audit_event(
        &mut transaction,
        Some(company_id),
        Some(claims.sub),
        None,
        "company_user_created",
        "company_user",
        Some(user_id),
        json!({"role": request.role.as_str()}),
    )
    .await?;
    transaction.commit().await?;

    Ok(Json(CompanyUserRecord {
        id: user_id,
        username,
        display_name: request.display_name.trim().to_owned(),
        role: request.role,
        is_active: true,
    }))
}

async fn set_company_user_status(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(user_id): Path<Uuid>,
    Json(request): Json<CompanyStatusRequest>,
) -> Result<Json<StatusResponse>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    if user_id == claims.sub {
        return Err(ApiError::BadRequest(
            "Akun yang sedang dipakai tidak dapat dinonaktifkan.",
        ));
    }
    let mut transaction = state.db.begin().await?;
    let company_id = authorize_company(&mut transaction, &claims, None).await?;
    let target_role = sqlx::query_scalar::<_, String>(
        "SELECT role FROM company_users WHERE id = $1 AND company_id = $2",
    )
    .bind(user_id)
    .bind(company_id)
    .fetch_optional(&mut *transaction)
    .await?
    .ok_or(ApiError::NotFound)?;
    let target_role = parse_role(&target_role)?;
    if target_role == Role::Owner || !can_manage_role(claims.role, target_role) {
        return Err(ApiError::Forbidden);
    }
    let result = sqlx::query(
        "UPDATE company_users SET is_active = $1, updated_at = now()
         WHERE id = $2 AND company_id = $3 AND role <> 'owner'",
    )
    .bind(request.active)
    .bind(user_id)
    .bind(company_id)
    .execute(&mut *transaction)
    .await?;
    if result.rows_affected() == 0 {
        return Err(ApiError::NotFound);
    }
    insert_audit_event(
        &mut transaction,
        Some(company_id),
        Some(claims.sub),
        None,
        "company_user_status_changed",
        "company_user",
        Some(user_id),
        json!({"active": request.active}),
    )
    .await?;
    transaction.commit().await?;
    Ok(Json(StatusResponse {
        active: request.active,
    }))
}

async fn list_audit_events(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<AuditEventRecord>>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let mut transaction = state.db.begin().await?;
    let company_id = authorize_company(&mut transaction, &claims, None).await?;
    if !matches!(claims.role, Role::Owner | Role::Admin) {
        return Err(ApiError::Forbidden);
    }
    let events = sqlx::query_as::<
        _,
        (
            Uuid,
            String,
            String,
            String,
            Option<Uuid>,
            serde_json::Value,
            String,
        ),
    >(
        "SELECT e.id, u.display_name, e.action, e.entity_type, e.entity_id,
                e.details, e.created_at::text
         FROM audit_events e
         JOIN company_users u ON u.id = e.actor_user_id AND u.company_id = e.company_id
         WHERE e.company_id = $1
         ORDER BY e.created_at DESC
         LIMIT 100",
    )
    .bind(company_id)
    .fetch_all(&mut *transaction)
    .await?;
    transaction.commit().await?;
    Ok(Json(
        events
            .into_iter()
            .map(
                |(id, actor_name, action, entity_type, entity_id, details, created_at)| {
                    AuditEventRecord {
                        id,
                        actor_name,
                        action,
                        entity_type,
                        entity_id,
                        details,
                        created_at,
                    }
                },
            )
            .collect(),
    ))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ChangePasswordRequest {
    current_password: String,
    new_password: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PasswordChangedResponse {
    updated: bool,
}

async fn change_superadmin_password(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(request): Json<ChangePasswordRequest>,
) -> Result<Json<PasswordChangedResponse>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let mut transaction = state.db.begin().await?;
    let admin_id = authorize_superadmin(&mut transaction, &claims).await?;
    validate_login_password(&request.current_password)?;
    let current_hash =
        sqlx::query_scalar::<_, String>("SELECT password_hash FROM super_admins WHERE id = $1")
            .bind(admin_id)
            .fetch_one(&mut *transaction)
            .await?;
    if !verify_password(&request.current_password, &current_hash)? {
        return Err(ApiError::Unauthorized);
    }
    let new_hash = hash_password(&request.new_password)?;
    sqlx::query(
        "UPDATE super_admins SET password_hash = $1, updated_at = now()
         WHERE id = $2",
    )
    .bind(new_hash)
    .bind(admin_id)
    .execute(&mut *transaction)
    .await?;
    insert_audit_event(
        &mut transaction,
        None,
        None,
        Some(admin_id),
        "password_changed",
        "super_admin",
        Some(admin_id),
        json!({}),
    )
    .await?;
    transaction.commit().await?;
    Ok(Json(PasswordChangedResponse { updated: true }))
}

async fn change_password(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(request): Json<ChangePasswordRequest>,
) -> Result<Json<PasswordChangedResponse>, ApiError> {
    let claims = request_claims(&headers, &state)?;
    let mut transaction = state.db.begin().await?;
    let company_id = authorize_company(&mut transaction, &claims, None).await?;
    validate_login_password(&request.current_password)?;
    let current_hash = sqlx::query_scalar::<_, String>(
        "SELECT password_hash FROM company_users WHERE id = $1 AND company_id = $2",
    )
    .bind(claims.sub)
    .bind(company_id)
    .fetch_one(&mut *transaction)
    .await?;
    if !verify_password(&request.current_password, &current_hash)? {
        return Err(ApiError::Unauthorized);
    }
    let new_hash = hash_password(&request.new_password)?;
    sqlx::query(
        "UPDATE company_users SET password_hash = $1, updated_at = now()
         WHERE id = $2 AND company_id = $3",
    )
    .bind(new_hash)
    .bind(claims.sub)
    .bind(company_id)
    .execute(&mut *transaction)
    .await?;
    insert_audit_event(
        &mut transaction,
        Some(company_id),
        Some(claims.sub),
        None,
        "password_changed",
        "company_user",
        Some(claims.sub),
        json!({}),
    )
    .await?;
    transaction.commit().await?;
    Ok(Json(PasswordChangedResponse { updated: true }))
}

async fn authorize_user_management(
    transaction: &mut Transaction<'_, Postgres>,
    claims: &Claims,
    target_role: Option<Role>,
) -> Result<Uuid, ApiError> {
    let company_id = authorize_company(transaction, claims, None).await?;
    let allowed = target_role
        .map(|target| can_manage_role(claims.role, target))
        .unwrap_or(matches!(claims.role, Role::Owner | Role::Admin));
    if !allowed {
        return Err(ApiError::Forbidden);
    }

    Ok(company_id)
}

fn can_manage_role(actor: Role, target: Role) -> bool {
    match actor {
        Role::Owner => target != Role::Owner && target != Role::SuperAdmin,
        Role::Admin => matches!(target, Role::Cashier | Role::Warehouse),
        _ => false,
    }
}

pub async fn bootstrap_superadmin(
    pool: &sqlx::PgPool,
    username: &str,
    display_name: &str,
    password: &str,
) -> Result<(), ApiError> {
    let username = normalize_username(username)?;
    validate_name(display_name)?;
    let password_hash = hash_password(password)?;
    let mut transaction = pool.begin().await?;
    set_setting(&mut transaction, "app.is_super_admin", "true").await?;
    sqlx::query(
        "INSERT INTO super_admins (id, username, display_name, password_hash)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (username) DO NOTHING",
    )
    .bind(Uuid::new_v4())
    .bind(username)
    .bind(display_name.trim())
    .bind(password_hash)
    .execute(&mut *transaction)
    .await?;
    transaction.commit().await?;
    Ok(())
}

async fn authorize_superadmin(
    transaction: &mut Transaction<'_, Postgres>,
    claims: &Claims,
) -> Result<Uuid, ApiError> {
    if claims.role != Role::SuperAdmin || claims.company_id.is_some() {
        return Err(ApiError::Forbidden);
    }
    set_setting(transaction, "app.is_super_admin", "true").await?;
    let active = sqlx::query_scalar::<_, bool>("SELECT is_active FROM super_admins WHERE id = $1")
        .bind(claims.sub)
        .fetch_optional(&mut **transaction)
        .await?
        .ok_or(ApiError::Unauthorized)?;
    if !active {
        return Err(ApiError::Unauthorized);
    }
    Ok(claims.sub)
}

async fn authorize_company(
    transaction: &mut Transaction<'_, Postgres>,
    claims: &Claims,
    required_role: Option<Role>,
) -> Result<Uuid, ApiError> {
    let company_id = claims.company_id.ok_or(ApiError::Forbidden)?;
    if claims.role == Role::SuperAdmin {
        return Err(ApiError::Forbidden);
    }
    set_company_context(transaction, company_id).await?;
    let current = sqlx::query_as::<_, (String, bool, String)>(
        "SELECT u.role, u.is_active, c.status
         FROM company_users u
         JOIN companies c ON c.id = u.company_id
         WHERE u.id = $1 AND u.company_id = $2",
    )
    .bind(claims.sub)
    .bind(company_id)
    .fetch_optional(&mut **transaction)
    .await?
    .ok_or(ApiError::Unauthorized)?;
    let role = parse_role(&current.0)?;
    if !current.1 || current.2 != "active" || role != claims.role {
        return Err(ApiError::Unauthorized);
    }
    if let Some(required) = required_role {
        if role != required {
            return Err(ApiError::Forbidden);
        }
    }
    Ok(company_id)
}

async fn set_company_context(
    transaction: &mut Transaction<'_, Postgres>,
    company_id: Uuid,
) -> Result<(), ApiError> {
    set_setting(transaction, "app.company_id", &company_id.to_string()).await
}

async fn set_setting(
    transaction: &mut Transaction<'_, Postgres>,
    key: &str,
    value: &str,
) -> Result<(), ApiError> {
    sqlx::query_scalar::<_, String>("SELECT set_config($1, $2, true)")
        .bind(key)
        .bind(value)
        .fetch_one(&mut **transaction)
        .await?;
    Ok(())
}

async fn load_features(
    transaction: &mut Transaction<'_, Postgres>,
    company_id: Uuid,
) -> Result<BTreeMap<String, bool>, ApiError> {
    let rows = sqlx::query_as::<_, (String, bool)>(
        "SELECT feature_key, enabled FROM company_features
         WHERE company_id = $1 ORDER BY feature_key",
    )
    .bind(company_id)
    .fetch_all(&mut **transaction)
    .await?;
    Ok(rows.into_iter().collect())
}

async fn insert_audit_event(
    transaction: &mut Transaction<'_, Postgres>,
    company_id: Option<Uuid>,
    actor_user_id: Option<Uuid>,
    actor_super_admin_id: Option<Uuid>,
    action: &str,
    entity_type: &str,
    entity_id: Option<Uuid>,
    details: serde_json::Value,
) -> Result<(), ApiError> {
    sqlx::query(
        "INSERT INTO audit_events
         (id, company_id, actor_user_id, actor_super_admin_id, action, entity_type, entity_id, details)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
    )
    .bind(Uuid::new_v4())
    .bind(company_id)
    .bind(actor_user_id)
    .bind(actor_super_admin_id)
    .bind(action)
    .bind(entity_type)
    .bind(entity_id)
    .bind(details)
    .execute(&mut **transaction)
    .await?;
    Ok(())
}

fn request_claims(headers: &HeaderMap, state: &AppState) -> Result<Claims, ApiError> {
    let value = headers
        .get(AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .ok_or(ApiError::Unauthorized)?;
    decode_token(value, &state.jwt_secret)
}

fn parse_role(role: &str) -> Result<Role, ApiError> {
    match role {
        "owner" => Ok(Role::Owner),
        "admin" => Ok(Role::Admin),
        "cashier" => Ok(Role::Cashier),
        "warehouse" => Ok(Role::Warehouse),
        _ => Err(ApiError::Internal),
    }
}

fn normalize_company_code(value: &str) -> Result<String, ApiError> {
    let value = value.trim().to_ascii_uppercase();
    if !(3..=32).contains(&value.len())
        || !value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
    {
        return Err(ApiError::BadRequest(
            "Kode company harus 3-32 karakter alfanumerik atau tanda hubung.",
        ));
    }
    Ok(value)
}

fn normalize_username(value: &str) -> Result<String, ApiError> {
    let value = value.trim().to_ascii_lowercase();
    if !(3..=64).contains(&value.len())
        || !value.bytes().all(|byte| {
            byte.is_ascii_lowercase() || byte.is_ascii_digit() || matches!(byte, b'.' | b'_' | b'-')
        })
    {
        return Err(ApiError::BadRequest(
            "Username harus 3-64 karakter: huruf, angka, titik, garis bawah, atau hubung.",
        ));
    }
    Ok(value)
}

fn validate_login_password(value: &str) -> Result<(), ApiError> {
    if value.is_empty() || value.len() > 256 {
        return Err(ApiError::Unauthorized);
    }
    Ok(())
}

fn validate_name(value: &str) -> Result<(), ApiError> {
    let length = value.trim().chars().count();
    if !(2..=160).contains(&length) {
        return Err(ApiError::BadRequest(
            "Nama harus terdiri dari 2 sampai 160 karakter.",
        ));
    }
    Ok(())
}

const FEATURE_KEYS: &[&str] = &[
    "pos",
    "catalog",
    "inventory",
    "purchases",
    "customers",
    "suppliers",
    "expenses",
    "reports",
    "shifts",
    "taxes",
    "discounts",
    "loyalty",
    "receivables",
    "retail_units",
    "wholesale_pricing",
    "expiry_tracking",
    "batch_tracking",
    "fefo",
    "fashion_variants",
    "exchanges",
    "food_tables",
    "kitchen_orders",
    "toppings",
    "recipes",
    "serial_tracking",
    "warranty",
    "decimal_quantities",
    "service_charges",
    "service_orders",
    "commissions",
    "advances",
];

const CORE_FEATURE_KEYS: &[&str] = &[
    "pos",
    "catalog",
    "inventory",
    "purchases",
    "customers",
    "suppliers",
    "expenses",
    "reports",
    "shifts",
    "taxes",
    "discounts",
];

fn all_feature_keys() -> &'static [&'static str] {
    FEATURE_KEYS
}

fn default_features(business_type: BusinessType) -> BTreeMap<&'static str, bool> {
    let mut features: BTreeMap<&'static str, bool> = FEATURE_KEYS
        .iter()
        .copied()
        .map(|key| (key, CORE_FEATURE_KEYS.contains(&key)))
        .collect();
    let enabled: &[&str] = match business_type {
        BusinessType::Retail => &["retail_units", "wholesale_pricing", "expiry_tracking"],
        BusinessType::Fashion => &["fashion_variants", "exchanges"],
        BusinessType::FoodBeverage => &["food_tables", "kitchen_orders", "toppings", "recipes"],
        BusinessType::Electronics => &["serial_tracking", "warranty"],
        BusinessType::BuildingAutomotive => {
            &["decimal_quantities", "receivables", "service_charges"]
        }
        BusinessType::Pharmacy => &["batch_tracking", "expiry_tracking", "fefo"],
        BusinessType::Services => &["service_orders", "commissions", "advances"],
        BusinessType::Other => &[],
    };
    for key in enabled {
        features.insert(key, true);
    }
    features
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn company_codes_and_usernames_are_normalized() {
        assert_eq!(normalize_company_code(" retail-01 ").unwrap(), "RETAIL-01");
        assert_eq!(normalize_username(" Owner_1 ").unwrap(), "owner_1");
        assert!(normalize_company_code("x").is_err());
        assert!(normalize_username("owner name").is_err());
    }

    #[test]
    fn feature_defaults_follow_business_type_without_removing_other_flags() {
        let pharmacy = default_features(BusinessType::Pharmacy);
        assert_eq!(pharmacy.get("fefo"), Some(&true));
        assert_eq!(pharmacy.get("recipes"), Some(&false));
        assert_eq!(pharmacy.get("purchases"), Some(&true));
        assert_eq!(pharmacy.len(), FEATURE_KEYS.len());
    }

    #[test]
    fn company_admins_can_manage_only_cashier_and_warehouse_accounts() {
        assert!(can_manage_role(Role::Admin, Role::Cashier));
        assert!(can_manage_role(Role::Admin, Role::Warehouse));
        assert!(!can_manage_role(Role::Admin, Role::Admin));
        assert!(!can_manage_role(Role::Admin, Role::Owner));
        assert!(!can_manage_role(Role::Cashier, Role::Warehouse));
        assert!(can_manage_role(Role::Owner, Role::Admin));
    }
}

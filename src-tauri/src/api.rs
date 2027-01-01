use reqwest::{Client, Method};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::sync::Mutex;
use tauri::State;
use uuid::Uuid;

#[derive(Clone)]
pub struct ApiClient {
    client: Client,
    base_url: String,
}

#[derive(Default)]
pub struct AuthSession {
    access_token: Mutex<Option<String>>,
}

#[derive(Debug, Deserialize, Serialize, Clone, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Role {
    Owner,
    Admin,
    Cashier,
    Warehouse,
    SuperAdmin,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CompanySummary {
    pub id: Uuid,
    pub code: String,
    pub name: String,
    pub business_type: String,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SessionUser {
    pub user_id: Uuid,
    pub username: String,
    pub display_name: String,
    pub role: Role,
    pub company: Option<CompanySummary>,
    pub features: std::collections::BTreeMap<String, bool>,
    pub expires_at: i64,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CompanyRecord {
    pub id: Uuid,
    pub code: String,
    pub name: String,
    pub business_type: String,
    pub status: String,
    pub created_at: String,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct FeatureRecord {
    pub key: String,
    pub enabled: bool,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CompanyUserRecord {
    pub id: Uuid,
    pub username: String,
    pub display_name: String,
    pub role: Role,
    pub is_active: bool,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AuditEventRecord {
    pub id: Uuid,
    pub actor_name: String,
    pub action: String,
    pub entity_type: String,
    pub entity_id: Option<Uuid>,
    pub details: serde_json::Value,
    pub created_at: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LoginRequest<'a> {
    company_code: &'a str,
    username: &'a str,
    password: &'a str,
}

#[derive(Serialize)]
struct SuperAdminLoginRequest<'a> {
    username: &'a str,
    password: &'a str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateCompanyRequest<'a> {
    pub code: &'a str,
    pub name: &'a str,
    pub business_type: &'a str,
    pub owner_username: &'a str,
    pub owner_display_name: &'a str,
    pub owner_password: &'a str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CreateCompanyUserRequest<'a> {
    username: &'a str,
    display_name: &'a str,
    password: &'a str,
    role: &'a str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BusinessTypeRequest<'a> {
    business_type: &'a str,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct LoginResponse {
    access_token: String,
    session: SessionUser,
}

#[derive(Deserialize)]
struct ErrorResponse {
    error: String,
}

#[derive(Serialize)]
struct StatusRequest {
    active: bool,
}

#[derive(Serialize)]
struct FeatureRequest {
    enabled: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ChangePasswordRequest<'a> {
    current_password: &'a str,
    new_password: &'a str,
}

impl ApiClient {
    pub fn new(base_url: String) -> Result<Self, String> {
        let parsed = reqwest::Url::parse(&base_url)
            .map_err(|_| "KONEKO_API_URL bukan URL yang valid.".to_owned())?;
        let local_host = parsed
            .host_str()
            .map(|host| matches!(host, "localhost" | "127.0.0.1" | "::1"))
            .unwrap_or(false);
        if parsed.scheme() != "https" && !local_host {
            return Err("API harus menggunakan HTTPS kecuali untuk alamat lokal.".to_owned());
        }
        if !parsed.username().is_empty()
            || parsed.password().is_some()
            || parsed.query().is_some()
            || parsed.fragment().is_some()
        {
            return Err(
                "KONEKO_API_URL tidak boleh berisi kredensial, query, atau fragment.".to_owned(),
            );
        }
        let base_url = base_url.trim_end_matches('/').to_owned();
        let client = Client::builder()
            .https_only(false)
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .map_err(|error| format!("HTTP client gagal dibuat: {error}"))?;
        Ok(Self { client, base_url })
    }

    async fn request<T: DeserializeOwned>(
        &self,
        method: Method,
        path: &str,
        token: Option<&str>,
        body: Option<impl Serialize>,
    ) -> Result<T, String> {
        let mut request = self
            .client
            .request(method, format!("{}{path}", self.base_url));
        if let Some(token) = token {
            request = request.bearer_auth(token);
        }
        if let Some(body) = body {
            request = request.json(&body);
        }
        let response = request
            .send()
            .await
            .map_err(|error| format!("Server tidak dapat dijangkau: {error}"))?;
        parse_response(response).await
    }
}

async fn parse_response<T: DeserializeOwned>(response: reqwest::Response) -> Result<T, String> {
    let status = response.status();
    if status.is_success() {
        return response
            .json::<T>()
            .await
            .map_err(|error| format!("Respons server tidak valid: {error}"));
    }
    let body = response
        .json::<ErrorResponse>()
        .await
        .map(|body| body.error)
        .unwrap_or_else(|_| format!("Server mengembalikan HTTP {status}."));
    Err(body)
}

fn current_token(session: &AuthSession) -> Result<Option<String>, String> {
    session
        .access_token
        .lock()
        .map(|token| token.clone())
        .map_err(|_| "Sesi lokal tidak dapat dibaca.".to_owned())
}

fn save_token(session: &AuthSession, token: String) -> Result<(), String> {
    *session
        .access_token
        .lock()
        .map_err(|_| "Sesi lokal tidak dapat diperbarui.".to_owned())? = Some(token);
    Ok(())
}

#[tauri::command]
pub async fn login_company(
    company_code: String,
    username: String,
    password: String,
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<SessionUser, String> {
    clear_session(&session)?;
    let response: LoginResponse = api
        .request(
            Method::POST,
            "/v1/auth/company-login",
            None,
            Some(LoginRequest {
                company_code: &company_code,
                username: &username,
                password: &password,
            }),
        )
        .await?;
    save_token(&session, response.access_token)?;
    Ok(response.session)
}

#[tauri::command]
pub async fn login_superadmin(
    username: String,
    password: String,
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<SessionUser, String> {
    clear_session(&session)?;
    let response: LoginResponse = api
        .request(
            Method::POST,
            "/v1/auth/superadmin-login",
            None,
            Some(SuperAdminLoginRequest {
                username: &username,
                password: &password,
            }),
        )
        .await?;
    save_token(&session, response.access_token)?;
    Ok(response.session)
}

#[tauri::command]
pub async fn get_current_session(
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<Option<SessionUser>, String> {
    let Some(token) = current_token(&session)? else {
        return Ok(None);
    };
    let response = api
        .client
        .get(format!("{}/v1/auth/session", api.base_url))
        .bearer_auth(token)
        .send()
        .await
        .map_err(|error| format!("Server tidak dapat dijangkau: {error}"))?;
    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        clear_session(&session)?;
        return Ok(None);
    }
    parse_response(response).await.map(Some)
}

#[tauri::command]
pub fn logout(session: State<'_, AuthSession>) -> Result<(), String> {
    clear_session(&session)
}

fn clear_session(session: &AuthSession) -> Result<(), String> {
    *session
        .access_token
        .lock()
        .map_err(|_| "Sesi lokal tidak dapat dihapus.".to_owned())? = None;
    Ok(())
}

#[tauri::command]
pub async fn list_companies(
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<Vec<CompanyRecord>, String> {
    let token = current_token(&session)?.ok_or("Sesi Super Admin tidak ditemukan.")?;
    api.request(
        Method::GET,
        "/v1/superadmin/companies",
        Some(&token),
        None::<()>,
    )
    .await
}

#[tauri::command]
pub async fn create_company(
    code: String,
    name: String,
    business_type: String,
    owner_username: String,
    owner_display_name: String,
    owner_password: String,
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<CompanyRecord, String> {
    let token = current_token(&session)?.ok_or("Sesi Super Admin tidak ditemukan.")?;
    api.request(
        Method::POST,
        "/v1/superadmin/companies",
        Some(&token),
        Some(CreateCompanyRequest {
            code: &code,
            name: &name,
            business_type: &business_type,
            owner_username: &owner_username,
            owner_display_name: &owner_display_name,
            owner_password: &owner_password,
        }),
    )
    .await
}

#[tauri::command]
pub async fn update_company_status(
    company_id: Uuid,
    active: bool,
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<(), String> {
    let token = current_token(&session)?.ok_or("Sesi Super Admin tidak ditemukan.")?;
    let _: serde_json::Value = api
        .request(
            Method::PATCH,
            &format!("/v1/superadmin/companies/{company_id}/status"),
            Some(&token),
            Some(StatusRequest { active }),
        )
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn update_company_feature(
    feature_key: String,
    enabled: bool,
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<FeatureRecord, String> {
    let token = current_token(&session)?.ok_or("Sesi company tidak ditemukan.")?;
    api.request(
        Method::PATCH,
        &format!("/v1/company/features/{feature_key}"),
        Some(&token),
        Some(FeatureRequest { enabled }),
    )
    .await
}

#[tauri::command]
pub async fn list_company_features(
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<Vec<FeatureRecord>, String> {
    let token = current_token(&session)?.ok_or("Sesi company tidak ditemukan.")?;
    api.request(
        Method::GET,
        "/v1/company/features",
        Some(&token),
        None::<()>,
    )
    .await
}

#[tauri::command]
pub async fn update_company_business_type(
    business_type: String,
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<CompanySummary, String> {
    let token = current_token(&session)?.ok_or("Sesi Owner tidak ditemukan.")?;
    api.request(
        Method::PATCH,
        "/v1/company/business-type",
        Some(&token),
        Some(BusinessTypeRequest {
            business_type: &business_type,
        }),
    )
    .await
}

#[tauri::command]
pub async fn list_company_users(
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<Vec<CompanyUserRecord>, String> {
    let token = current_token(&session)?.ok_or("Sesi pengguna tidak ditemukan.")?;
    api.request(Method::GET, "/v1/company/users", Some(&token), None::<()>)
        .await
}

#[tauri::command]
pub async fn create_company_user(
    username: String,
    display_name: String,
    password: String,
    role: String,
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<CompanyUserRecord, String> {
    let token = current_token(&session)?.ok_or("Sesi pengguna tidak ditemukan.")?;
    api.request(
        Method::POST,
        "/v1/company/users",
        Some(&token),
        Some(CreateCompanyUserRequest {
            username: &username,
            display_name: &display_name,
            password: &password,
            role: &role,
        }),
    )
    .await
}

#[tauri::command]
pub async fn update_company_user_status(
    user_id: Uuid,
    active: bool,
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<(), String> {
    let token = current_token(&session)?.ok_or("Sesi pengguna tidak ditemukan.")?;
    let _: serde_json::Value = api
        .request(
            Method::PATCH,
            &format!("/v1/company/users/{user_id}/status"),
            Some(&token),
            Some(StatusRequest { active }),
        )
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn list_audit_events(
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<Vec<AuditEventRecord>, String> {
    let token = current_token(&session)?.ok_or("Sesi pengguna tidak ditemukan.")?;
    api.request(Method::GET, "/v1/company/audit", Some(&token), None::<()>)
        .await
}

#[tauri::command]
pub async fn change_password(
    current_password: String,
    new_password: String,
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<(), String> {
    let token = current_token(&session)?.ok_or("Sesi pengguna tidak ditemukan.")?;
    let _: serde_json::Value = api
        .request(
            Method::POST,
            "/v1/company/account/password",
            Some(&token),
            Some(ChangePasswordRequest {
                current_password: &current_password,
                new_password: &new_password,
            }),
        )
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn change_superadmin_password(
    current_password: String,
    new_password: String,
    api: State<'_, ApiClient>,
    session: State<'_, AuthSession>,
) -> Result<(), String> {
    let token = current_token(&session)?.ok_or("Sesi Super Admin tidak ditemukan.")?;
    let _: serde_json::Value = api
        .request(
            Method::POST,
            "/v1/superadmin/account/password",
            Some(&token),
            Some(ChangePasswordRequest {
                current_password: &current_password,
                new_password: &new_password,
            }),
        )
        .await?;
    Ok(())
}

pub fn initialize_api(base_url: String) -> Result<ApiClient, String> {
    ApiClient::new(base_url)
}

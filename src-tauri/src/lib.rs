mod api;

use std::env;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let api_url = env::var("KONEKO_API_URL").unwrap_or_else(|_| "http://127.0.0.1:8080".to_owned());
    let api = api::initialize_api(api_url).expect("invalid KONEKO_API_URL");

    tauri::Builder::default()
        .manage(api)
        .manage(api::AuthSession::default())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            api::login_company,
            api::login_superadmin,
            api::get_current_session,
            api::logout,
            api::list_companies,
            api::create_company,
            api::update_company_status,
            api::update_company_feature,
            api::list_company_features,
            api::update_company_business_type,
            api::list_company_users,
            api::create_company_user,
            api::update_company_user_status,
            api::list_audit_events,
            api::change_password,
            api::change_superadmin_password
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

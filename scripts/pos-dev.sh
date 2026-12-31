#!/usr/bin/env bash
set -euo pipefail

# Source cargo if available
[[ -f "$HOME/.cargo/env" ]] && source "$HOME/.cargo/env"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER_DIR="$REPO_ROOT/server"
ENV_FILE="$SERVER_DIR/.env"
API_URL="http://127.0.0.1:8080"

generate_random_token() {
    local byte_count=$1
    openssl rand -base64 "$byte_count" | tr -d '=' | tr '+/' '-_'
}

get_mysql_client() {
    if command -v mysql &>/dev/null; then
        echo "mysql"
        return 0
    elif command -v mariadb &>/dev/null; then
        echo "mariadb"
        return 0
    fi
    echo "ERROR: mysql atau mariadb client tidak ditemukan. Install: sudo apt install mariadb-client" >&2
    exit 1
}

check_mariadb_running() {
    if ! nc -z 127.0.0.1 3306 2>/dev/null && ! timeout 2 bash -c "</dev/tcp/127.0.0.1/3306" 2>/dev/null; then
        echo "ERROR: MariaDB tidak merespons di 127.0.0.1:3306" >&2
        echo "Jalankan: sudo systemctl start mariadb atau sudo service mysql start" >&2
        exit 1
    fi
}

initialize_local_mariadb() {
    local mysql_client
    mysql_client=$(get_mysql_client)
    check_mariadb_running

    local admin_username="${MYSQL_ADMIN_USER:-root}"
    local admin_password="${MYSQL_ADMIN_PASSWORD:-}"
    
    if [[ -z "${MYSQL_ADMIN_USER:-}" ]]; then
        read -rp "Username administrator MariaDB [root]: " admin_username
        admin_username=${admin_username:-root}
    fi
    
    if ! [[ "$admin_username" =~ ^[A-Za-z0-9_.-]+$ ]]; then
        echo "ERROR: Username hanya boleh huruf, angka, titik, underscore, atau hyphen" >&2
        exit 1
    fi

    if [[ -z "${MYSQL_ADMIN_PASSWORD+x}" ]]; then
        read -rsp "Password administrator MariaDB (Enter jika kosong): " admin_password
        echo
    fi

    local db_username="nexus_test_$(openssl rand -hex 4)"
    local db_password=$(generate_random_token 32)
    local jwt_secret=$(generate_random_token 48)
    
    local temp_dir
    temp_dir=$(mktemp -d -t nexus-pos-setup.XXXXXXXXXX)
    chmod 700 "$temp_dir"

    local defaults_file="$temp_dir/client.cnf"
    local sql_file="$temp_dir/setup.sql"

    cat > "$defaults_file" <<EOF
[client]
user=$admin_username
host=127.0.0.1
port=3306
EOF
    if [[ -n "$admin_password" ]]; then
        echo "password=$admin_password" >> "$defaults_file"
    fi
    chmod 600 "$defaults_file"

    cat > "$sql_file" <<EOF
CREATE DATABASE IF NOT EXISTS nexus_pos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$db_username'@'127.0.0.1' IDENTIFIED BY '$db_password';
CREATE USER IF NOT EXISTS '$db_username'@'localhost' IDENTIFIED BY '$db_password';
GRANT ALL PRIVILEGES ON nexus_pos.* TO '$db_username'@'127.0.0.1';
GRANT ALL PRIVILEGES ON nexus_pos.* TO '$db_username'@'localhost';
FLUSH PRIVILEGES;
EOF
    chmod 600 "$sql_file"

    if ! "$mysql_client" --defaults-extra-file="$defaults_file" --protocol=tcp --host=127.0.0.1 \
        --batch --skip-column-names --execute='SELECT 1' &>/dev/null; then
        echo "ERROR: Login ke MariaDB gagal. Periksa username/password" >&2
        exit 1
    fi

    local sql_output
    sql_output=$("$mysql_client" --defaults-extra-file="$defaults_file" --protocol=tcp --host=127.0.0.1 \
        < "$sql_file" 2>&1)
    local sql_exit=$?
    if [[ $sql_exit -ne 0 ]]; then
        echo "ERROR: Pembuatan database/user gagal:" >&2
        echo "$sql_output" >&2
        rm -rf "$temp_dir"
        exit 1
    fi

    rm -rf "$temp_dir"
    echo "$db_username|$db_password|$jwt_secret"
}

initialize_superadmin() {
    local db_username=$1
    local db_password=$2
    local jwt_secret=$3

    echo "DEBUG: db_username=$db_username db_password=${db_password:0:4}... jwt_secret=${jwt_secret:0:8}..." >&2

    local username="${NEXUS_ADMIN_USERNAME:-admin-utama}"
    local display_name="${NEXUS_ADMIN_DISPLAY_NAME:-Administrator}"
    local password="${NEXUS_ADMIN_PASSWORD:-}"
    
    if [[ -z "${NEXUS_ADMIN_USERNAME:-}" ]]; then
        read -rp "Username Super Admin [admin-utama]: " username
        username=${username:-admin-utama}
    fi

    if [[ -z "${NEXUS_ADMIN_DISPLAY_NAME:-}" ]]; then
        read -rp "Nama Super Admin [Administrator]: " display_name
        display_name=${display_name:-Administrator}
    fi

    if [[ -z "${NEXUS_ADMIN_PASSWORD:-}" ]]; then
        while true; do
            read -rsp "Password Super Admin (minimal 12 karakter): " password
            echo
            if [[ ${#password} -ge 12 ]]; then
                break
            fi
            echo "Password minimal 12 karakter" >&2
        done
    elif [[ ${#password} -lt 12 ]]; then
        echo "ERROR: NEXUS_ADMIN_PASSWORD minimal 12 karakter" >&2
        exit 1
    fi

    export NEXUS_SUPERADMIN_USERNAME="$username"
    export NEXUS_SUPERADMIN_NAME="$display_name"
    export NEXUS_SUPERADMIN_PASSWORD="$password"
    export NEXUS_ENV=development
    export NEXUS_DATABASE=mariadb
    local db_url="mysql://$db_username:$db_password@localhost:3306/nexus_pos"
    export DATABASE_URL="$db_url"
    export MIGRATOR_DATABASE_URL="$db_url"
    export JWT_SECRET="$jwt_secret"
    export NEXUS_BIND="127.0.0.1:8080"
    export NEXUS_ALLOWED_ORIGINS="http://localhost:1420,tauri://localhost,http://tauri.localhost"

    cat > "$ENV_FILE" <<EOF
# Dibuat otomatis oleh pnpm pos:dev. Jangan gunakan untuk production.
NEXUS_ENV=development
NEXUS_DATABASE=mariadb
DATABASE_URL=$db_url
MIGRATOR_DATABASE_URL=$db_url
JWT_SECRET=$jwt_secret
NEXUS_BIND=127.0.0.1:8080
NEXUS_ALLOWED_ORIGINS=http://localhost:1420,tauri://localhost,http://tauri.localhost
EOF
    chmod 600 "$ENV_FILE"

    if ! command -v cargo &>/dev/null; then
        echo "ERROR: cargo tidak ditemukan. Install Rust: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh" >&2
        exit 1
    fi

    pushd "$SERVER_DIR" >/dev/null
    if ! cargo run --bin bootstrap_superadmin; then
        echo "ERROR: Bootstrap Super Admin gagal" >&2
        popd >/dev/null
        exit 1
    fi
    popd >/dev/null

    unset NEXUS_SUPERADMIN_USERNAME NEXUS_SUPERADMIN_NAME NEXUS_SUPERADMIN_PASSWORD
    echo "Bootstrap selesai untuk $username" >&2
}

load_environment() {
    [[ ! -f "$ENV_FILE" ]] && return 0
    while IFS= read -r line; do
        [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
        if [[ "$line" =~ ^([^=]+)=(.*)$ ]]; then
            export "${BASH_REMATCH[1]}=${BASH_REMATCH[2]}"
        fi
    done < "$ENV_FILE"
}

test_api() {
    curl -sf "$API_URL/health" 2>/dev/null | grep -q "^ok$"
}

if [[ ! -f "$ENV_FILE" ]]; then
    echo "Menyiapkan MariaDB lokal. Database yang sudah ada tidak akan dihapus."
    config=$(initialize_local_mariadb)
    echo "DEBUG main: config='$config'" >&2
    IFS='|' read -r db_user db_pass jwt_sec <<< "$config"
    echo "DEBUG main: db_user='$db_user' db_pass='${db_pass:0:4}...' jwt_sec='${jwt_sec:0:8}...'" >&2
    initialize_superadmin "$db_user" "$db_pass" "$jwt_sec"
else
    if ! grep -q "^NEXUS_DATABASE=mariadb$" "$ENV_FILE" || \
       ! grep -q "^NEXUS_ENV=development$" "$ENV_FILE"; then
        echo "ERROR: server/.env bukan konfigurasi development MariaDB" >&2
        exit 1
    fi

    if grep -q "change-me\|replace-with-at-least-32-random-bytes" "$ENV_FILE"; then
        read -rp "server/.env masih berisi nilai contoh. Ganti dengan config baru? [y/N]: " replace
        if [[ ! "$replace" =~ ^[Yy] ]]; then
            echo "ERROR: Konfigurasi contoh belum siap" >&2
            exit 1
        fi
        config=$(initialize_local_mariadb)
        IFS='|' read -r db_user db_pass jwt_sec <<< "$config"
        initialize_superadmin "$db_user" "$db_pass" "$jwt_sec"
    else
        echo "Menggunakan konfigurasi MariaDB lokal yang sudah ada"
    fi
fi

load_environment

if ! test_api; then
    echo "Memulai server API di background..."
    pushd "$SERVER_DIR" >/dev/null
    cargo run --bin nexus-pos-server > /tmp/nexus-pos-server.log 2>&1 &
    server_pid=$!
    popd >/dev/null

    echo "Menunggu API siap; build Rust pertama butuh beberapa menit..."
    attempt=0
    while [[ $attempt -lt 180 ]]; do
        if test_api; then
            echo "API siap!"
            break
        fi
        sleep 1
        ((attempt++))
    done

    if [[ $attempt -ge 180 ]]; then
        echo "ERROR: API tidak ready. Cek log: tail /tmp/nexus-pos-server.log" >&2
        exit 1
    fi
fi

export NEXUS_API_URL="$API_URL"

if ! command -v pnpm &>/dev/null; then
    echo "ERROR: pnpm tidak ditemukan. Install: npm install -g pnpm" >&2
    exit 1
fi

pushd "$REPO_ROOT" >/dev/null
if [[ ! -d "node_modules" ]]; then
    pnpm install
fi

echo "API lokal aktif. Membuka Nexus POS; kill server process setelah selesai."
pnpm tauri:dev
popd >/dev/null

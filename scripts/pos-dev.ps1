$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$serverDirectory = Join-Path $repoRoot 'server'
$environmentFile = Join-Path $serverDirectory '.env'
$apiUrl = 'http://127.0.0.1:8080'

function New-RandomToken {
    param([int]$ByteCount)

    $bytes = New-Object byte[] $ByteCount
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $generator.GetBytes($bytes)
    }
    finally {
        $generator.Dispose()
    }

    return [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}

function Get-MySqlClient {
    foreach ($commandName in @('mysql.exe', 'mariadb.exe')) {
        $command = Get-Command $commandName -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($command) {
            return $command.Source
        }
    }

    $candidates = @(
        $(if ($env:XAMPP_HOME) { Join-Path $env:XAMPP_HOME 'mysql\bin\mysql.exe' }),
        'C:\xampp\mysql\bin\mysql.exe',
        'D:\xampp\mysql\bin\mysql.exe'
    )
    foreach ($candidate in $candidates) {
        if ($candidate -and (Test-Path -LiteralPath $candidate)) {
            return $candidate
        }
    }

    throw 'Client MariaDB tidak ditemukan. Tambahkan mysql.exe ke PATH atau pasang XAMPP/MariaDB.'
}

function ConvertFrom-SecureText {
    param([System.Security.SecureString]$Value)

    $credential = New-Object System.Management.Automation.PSCredential('local', $Value)
    return $credential.GetNetworkCredential().Password
}

function Initialize-LocalMariaDb {
    $mysqlClient = Get-MySqlClient
    $databaseAvailable = Test-NetConnection -ComputerName 127.0.0.1 -Port 3306 -InformationLevel Quiet
    if (-not $databaseAvailable) {
        throw 'MariaDB tidak merespons di 127.0.0.1:3306. Jalankan service MySQL/MariaDB XAMPP terlebih dahulu.'
    }

    $adminUsername = Read-Host 'Username administrator MariaDB [root]'
    if ([string]::IsNullOrWhiteSpace($adminUsername)) {
        $adminUsername = 'root'
    }
    if ($adminUsername -notmatch '^[A-Za-z0-9_.-]+$') {
        throw 'Username administrator hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.'
    }

    $secureAdminPassword = Read-Host 'Password administrator MariaDB (Enter jika kosong)' -AsSecureString
    $adminPassword = ConvertFrom-SecureText $secureAdminPassword
    if ($adminPassword -match '[\r\n]') {
        throw 'Password administrator tidak boleh berisi baris baru.'
    }

    $databaseUsername = 'koneko_test_' + [Guid]::NewGuid().ToString('N').Substring(0, 8)
    $databasePassword = New-RandomToken 32
    $jwtSecret = New-RandomToken 48
    $temporaryDirectory = Join-Path $env:TEMP ('koneko-pos-setup-' + [Guid]::NewGuid().ToString('N'))

    try {
        New-Item -ItemType Directory -Path $temporaryDirectory | Out-Null
        $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
        $directoryAcl = Get-Acl -LiteralPath $temporaryDirectory
        $directoryAcl.SetAccessRuleProtection($true, $false)
        $directoryAcl.SetOwner($identity)
        $inheritance = [System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor
            [System.Security.AccessControl.InheritanceFlags]::ObjectInherit
        $privateRule = [System.Security.AccessControl.FileSystemAccessRule]::new(
            $identity,
            [System.Security.AccessControl.FileSystemRights]::FullControl,
            $inheritance,
            [System.Security.AccessControl.PropagationFlags]::None,
            [System.Security.AccessControl.AccessControlType]::Allow
        )
        $directoryAcl.SetAccessRule($privateRule)
        Set-Acl -LiteralPath $temporaryDirectory -AclObject $directoryAcl

        $escapedAdminPassword = $adminPassword.Replace('\', '\\').Replace('"', '\"')
        $defaultsFile = Join-Path $temporaryDirectory 'client.cnf'
        $sqlFile = Join-Path $temporaryDirectory 'setup.sql'
        $defaultsContent = @"
[client]
user=$adminUsername
password="$escapedAdminPassword"
host=127.0.0.1
port=3306
"@
        $sqlContent = @"
CREATE DATABASE IF NOT EXISTS koneko_pos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER '$databaseUsername'@'127.0.0.1' IDENTIFIED BY '$databasePassword';
GRANT ALL PRIVILEGES ON koneko_pos.* TO '$databaseUsername'@'127.0.0.1';
"@
        [System.IO.File]::WriteAllText($defaultsFile, $defaultsContent, [System.Text.Encoding]::ASCII)
        [System.IO.File]::WriteAllText($sqlFile, $sqlContent, [System.Text.Encoding]::ASCII)

        $previousErrorActionPreference = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            $connectionOutput = & $mysqlClient "--defaults-extra-file=$defaultsFile" `
                --protocol=tcp --host=127.0.0.1 --batch --skip-column-names --execute 'SELECT 1' 2>&1
            $connectionExitCode = $LASTEXITCODE
        }
        finally {
            $ErrorActionPreference = $previousErrorActionPreference
        }
        if ($connectionExitCode -ne 0) {
            $connectionError = (@($connectionOutput) | ForEach-Object { "$_" }) -join ' '
            throw "Login ke MariaDB gagal (mysql exit $connectionExitCode): $connectionError"
        }

        $previousErrorActionPreference = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            $setupOutput = Get-Content -LiteralPath $sqlFile -Raw |
                & $mysqlClient "--defaults-extra-file=$defaultsFile" --protocol=tcp --host=127.0.0.1 2>&1
            $setupExitCode = $LASTEXITCODE
        }
        finally {
            $ErrorActionPreference = $previousErrorActionPreference
        }
        if ($setupExitCode -ne 0) {
            $setupError = (@($setupOutput) | ForEach-Object { "$_" }) -join ' '
            $setupError = $setupError.Replace($databasePassword, '[redacted]')
            if ($adminPassword.Length -gt 0) {
                $setupError = $setupError.Replace($adminPassword, '[redacted]')
            }
            throw "Pembuatan database/akun uji gagal (mysql exit $setupExitCode): $setupError"
        }

        return [pscustomobject]@{
            DatabaseUsername = $databaseUsername
            DatabasePassword = $databasePassword
            JwtSecret = $jwtSecret
        }
    }
    finally {
        $adminPassword = $null
        $secureAdminPassword.Dispose()
        if (Test-Path -LiteralPath $temporaryDirectory) {
            Remove-Item -LiteralPath $temporaryDirectory -Recurse -Force
        }
    }
}

function Initialize-SuperAdmin {
    param([Parameter(Mandatory = $true)][pscustomobject]$Configuration)

    $username = Read-Host 'Username baru Super Admin [admin-utama]'
    if ([string]::IsNullOrWhiteSpace($username)) {
        $username = 'admin-utama'
    }
    $displayName = Read-Host 'Nama Super Admin [Administrator]'
    if ([string]::IsNullOrWhiteSpace($displayName)) {
        $displayName = 'Administrator'
    }

    do {
        $securePassword = Read-Host 'Password Super Admin (minimal 12 karakter)' -AsSecureString
        $password = ConvertFrom-SecureText $securePassword
        if ($password.Length -lt 12) {
            Write-Host 'Password minimal 12 karakter.' -ForegroundColor Yellow
            $securePassword.Dispose()
        }
    } while ($password.Length -lt 12)

    $env:KONEKO_SUPERADMIN_USERNAME = $username
    $env:KONEKO_SUPERADMIN_NAME = $displayName
    $env:KONEKO_SUPERADMIN_PASSWORD = $password
    $env:KONEKO_ENV = 'development'
    $env:KONEKO_DATABASE = 'mariadb'
    $databaseUrl = "mysql://$($Configuration.DatabaseUsername):$($Configuration.DatabasePassword)@127.0.0.1:3306/koneko_pos"
    $env:DATABASE_URL = $databaseUrl
    $env:MIGRATOR_DATABASE_URL = $databaseUrl
    $env:JWT_SECRET = $Configuration.JwtSecret
    $env:KONEKO_BIND = '127.0.0.1:8080'
    $env:KONEKO_ALLOWED_ORIGINS = 'http://localhost:1420,tauri://localhost,http://tauri.localhost'
    Push-Location $serverDirectory
    try {
        & cargo run --bin bootstrap_superadmin
        if ($LASTEXITCODE -ne 0) {
            throw 'Bootstrap Super Admin gagal. Periksa pesan Cargo/database di atas.'
        }

        $environmentContent = @(
            '# Dibuat otomatis oleh pnpm.cmd pos:dev. Jangan gunakan untuk production.'
            'KONEKO_ENV=development'
            'KONEKO_DATABASE=mariadb'
            "DATABASE_URL=$databaseUrl"
            "MIGRATOR_DATABASE_URL=$databaseUrl"
            "JWT_SECRET=$($Configuration.JwtSecret)"
            'KONEKO_BIND=127.0.0.1:8080'
            'KONEKO_ALLOWED_ORIGINS=http://localhost:1420,tauri://localhost,http://tauri.localhost'
        ) -join "`r`n"
        [System.IO.File]::WriteAllText(
            $environmentFile,
            $environmentContent + "`r`n",
            [System.Text.Encoding]::ASCII
        )
    }
    finally {
        Pop-Location
        Remove-Item Env:KONEKO_SUPERADMIN_USERNAME -ErrorAction SilentlyContinue
        Remove-Item Env:KONEKO_SUPERADMIN_NAME -ErrorAction SilentlyContinue
        Remove-Item Env:KONEKO_SUPERADMIN_PASSWORD -ErrorAction SilentlyContinue
        $password = $null
        $securePassword.Dispose()
    }

    Write-Host "Bootstrap selesai untuk $username. Akun yang sudah ada tidak diubah." -ForegroundColor Green
}

function Import-LocalEnvironment {
    foreach ($line in Get-Content -LiteralPath $environmentFile) {
        if ([string]::IsNullOrWhiteSpace($line) -or $line.TrimStart().StartsWith('#')) {
            continue
        }
        $separator = $line.IndexOf('=')
        if ($separator -gt 0) {
            $name = $line.Substring(0, $separator)
            $value = $line.Substring($separator + 1)
            Set-Item -Path "Env:$name" -Value $value
        }
    }
}

function Test-LocalApi {
    try {
        $response = Invoke-WebRequest -Uri "$apiUrl/health" -UseBasicParsing -TimeoutSec 2
        return $response.StatusCode -eq 200 -and $response.Content.Trim() -eq 'ok'
    }
    catch {
        return $false
    }
}

$setupConfiguration = $null
if (-not (Test-Path -LiteralPath $environmentFile)) {
    Write-Host 'Menyiapkan MariaDB lokal. Database yang sudah ada tidak akan dihapus.' -ForegroundColor Cyan
    $setupConfiguration = Initialize-LocalMariaDb
}
else {
    $databaseSetting = Get-Content -LiteralPath $environmentFile |
        Where-Object { $_ -match '^KONEKO_DATABASE=' } |
        Select-Object -First 1
    $environmentSetting = Get-Content -LiteralPath $environmentFile |
        Where-Object { $_ -match '^KONEKO_ENV=' } |
        Select-Object -First 1
    if ($databaseSetting -ne 'KONEKO_DATABASE=mariadb' -or $environmentSetting -ne 'KONEKO_ENV=development') {
        throw 'server\.env bukan konfigurasi uji MariaDB development. Script ini tidak akan mengubah konfigurasi tersebut.'
    }

    $existingConfiguration = Get-Content -LiteralPath $environmentFile -Raw
    if ($existingConfiguration -match '(?i)change-me|replace-with-at-least-32-random-bytes') {
        $replaceExample = Read-Host 'server\.env masih berisi nilai contoh. Ganti dengan konfigurasi uji lokal baru? [y/N]'
        if ($replaceExample -notmatch '^(y|yes)$') {
            throw 'Konfigurasi contoh belum siap. Jalankan ulang pnpm.cmd pos:dev untuk mencoba setup otomatis.'
        }
        $setupConfiguration = Initialize-LocalMariaDb
    }
    else {
        Write-Host 'Menggunakan konfigurasi MariaDB lokal yang sudah ada.' -ForegroundColor Cyan
    }
}

if ($setupConfiguration) {
    Initialize-SuperAdmin -Configuration $setupConfiguration
}
Import-LocalEnvironment

if (-not (Test-LocalApi)) {
    $powershellPath = Join-Path $PSHOME 'powershell.exe'
    Start-Process -FilePath $powershellPath `
        -WorkingDirectory $serverDirectory `
        -ArgumentList @('-NoProfile', '-NoExit', '-Command', 'cargo run --bin koneko-pos-server') |
        Out-Null

    Write-Host 'Menunggu API siap; build Rust pertama mungkin memerlukan beberapa menit.' -ForegroundColor Cyan
    $apiReady = $false
    $lastApiError = $null
    for ($attempt = 0; $attempt -lt 180; $attempt++) {
        try {
            $response = Invoke-WebRequest -Uri "$apiUrl/health" -UseBasicParsing -TimeoutSec 2
            if ($response.StatusCode -eq 200 -and $response.Content.Trim() -eq 'ok') {
                $apiReady = $true
                break
            }
        }
        catch {
            $lastApiError = $_.Exception.Message
        }
        Start-Sleep -Seconds 1
    }
    if (-not $apiReady) {
        throw "API belum siap. Periksa jendela server yang dibuka. Pesan terakhir: $lastApiError"
    }
}

$env:KONEKO_API_URL = $apiUrl
$pnpm = Get-Command pnpm.cmd -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $pnpm) {
    throw 'pnpm.cmd tidak ditemukan di PATH.'
}

Push-Location $repoRoot
try {
    if (-not (Test-Path -LiteralPath (Join-Path $repoRoot 'node_modules'))) {
        & $pnpm.Source install
        if ($LASTEXITCODE -ne 0) {
            throw 'Instalasi dependency frontend gagal.'
        }
    }
    Write-Host 'API lokal aktif. Membuka Koneko POS; tutup jendela API setelah selesai menguji.' -ForegroundColor Green
    & $pnpm.Source tauri:dev
    if ($LASTEXITCODE -ne 0) {
        throw 'Aplikasi Tauri gagal dijalankan.'
    }
}
finally {
    Pop-Location
}

# Nexus POS

Desktop POS berbasis Tauri 2, React, TypeScript, dan Rust. Tahap 1 menyediakan
login online multi-company, role, pengelolaan company oleh Super Admin, jenis
usaha/feature flags, akun company, dan audit aktivitas dasar. POS, inventori,
database SQLite offline, dan sinkronisasi belum tersedia.

## Prasyarat

- Windows: Rust stable/MSVC, Node.js, pnpm, dan WebView2.
- PostgreSQL dengan dukungan Row-Level Security.
- API harus diakses melalui HTTPS di luar alamat lokal. Untuk deployment VPS,
  tempatkan API di belakang reverse proxy TLS; jangan buka port API publik
  tanpa TLS dan aturan firewall. Pasang rate limit untuk endpoint login di
  reverse proxy, dan gunakan TLS juga untuk koneksi PostgreSQL production.

## Menyiapkan PostgreSQL

Gunakan role migrasi terpisah dari role aplikasi. Jalankan sebagai administrator
PostgreSQL, ganti password contoh, dan jangan simpan password sungguhan di
repository:

```sql
CREATE ROLE nexus_migrator LOGIN PASSWORD 'ganti-password-migrator'
    NOSUPERUSER NOBYPASSRLS;
CREATE ROLE nexus_app LOGIN PASSWORD 'ganti-password-aplikasi'
    NOSUPERUSER NOBYPASSRLS;
CREATE DATABASE nexus_pos OWNER nexus_migrator;
\connect nexus_pos
ALTER SCHEMA public OWNER TO nexus_migrator;
GRANT CONNECT ON DATABASE nexus_pos TO nexus_app;
GRANT USAGE ON SCHEMA public TO nexus_app;
ALTER DEFAULT PRIVILEGES FOR ROLE nexus_migrator IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO nexus_app;
ALTER DEFAULT PRIVILEGES FOR ROLE nexus_migrator IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO nexus_app;
```

Salin `server/.env.example` ke `server/.env` untuk pengembangan lokal, lalu isi
URL `DATABASE_URL` dengan role aplikasi dan `MIGRATOR_DATABASE_URL` dengan role
migrasi. Jangan gunakan role PostgreSQL superuser sebagai `DATABASE_URL`;
server menolak role superuser/`BYPASSRLS` di production. Migrasi berjalan saat
server mulai.

## Membuat akun Super Admin

Dari PowerShell, masuk ke folder `server`, set kredensial bootstrap hanya di
environment terminal, lalu jalankan perintah bootstrap. Bootstrap tidak
mengganti password akun yang sudah ada:

```powershell
$env:NEXUS_SUPERADMIN_USERNAME = "admin-utama"
$env:NEXUS_SUPERADMIN_NAME = "Administrator"
$env:NEXUS_SUPERADMIN_PASSWORD = "<password-kuat-minimal-12-karakter>"
cargo run --bin bootstrap_superadmin
```

Server membutuhkan `JWT_SECRET` minimal 32 byte acak, `DATABASE_URL`,
`MIGRATOR_DATABASE_URL`, dan `NEXUS_ENV=development` (atau `production`). Atur
`NEXUS_BIND` dan `NEXUS_ALLOWED_ORIGINS` sesuai deployment. Jalankan API:

```powershell
cargo run --bin nexus-pos-server
```

## Menjalankan desktop

Dari root repository, pastikan API aktif. Untuk API lokal:

```powershell
$env:NEXUS_API_URL = "http://127.0.0.1:8080"
pnpm.cmd install
pnpm.cmd tauri:dev
```

Untuk VPS, set `NEXUS_API_URL` ke alamat HTTPS API sebelum menjalankan aplikasi.
Token API hanya berada di memori proses Rust; tidak disimpan di `localStorage`.
Sesi Tahap 1 berakhir saat aplikasi ditutup atau token kedaluwarsa. Login offline
dan pemulihan sesi akan dibangun pada Tahap 4.

## Akun uji dan checklist Tahap 1

Tidak ada akun/password demo bawaan. Setelah bootstrap, login sebagai Super
Admin dan buat dua company dari halaman **Kelola company**, misalnya `DEMO-RETAIL`
(jenis Retail) dan `DEMO-JASA` (jenis Jasa). Tentukan username dan password
Owner yang berbeda/kuat untuk tiap company. Akun dan data uji dibuat melalui
aplikasi, bukan ditanam sebagai kredensial di source code.

1. Login dengan Owner tiap kode company dan pastikan nama/jenis usaha berbeda.
2. Buat akun Kasir/Gudang di company pertama; pastikan username itu tidak bisa
   dipakai untuk login ke company kedua.
3. Pastikan Kasir tidak dapat membuka pengelolaan pengguna/fitur dan server
   menolak permintaan tanpa role yang sesuai.
4. Ganti jenis usaha dan toggle fitur; muat ulang sesi, pastikan nilainya
   tersimpan dan tidak ada data yang dihapus.
5. Ganti password; password lama harus gagal dan password baru harus berhasil.
6. Periksa log aktivitas company, lalu nonaktifkan company dari Super Admin;
   request Owner berikutnya harus ditolak server.

### Pemeriksaan kode

```powershell
pnpm.cmd build
cargo test --manifest-path server\Cargo.toml
cargo check --manifest-path src-tauri\Cargo.toml
```

Tes integrasi PostgreSQL tetap perlu dijalankan terhadap database uji. Jangan
gunakan database production untuk checklist atau tes lintas-company.

Lihat [PROGRES.md](./PROGRES.md) untuk status seluruh fitur dan urutan tahap.

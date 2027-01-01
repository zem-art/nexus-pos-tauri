# Koneko POS

Desktop POS berbasis Tauri 2, React, TypeScript, dan Rust. Tahap 1 menyediakan
login online multi-company, role, pengelolaan company oleh Super Admin, jenis
usaha/feature flags, akun company, dan audit aktivitas dasar. POS, inventori,
database SQLite offline, dan sinkronisasi belum tersedia.

## Prasyarat

- Windows: Rust stable/MSVC, Node.js, pnpm, dan WebView2.
- MariaDB untuk uji coba lokal **atau** PostgreSQL untuk jalur production.
- API harus diakses melalui HTTPS di luar alamat lokal. Untuk deployment VPS,
  tempatkan API di belakang reverse proxy TLS; jangan buka port API publik
  tanpa TLS dan aturan firewall. Pasang rate limit untuk endpoint login di
  reverse proxy, dan gunakan TLS juga untuk koneksi PostgreSQL production.

## Uji coba lokal menggunakan MariaDB (bukan production)

Mode MariaDB ini disediakan hanya agar alur Tahap 1 dapat dicoba tanpa
PostgreSQL. MariaDB tidak menyediakan kebijakan PostgreSQL Row-Level Security
(RLS), sehingga jangan gunakan konfigurasi/database ini untuk production atau
menaruhnya di jaringan publik. API tetap memeriksa company dan role pada setiap
permintaan; mode ini hanya menerima database dan bind API localhost.
Production tetap wajib PostgreSQL dengan RLS.

Pastikan MariaDB/XAMPP berjalan di port `3306`, `cargo`, `pnpm`, dan Node.js
tersedia. Script menemukan `mysql.exe` melalui `PATH` atau instalasi XAMPP pada
`C:\xampp`/`D:\xampp`. Dari root repository, jalankan:

```powershell
pnpm.cmd pos:dev
```

Pada penggunaan pertama, script akan meminta kredensial administrator MariaDB
dan kredensial Super Admin yang ingin dibuat. Script membuat database
`koneko_pos` hanya jika belum ada, membuat akun database khusus uji dengan hak
hanya pada database tersebut, membuat `server\.env` dengan secret acak, lalu
menjalankan API dan aplikasi desktop. Password administrator database hanya
dipakai sementara dan tidak disimpan. Database yang sudah ada tidak dihapus.
Simpan username/password Super Admin yang Anda masukkan untuk login, lalu
daftarkan company dan akun Owner dari aplikasi.

Pada pemakaian berikutnya, perintah yang sama memakai konfigurasi yang sudah
ada. API berjalan di jendela PowerShell terpisah; biarkan tetap terbuka selama
menguji aplikasi dan tutup jendela itu setelah selesai. File `server\.env`
diabaikan Git. Bila file konfigurasi sudah ada tetapi bukan mode MariaDB
development, script berhenti tanpa mengubahnya.

Data MariaDB uji coba tidak otomatis dipindahkan ke PostgreSQL. Saat beralih
untuk production, gunakan database PostgreSQL tersendiri dan ubah
`KONEKO_DATABASE`, `DATABASE_URL`, serta `MIGRATOR_DATABASE_URL` secara sengaja.
Jangan gunakan script atau database lokal ini untuk production.

Migrasi MariaDB khusus uji coba ada di `server\migrations\mariadb`; API
memilihnya berdasarkan `KONEKO_DATABASE=mariadb`.

### Troubleshooting MariaDB

Jika setup menampilkan `ERROR 1034 ... Index for table 'global_priv' is
corrupt` atau `Index for table 'db' is corrupt`, masalahnya ada pada tabel hak
akses internal MariaDB, bukan Git Bash atau pnpm. Jangan hapus folder database
atau tabel `mysql`. Untuk XAMPP:

1. Hentikan MySQL di XAMPP Control Panel dan salin folder
   `C:\xampp\mysql\data` ke lokasi backup terpisah. Setelah backup selesai,
   nyalakan kembali MySQL.
2. Dari Git Bash, perbaiki tabel sistem yang rusak. Karena pada beberapa kasus
   lebih dari satu tabel hak akses dapat terdampak, jalankan keduanya:

   ```bash
   /c/xampp/mysql/bin/mysqlcheck.exe --host=127.0.0.1 --port=3306 --user=root --password --repair mysql global_priv
   /c/xampp/mysql/bin/mysqlcheck.exe --host=127.0.0.1 --port=3306 --user=root --password --repair mysql db
   ```

   Masukkan password `root` saat diminta; jika akun memang tidak memakai
   password, tekan Enter. Sesuaikan path bila XAMPP dipasang di lokasi lain.
3. Pastikan kedua tabel berstatus `OK`:

   ```bash
   /c/xampp/mysql/bin/mysqlcheck.exe --host=127.0.0.1 --port=3306 --user=root --password --check --verbose mysql global_priv db
   ```

   Jika hasilnya `OK` dengan exit code `0`, jalankan ulang
   `pnpm run pos:dev`. Script menggunakan `CREATE DATABASE IF NOT EXISTS`,
   jadi database yang mungkin sudah dibuat oleh percobaan sebelumnya tidak
   dihapus. Jika pembuatan akun sempat berhasil tetapi grant gagal, percobaan
   berikutnya mungkin meninggalkan satu akun uji tanpa hak database; akun itu
   tidak dipakai aplikasi.

Jika `mysqlcheck` gagal, jangan lanjut mengubah tabel sistem secara manual.
Pulihkan dari backup MariaDB atau periksa instalasi/datadir bersama log server
terlebih dahulu.

Jika server lama menampilkan error SQLx tentang `MySqlTypeInfo` bertipe `Tiny`
atau kolom `BLOB` yang diminta sebagai `String`, hentikan jendela API lama
dengan `Ctrl+C`, tutup aplikasi, lalu jalankan kembali `pnpm run pos:dev` dari
root repository agar server Rust dibangun ulang dengan kompatibilitas tipe
boolean dan teks MariaDB.

## Jalur PostgreSQL untuk production

Gunakan role migrasi terpisah dari role aplikasi. Jalankan sebagai administrator
PostgreSQL, ganti password contoh, dan jangan simpan password sungguhan di
repository:

```sql
CREATE ROLE koneko_migrator LOGIN PASSWORD 'ganti-password-migrator'
    NOSUPERUSER NOBYPASSRLS;
CREATE ROLE koneko_app LOGIN PASSWORD 'ganti-password-aplikasi'
    NOSUPERUSER NOBYPASSRLS;
CREATE DATABASE koneko_pos OWNER koneko_migrator;
\connect koneko_pos
ALTER SCHEMA public OWNER TO koneko_migrator;
GRANT CONNECT ON DATABASE koneko_pos TO koneko_app;
GRANT USAGE ON SCHEMA public TO koneko_app;
ALTER DEFAULT PRIVILEGES FOR ROLE koneko_migrator IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO koneko_app;
ALTER DEFAULT PRIVILEGES FOR ROLE koneko_migrator IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO koneko_app;
```

Salin `server/.env.example` ke `server/.env`, pertahankan
`KONEKO_DATABASE=postgres`, lalu isi URL `DATABASE_URL` dengan role aplikasi dan
`MIGRATOR_DATABASE_URL` dengan role
migrasi. Jangan gunakan role PostgreSQL superuser sebagai `DATABASE_URL`;
server menolak role superuser/`BYPASSRLS` di production. Migrasi berjalan saat
server mulai. Migrasi PostgreSQL `0002` mengonversi ID UUID dan audit JSON ke
teks untuk kompatibilitas lintas driver tanpa menghapus nilainya. Buat backup
dan uji migrasi pada salinan database sebelum menjalankannya pada data penting.

## Bootstrap Super Admin manual (opsional)

Bagian ini hanya diperlukan bila menjalankan bootstrap secara manual. Untuk
uji coba MariaDB lokal, gunakan `pnpm.cmd pos:dev` seperti langkah di atas.
Bootstrap tidak mengganti password akun yang sudah ada:

```powershell
Set-Location server
$env:KONEKO_SUPERADMIN_USERNAME = "admin-utama"
$env:KONEKO_SUPERADMIN_NAME = "Administrator"
$env:KONEKO_SUPERADMIN_PASSWORD = "<password-kuat-minimal-12-karakter>"
cargo run --bin bootstrap_superadmin
```

Server membutuhkan `KONEKO_DATABASE=postgres`, `JWT_SECRET` minimal 32 byte
acak, `DATABASE_URL`, `MIGRATOR_DATABASE_URL`, dan `KONEKO_ENV=development`
(atau `production`). Atur
`KONEKO_BIND` dan `KONEKO_ALLOWED_ORIGINS` sesuai deployment. Jalankan API:

```powershell
cargo run --bin koneko-pos-server
```

## Menjalankan desktop

Dari root repository, pastikan API aktif. Untuk API lokal:

```powershell
$env:KONEKO_API_URL = "http://127.0.0.1:8080"
pnpm.cmd install
pnpm.cmd tauri:dev
```

Untuk VPS, set `KONEKO_API_URL` ke alamat HTTPS API sebelum menjalankan aplikasi.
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

Untuk jalur MariaDB uji coba, gunakan checklist yang sama terhadap database
lokal. Tes tersebut bukan pengganti uji integrasi PostgreSQL/RLS. Jangan
gunakan database production untuk checklist atau tes lintas-company.

Lihat [PROGRES.md](./PROGRES.md) untuk status seluruh fitur dan urutan tahap.

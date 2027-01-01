# Alur Koneko POS

Dokumen ini memisahkan **alur yang sudah berjalan sekarang** dari **alur target
yang masih direncanakan**. Diagram Mermaid dapat disalin ke editor Markdown
yang mendukung Mermaid.

## 1. Alur yang berjalan sekarang

### Menyiapkan aplikasi lokal

```mermaid
flowchart TD
    A[Pengguna menjalankan pnpm run pos:dev] --> B{Konfigurasi lokal tersedia?}
    B -- Belum --> C[Script meminta akses admin MariaDB]
    C --> D[Pastikan database koneko_pos dan buat akun DB uji terbatas]
    D --> E[Buat server/.env berisi secret lokal]
    E --> F[Bootstrap akun Super Admin]
    B -- Sudah --> G[Gunakan konfigurasi MariaDB yang ada]
    F --> H[Jalankan migrasi MariaDB dan API Axum]
    G --> H
    H --> I[Buka aplikasi desktop Tauri]
    I --> J[Frontend React berkomunikasi melalui command Rust]
    J --> K[API lokal 127.0.0.1:8080]
    K --> L[(Database MariaDB koneko_pos)]
```

Pada pemakaian berikutnya, script menggunakan `server/.env` yang sudah ada.
Database tidak dihapus. MariaDB ini hanya untuk uji development; PostgreSQL
tetap jalur production. Akun Super Admin dibuat saat bootstrap awal, bukan
setiap aplikasi dijalankan.

### Login dan sesi

```mermaid
flowchart TD
    A[Pengguna membuka form Masuk] --> B{Jenis akun}
    B -- Super Admin --> C[Masukkan username dan password]
    B -- Company --> D[Masukkan kode company, username, dan password]
    C --> E[Frontend memanggil command Tauri login_superadmin]
    D --> F[Frontend memanggil command Tauri login_company]
    E --> G[API memeriksa akun Super Admin aktif]
    F --> H[API mencari company dan user pada company tersebut]
    H --> I{Company dan user aktif?}
    I -- Tidak --> Z[Login ditolak]
    I -- Ya --> J[Verifikasi password hash Argon2]
    G --> K{Password benar dan akun aktif?}
    J --> K
    K -- Tidak --> Z
    K -- Ya --> L[Buat token sesi JWT]
    L --> M[Token disimpan di memori proses Rust]
    M --> N{Role}
    N -- Super Admin --> O[Halaman Kelola Company]
    N -- Owner --> P[Beranda/Pengaturan company]
    N -- Kasir --> Q[Beranda dengan identitas role Kasir]
    N -- Admin atau Gudang --> R[Beranda sesuai sesi company]
    O --> S[Request selanjutnya mengirim token ke API]
    P --> S
    Q --> S
    R --> S
    S --> T[API memvalidasi token, role, status akun, dan company]
    T --> U[Logout atau token kedaluwarsa mengakhiri sesi]
```

Super Admin masuk dengan username + password. Pengguna company masuk dengan
kode company + username + password. Password disimpan sebagai hash, dan token
tidak disimpan di `localStorage`. Login offline belum tersedia.

### Pendaftaran company oleh Super Admin

```mermaid
flowchart TD
    A[Super Admin login] --> B[Buka Kelola Company]
    B --> C[Isi kode, nama, jenis usaha, dan akun awal Owner]
    C --> D[API memeriksa role Super Admin dan validasi data]
    D --> E{Kode atau username sudah dipakai?}
    E -- Ya --> F[Tampilkan error; transaksi gagal]
    E -- Tidak --> G[Transaksi database]
    G --> H[Buat company aktif]
    G --> I[Buat akun Owner pada company itu]
    G --> J[Simpan feature flags bawaan jenis usaha]
    H --> K[Commit seluruh perubahan]
    I --> K
    J --> K
    K --> L[Owner login memakai kode company dan akun Owner]
```

Pembuatan company, Owner, dan feature flags dilakukan dalam satu transaksi.
Menonaktifkan company mengubah status menjadi nonaktif; tidak menghapus data.

### Yang sudah diuji pengguna

- Login berhasil sebagai Super Admin, Owner, dan Kasir menggunakan MariaDB
  lokal.
- Ini mengonfirmasi smoke test autentikasi untuk tiga role. Belum berarti
  transaksi POS, isolasi data lintas-company, semua izin, atau seluruh alur
  administrasi sudah diuji end-to-end.
- Katalog/produk, stok, penjualan, pembayaran, shift, refund, database lokal
  SQLite, dan sinkronisasi offline belum tersedia.

## 2. Alur target berikutnya (rencana, belum diimplementasikan)

```mermaid
flowchart TD
    A[Perangkat baru] --> B[Login pertama wajib online]
    B --> C[Server memvalidasi user, company, perangkat, dan role]
    C --> D[Perangkat menerima izin sesi offline berbatas waktu]
    D --> E[Siapkan database SQLite lokal terpisah per company]
    E --> F{Koneksi internet tersedia?}
    F -- Ya --> G[Kasir bekerja; data bisnis lokal dan server tersinkron]
    F -- Tidak --> H[Kasir tetap bekerja dari SQLite lokal]
    H --> I[Transaksi, pembayaran, dan ledger stok dalam satu transaksi lokal]
    I --> J[Catat event ke antrean outbox dengan UUID idempotensi]
    J --> K[Tampilkan jumlah antrean dan status sinkronisasi]
    K --> L[Koneksi kembali atau pengguna memilih Sinkronkan]
    L --> M[Kirim event ke API tepercaya]
    G --> M
    M --> N[Server memvalidasi hak akses dan idempotensi]
    N --> O{Event sudah diterima?}
    O -- Ya --> P[Balas sukses tanpa membuat transaksi ganda]
    O -- Belum --> Q[Simpan transaksi dan pergerakan stok atomik]
    Q --> R{Ada konflik atau stok minus?}
    R -- Tidak --> S[Konfirmasi sinkron dan perbarui cursor]
    R -- Ya --> T[Tandai konflik/stok minus untuk ditinjau]
    P --> U[Perbarui status antrean lokal]
    S --> U
    T --> U
```

### Prinsip alur target

1. Login pertama di perangkat harus online. Login offline selanjutnya dibatasi
   masa berlaku yang ditentukan kebijakan aplikasi.
2. SQLite menyimpan data lokal per company. Operasi penjualan, pembayaran, dan
   pergerakan stok harus atomik.
3. Event memakai UUID dan kunci idempotensi agar pengiriman ulang tidak
   menggandakan transaksi. Stok dihitung dari ledger pergerakan.
4. Perubahan data master yang bertabrakan tidak ditimpa diam-diam; konflik
   ditampilkan untuk ditinjau. Stok minus akibat transaksi offline beberapa
   perangkat juga ditandai.
5. PostgreSQL menjadi database pusat production. MariaDB hanya target
   development lokal saat ini.

## Status tahap

Tahap 1 sedang diuji. Login Super Admin, Owner, dan Kasir sudah dikonfirmasi
berhasil oleh pengguna. Uji lintas-company, pengelolaan company/akun, dan
pemeriksaan seluruh izin masih perlu dilengkapi. Jangan menganggap diagram
target offline sebagai fitur yang sudah tersedia.

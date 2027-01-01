# Progres Koneko POS

Dokumen ini menjadi daftar status fitur dan diperbarui setiap tahap selesai.

**Arti status:** `Ada terbatas` = hanya tampilan/demo, belum siap operasional;
`Belum ada` = belum diimplementasikan; `Belum diuji` = belum ada validasi yang
membuktikan fitur bekerja end-to-end.

## Kondisi saat analisis awal

- Aplikasi: Tauri 2 (Cargo lock mengunci Tauri 2.9.5), React 19, Vite 7,
  TypeScript 5.8, React Router 7, Zustand 5, Tailwind CSS 4.
- Backend Rust hanya memiliki command contoh `greet`; plugin Tauri yang
  terpasang hanya `opener`.
- Belum ada database lokal, autentikasi backend, atau layanan backend online.
  Tidak ditemukan dependensi SQLite, migrasi, atau tes otomatis aplikasi.
- Login hanya menerima `admin` / `admin` di frontend dan status login disimpan
  di `localStorage`; ini bukan autentikasi aman.
- Tema terang/gelap tersimpan di `localStorage`. Dashboard hanya berupa menu
  visual. Rute yang aktif hanya login, dashboard, dan pengaturan.
- Halaman POS dan inventori kosong/tidak aktif. Sebagian besar tautan dashboard
  mengarah ke URL kosong. Tombol akhiri shift tidak memiliki aksi. Status
  perangkat/printer/database pada pengaturan adalah nilai statis.
- Ukuran awal window adalah 1200x750, di bawah target minimum layar
  1366x768. Teks antarmuka masih mencampur Bahasa Indonesia dan Inggris.
- `pnpm.cmd build` saat analisis gagal pada pemeriksaan TypeScript karena tiga
  import/variabel tidak digunakan: `useAuthStore` di `end_shift.tsx`,
  `module_not_release` di header, dan `isAuthenticated` di pengaturan.
- Perintah Cargo tersedia di PowerShell saat analisis dan metadata berhasil
  dengan manifest `src-tauri`. Perintah metadata dari direktori root gagal
  karena `Cargo.toml` berada di `src-tauri`. Error `cargo` tidak ditemukan yang
  dilaporkan sebelumnya kemungkinan berasal dari PATH terminal saat itu;
  validasi `pnpm tauri:dev` belum dilakukan.
- Seluruh fitur di bawah belum diuji sebagai alur kerja operasional.

## Daftar fitur

| Area | Fitur | Status |
|---|---|---|
| Fondasi | Kerangka desktop Tauri dan frontend React | Ada terbatas |
| Fondasi | Tema terang/gelap | Ada terbatas; tersimpan lokal, belum diuji menyeluruh |
| Fondasi | Login company + username + password, ganti password, sesi | Login Super Admin, Owner, dan Kasir berhasil diuji pengguna pada MariaDB; Argon2, JWT 8 jam, token hanya di memori Tauri; ganti password belum dilaporkan diuji |
| Fondasi | Super Admin, pembuatan Owner dan aktivasi company | Bootstrap dan login Super Admin berhasil diuji; alur kelola company/aktivasi belum dilaporkan diuji lengkap |
| Fondasi | Isolasi tenant dan pemeriksaan akses di backend | Implementasi klaim token + filter company + RLS PostgreSQL; MariaDB uji hanya filter backend; tes lintas-company belum dilaporkan |
| Fondasi | Role Owner, Admin/Manajer, Kasir, Gudang | Login Owner dan Kasir berhasil diuji pengguna; batas izin tiap role belum diuji lengkap; PIN Kasir belum ada |
| Fondasi | Jenis usaha dan feature flags per company | Ada; perubahan jenis tidak menghapus data dan mempertahankan flags |
| Fondasi | Akun company, penonaktifan akun dan audit dasar | Ada; Owner/Admin dapat mengelola akun sesuai role |
| Fondasi | SQLite lokal dan login offline | Belum ada; tetap tahap 4 |
| Fondasi | API Axum, skema PostgreSQL/MariaDB, migrasi identitas | Migrasi lokal, bootstrap, dan login role berhasil diuji pengguna pada MariaDB; PostgreSQL/RLS belum diuji |
| Fondasi | Setup uji MariaDB satu perintah di Windows | Berhasil dipakai pengguna untuk konfigurasi lokal, bootstrap, menjalankan API/Tauri, dan login Super Admin/Owner/Kasir |
| Fondasi | Tes otomatis dan audit aktivitas | 11 unit test Rust lulus; audit company dasar tersedia; tes lintas-company dan alur database/UI penuh belum dilaporkan |
| Produk | Kategori, produk, SKU/barcode, harga modal/jual, foto | Belum ada |
| Produk | Varian, multi-satuan, harga grosir, ekspor/impor | Belum ada |
| Stok | Pergerakan stok, stok opname, batas minimum, riwayat | Belum ada |
| Kasir | Pencarian/scan, keranjang, diskon, pajak/biaya layanan | Belum ada |
| Kasir | Simpan/lanjutkan transaksi, pelanggan | Belum ada |
| Pembayaran | Tunai/kembalian, non-tunai manual, pembayaran gabungan | Belum ada |
| Struk | Printer 58/80mm, tes, laci, cetak ulang, PDF | Belum ada |
| Shift | Buka/tutup, modal, kas masuk/keluar, selisih | Belum ada |
| Transaksi | Void/refund dengan persetujuan dan pembalikan stok | Belum ada |
| Offline | Login offline berbatas waktu, antrean dan sinkronisasi | Belum ada |
| Offline | Idempotensi, konflik data, stok minus lintas perangkat | Belum ada |
| Operasional | Supplier, pembelian, pelanggan/poin/piutang, pengeluaran | Belum ada |
| Laporan | Dashboard, laporan penjualan/laba/stok, filter dan ekspor | Belum ada |
| Pengaturan | Profil, tema, pengaturan fitur company | Ada terbatas |
| Retail | Satuan/grosir/kedaluwarsa | Belum ada |
| Fashion | Varian ukuran/warna dan tukar barang | Belum ada |
| F&B | Meja, dine-in/take-away, dapur, topping, resep | Belum ada |
| Elektronik | IMEI/serial dan garansi | Belum ada |
| Bangunan/bengkel | Kuantitas desimal, piutang, biaya jasa | Belum ada |
| Apotek | Batch, FEFO, kedaluwarsa | Belum ada; resep/obat keras di luar cakupan sampai dikonfirmasi |
| Jasa | Layanan, status pengerjaan, petugas, komisi, uang muka | Belum ada |
| Rilis | UI operasional, uji menyeluruh, installer Windows | Belum ada |

## Rancangan arsitektur yang diusulkan

1. **Offline-first:** SQLite lokal terpisah per company pada perangkat; setiap
   tabel bisnis tetap menyimpan `company_id` sebagai pertahanan tambahan.
   Semua perubahan skema memakai migrasi berurutan dan tidak destruktif.
2. **Server:** PostgreSQL sebagai sumber data pusat, diakses melalui API
   terpercaya. Company context diambil dari sesi/token tervalidasi, bukan
   dipercaya dari input UI. Terapkan pemeriksaan role di Rust dan server serta
   PostgreSQL Row-Level Security; operasi Super Admin dipisahkan dari ruang
   data company.
3. **Isolasi relasi:** ID UUID global, kunci/relasi bisnis mencakup
   `(company_id, id)` agar referensi lintas-company tidak bisa dibuat.
   Perangkat dan nomor struk memiliki identitas/prefix sendiri.
4. **Keuangan dan stok:** simpan uang sebagai integer Rupiah; kuantitas pecahan
   dengan representasi desimal presisi tetap. Penjualan, pembayaran, item, dan
   pergerakan stok disimpan dalam satu transaksi database. Harga transaksi
   adalah snapshot. Stok berasal dari ledger pergerakan yang append-only, bukan
   ditimpa angka stok; stok minus hasil sinkronisasi ditandai untuk pemeriksaan.
5. **Sinkronisasi:** transactional outbox lokal dengan UUID/idempotency key,
   retry yang terlihat, cursor sinkronisasi, status dan aksi manual. Penjualan
   dan pergerakan stok adalah catatan append-only; data master yang berubah
   bersamaan menggunakan versi/optimistic concurrency dan masuk antrean konflik
   untuk diputuskan, tidak diselesaikan dengan last-write-wins diam-diam.
6. **Login offline:** login pertama wajib online. Server menerbitkan izin
   offline terbatas masa berlaku yang disimpan terlindungi di perangkat
   (misalnya Windows DPAPI); tidak menyimpan password mentah atau rahasia
   server di aplikasi. Durasi dan pencabutan memerlukan kebijakan yang
   disepakati.
7. **Jenis usaha:** konfigurasi fitur dan skema siap untuk semua vertikal sejak
   awal; template usaha hanya mengatur fitur/menu bawaan. Menonaktifkan fitur
   menyembunyikan akses tetapi tidak menghapus datanya.

## Pilihan backend online (estimasi awal)

Harga bergantung region, pemakaian, pajak, backup, dan kebutuhan SLA; angka di
bawah untuk perencanaan awal, bukan penawaran.

| Pilihan | Kelebihan | Kekurangan | Biaya awal indikatif |
|---|---|---|---|
| Supabase (PostgreSQL terkelola, Auth/Storage opsional, fungsi/API) | Jalur tercepat; PostgreSQL relasional; RLS membantu isolasi tenant; minim operasi server | Aturan bisnis finansial tetap perlu endpoint tepercaya dan RLS yang benar; ketergantungan layanan; biaya naik dengan compute/traffic | Gratis untuk prototipe; paket Pro mulai sekitar **US$25/bulan** untuk satu project/compute Micro menurut [halaman harga Supabase](https://supabase.com/pricing) saat analisis; biaya penggunaan tambahan dapat berlaku |
| API Rust (Axum) + Neon PostgreSQL | Kontrol penuh di Rust dan validasi server; Neon memisahkan database dari host API; mudah menguji kebijakan tenant | Harus membangun auth, API, antrean konflik, observabilitas dan deployment; compute skala-ke-nol dapat menambah jeda | Neon Free **US$0** untuk dev dengan batas; Launch berbasis pemakaian ([halaman harga Neon](https://neon.com/pricing) mencantumkan **US$0,106/CU-jam**), ditambah hosting API dan backup |
| API Rust + PostgreSQL pada VPS | Kendali penuh dan dapat diprediksi; satu stack operasional; bisa menghindari layanan managed tambahan | Tim bertanggung jawab atas patching, firewall, TLS, monitoring, backup/restore, failover dan respons insiden | Perkiraan kasar **US$6–25+/bulan** untuk VPS awal, belum termasuk backup terpisah, domain, pajak, dan waktu operasional |

**Keputusan pengguna:** API Rust (Axum) + PostgreSQL yang dikelola pada VPS.
Implementasi Tahap 1 mengikuti pilihan ini. Pilihan layanan VPS, domain/TLS,
backup, dan deployment production tetap perlu ditentukan sebelum peluncuran.

**Perubahan untuk pengujian lokal:** pengguna meminta MariaDB/MySQL karena
PostgreSQL belum tersedia di laptop. MariaDB didukung sementara sebagai mode
development (`KONEKO_DATABASE=mariadb`) dengan skema dan migrasi terpisah.
Server menolak mode MariaDB jika `KONEKO_ENV=production`; mode ini tidak
memiliki PostgreSQL RLS, URL database-nya dibatasi ke localhost, dan API hanya
boleh bind ke loopback. Ini bukan rekomendasi deployment. Saat beralih ke
PostgreSQL, set `KONEKO_DATABASE=postgres`, gunakan URL PostgreSQL, dan jalankan
migrasi PostgreSQL. Migrasi `0002` mengonversi kolom UUID/JSON ke representasi
teks tanpa menghapus nilai agar query kompatibel; backup tetap wajib sebelum
migrasi pada database yang sudah berisi data.

## Rencana tahap

| Tahap | Cakupan | Status |
|---|---|---|
| 0 | Audit kondisi saat ini, rancangan skema/tenant/sinkronisasi, pilihan backend dan rencana | Selesai; disetujui |
| 1 | Multi-company, login, role, jenis usaha/feature flags, fondasi database/migrasi yang siap offline | Implementasi tersedia; smoke test login Super Admin, Owner, Kasir lulus menurut pengguna; checklist isolasi company dan pengelolaan akun masih perlu dilengkapi |
| 2 | Produk, katalog, satuan/varian dasar, stok dan ledger | Belum dimulai |
| 3 | Kasir, pembayaran, struk | Belum dimulai |
| 4 | Login offline, outbox, sinkronisasi, konflik dan status koneksi | Belum dimulai |
| 5 | Shift, void, refund | Belum dimulai |
| 6 | Pembelian, supplier, pelanggan, pengeluaran | Belum dimulai |
| 7 | Laporan dan pengaturan | Belum dimulai |
| 8 | Retail lalu F&B | Belum dimulai |
| 9 | Fashion, elektronik, bangunan/bengkel, apotek tanpa resep/obat keras, jasa | Belum dimulai |
| 10 | Poles UX, validasi menyeluruh, installer Windows | Belum dimulai |

## Hasil implementasi Tahap 1

- Backend dipilih pengguna: API Rust (Axum) + PostgreSQL untuk VPS. Ada migrasi
  awal untuk company, akun, Super Admin, feature flags, audit events, dan RLS.
- API menyediakan login company/Super Admin, bootstrap Super Admin eksplisit,
  pembuatan company + Owner atomik, aktivasi/nonaktif company, pengelolaan akun
  company, ganti password, pengaturan jenis usaha/fitur, dan log aktivitas.
- Tauri menjadi klien API; token tidak dikirim ke localStorage. Form login
  menerima kode company, akun, dan password. Dashboard placeholder, akun demo
  hard-coded, menu tanpa rute, dan halaman POS/inventori kosong dihapus.
- Semua jenis usaha mendapat fitur inti yang sama; fitur khusus punya default
  per jenis dan tetap bisa diubah Owner. Perubahan jenis tidak menghapus atau
  mengubah pilihan fitur yang sudah tersimpan.
- Backend sekarang dapat memilih driver PostgreSQL atau MariaDB melalui
  `KONEKO_DATABASE`; MariaDB dibatasi hanya untuk development/uji coba. Migrasi
  MariaDB terpisah ada di `server/migrations/mariadb`, sedangkan skema
  PostgreSQL/RLS tetap dipertahankan untuk production.
- Form login diperjelas: input terang berwarna putih dengan teks gelap dan
  placeholder yang terbaca, sedangkan tema gelap memakai slate yang tidak
  hitam pekat.
- Ditambahkan `pnpm.cmd pos:dev` untuk setup uji lokal Windows: meminta
  kredensial admin MariaDB dan Super Admin, membuat database hanya jika belum
  ada, memberi akun aplikasi akses hanya ke `koneko_pos`, menghasilkan secret
  lokal, lalu membuka API dan Tauri. Kredensial admin database tidak disimpan;
  konfigurasi MariaDB yang sudah ada digunakan ulang, sementara konfigurasi
  PostgreSQL/production ditolak tanpa ditimpa.
- Jika koneksi MariaDB/setup gagal, launcher sekarang melakukan probe login
  lebih dulu dan menampilkan pesan error dari client MySQL; secret yang mungkin
  muncul pada error SQL disamarkan.
- Query login, otorisasi, daftar akun, dan feature flags kini mengubah kolom
  boolean MariaDB menjadi teks `true`/`false` sebelum decoding SQLx Any, karena
  driver Any tidak mendukung pembacaan native `TINYINT` MariaDB. Ditambahkan
  unit test untuk nilai boolean yang diterima/ditolak.
- Kolom hash password MariaDB kini di-cast ke `CHAR(255)` (yang menjadi
  `VARCHAR(255)`); PostgreSQL menggunakan `::text`. Detail audit `LONGTEXT`
  MariaDB didecode sebagai bytes UTF-8, sedangkan PostgreSQL menggunakan teks.
  Ini menghindari hasil MySQL `BLOB` yang tidak kompatibel dengan Rust `String`.
- Validasi kode terbaru: 11 tes server Rust, `cargo check` server, `cargo fmt
  --check`, dan `git diff --check` lulus. Probe SQLx terhadap MariaDB lokal
  mengonfirmasi pembacaan `VARCHAR(255)` untuk hash dan `LONGTEXT` sebagai bytes.
  Build frontend sebelumnya lulus; peringatan Browserslist lama tidak terkait.
- `pnpm.cmd exec eslint src` masih melaporkan satu error lama di `src/main.tsx`
  terkait assertion tipe dan empat peringatan import type. Error floating
  promise pada alur login, navigasi, dan logout yang disentuh di Tahap 1 sudah
  diperbaiki; tidak ada error lint tambahan pada alur tersebut.
- Pengguna berhasil memperbaiki dan memverifikasi tabel `mysql.global_priv`
  serta `mysql.db`; setup membuat konfigurasi lokal, bootstrap Super Admin,
  dan menjalankan API/Tauri. Percobaan login mengungkap inkompatibilitas SQLx
  Any untuk `TINYINT` lalu `TEXT` MariaDB. Keduanya sudah diperbaiki; 11 unit
  test, `cargo check`, format, dan `git diff --check` lulus. Pengguna kini
  mengonfirmasi login berhasil sebagai Super Admin, Owner, dan Kasir pada
  MariaDB lokal. Ini membuktikan alur autentikasi awal, bukan seluruh alur
  pengelolaan company, batas akses lintas-company, atau fitur POS.
- Parser PowerShell dan simulasi penangkapan stderr proses native lulus setelah
  penambahan diagnostik; migrasi serta alur API/UI end-to-end masih belum
  terverifikasi.

### Pembaruan UI Modern, Sederhana & Responsif

- **Audit tampilan UI:** Seluruh antarmuka saat ini terdiri dari 7 halaman aktif
  (`Login`, `Beranda`, `Pengaturan`, `Fitur Company`, `Akun Company`,
  `Aktivitas Company`, dan `Kelola Company` Super Admin) serta 2 status sesi di
  `src/App.tsx` (memeriksa sesi & error sesi).
- **Penyederhanaan alur navigasi:** Menu samping (`src/layouts/AppLayout.tsx`)
  diringkas menjadi 2–3 menu utama (`Beranda`, `Kelola Company` khusus Super
  Admin, dan `Pengaturan`). Seluruh sub-halaman pengaturan (`Profil & Keamanan`,
  `Fitur Usaha`, `Akun Pengguna`, `Aktivitas`) disatukan dalam satu halaman
  `Pengaturan` berbasis tab agar pengguna tidak berpindah-pindah halaman secara
  membingungkan, sambil tetap mempertahankan proteksi rute langsung di
  `src/routes/index.tsx`.
- **Perbaikan tema terang/gelap:** Menambahkan `@custom-variant dark` di
  `src/App.css`, menghapus `class="dark"` statis di `index.html`, dan
  menyelaraskan inisialisasi kelas `.dark` di `src/store/themeStore.ts` agar
  mode terang dan gelap konsisten di seluruh halaman.
- **Tata letak sederhana & responsif:** Tampilan dibuat bersih dan lega dengan
  grid responsif untuk layar kecil hingga penuh (`lg:`/`xl:`), tombol konsisten
  di `src/common/components/button/Button.tsx`, toggle switch pada `Fitur Usaha`,
  badge status/peran berwarna pada `Akun Company` dan `Kelola Company`, serta
  detail log aktivitas yang mudah dibaca tanpa mengubah alur backend/Tauri
  `invoke`.

**Batas kerja saat ini:** tetap di Tahap 1. Login tiga role sudah dikonfirmasi,
tetapi uji batas akses antar-company dan alur administrasi masih perlu
dilaporkan sebelum Tahap 1 dinyatakan lulus penuh. Sebelum production,
migrasikan dan uji jalur PostgreSQL/RLS secara terpisah.

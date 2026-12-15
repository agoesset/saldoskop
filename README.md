# Saldoskop

Saldoskop adalah aplikasi catatan keuangan pribadi untuk mencatat pemasukan dan pengeluaran, memantau saldo tiap dompet, dan meninjau pola belanja mingguan. Kamu bisa langsung mencatat sebagai tamu atau masuk dengan Google untuk membuka data akun dari perangkat lain.

**Coba aplikasinya di [saldoskop.aguss.id](https://saldoskop.aguss.id/).**

## Screenshot

Keempat layar memakai catatan fiktif yang sama. Klik gambar untuk membuka ukuran penuh.

| Beranda | Riwayat transaksi |
| --- | --- |
| <a href="src/assets/images/screenshots/beranda.webp"><img src="src/assets/images/screenshots/beranda.webp" alt="Beranda dengan ringkasan arus kas 30 hari dan transaksi terakhir" width="260"></a> | <a href="src/assets/images/screenshots/transaksi.webp"><img src="src/assets/images/screenshots/transaksi.webp" alt="Riwayat transaksi dengan pencarian, filter, dan daftar belanja" width="260"></a> |
| **Laporan** | **Dompet** |
| <a href="src/assets/images/screenshots/laporan.webp"><img src="src/assets/images/screenshots/laporan.webp" alt="Grafik pengeluaran mingguan dengan total dan rincian per kategori" width="260"></a> | <a href="src/assets/images/screenshots/dompet.webp"><img src="src/assets/images/screenshots/dompet.webp" alt="Saldo terpisah untuk rekening bank, e-wallet, dan uang tunai" width="260"></a> |

Screenshot ini juga bisa digeser di [galeri landing page](https://saldoskop.aguss.id/#intip-aplikasi).

## Fitur

- **Transaksi.** Tambah, edit, atau hapus pemasukan dan pengeluaran. Formulir mendukung kalkulator nominal, kalender, kategori, pilihan dompet, dan catatan.
- **Dompet.** Pisahkan saldo rekening, uang tunai, dan e-wallet. Saldo dompet yang dihitung otomatis mengikuti transaksi yang terhubung dengan dompet tersebut.
- **Riwayat dan kategori.** Tambah kategori pemasukan atau pengeluaran, ubah nama dan ikon, atau hapus kategori dari pilihan transaksi baru. Cari dan saring transaksi berdasarkan bulan, jenis, kategori, atau minggu.
- **Laporan.** Lihat grafik pemasukan atau pengeluaran per minggu dan rincian per kategori. Pilih batang atau kategori untuk menelusuri transaksi yang membentuk total.
- **Ekspor Excel.** Unduh satu file `.xlsx` berisi lembar **Transaksi** dan **Dompet** dari Riwayat atau Laporan.
- **Foto profil.** Pakai foto Google atau unggah foto sendiri dari Profil. Foto tamu disimpan di browser, sedangkan foto akun disimpan di Supabase Storage privat.

Halaman kursus dan paket Pro tersedia sebagai demo tampilan.

## Jalankan secara lokal

Siapkan Git dan Node.js **22.12 atau lebih baru** dengan npm.

```sh
git clone https://github.com/agoesset/saldoskop.git
cd saldoskop
npm ci
npm run dev
```

Buka [http://127.0.0.1:4173](http://127.0.0.1:4173) dan pilih **Mulai mencatat**. Mode tamu siap dipakai dengan penyimpanan lokal di browser. Catatan tamu terkait dengan browser dan alamat yang dipakai saat mencatat.

Untuk mencoba alur pertama, isi nominal dan kategori, pilih dompet jika ingin saldonya ikut diperbarui, lalu simpan. Buka **Laporan** untuk melihat hasilnya atau **Ekspor Excel** untuk mengunduh data.

## Supabase dan login Google

Konfigurasi ini diperlukan untuk memakai akun Google dan menyimpan data akun. Supabase menyimpan transaksi, dompet, dan kategori di PostgreSQL. Kebijakan Row Level Security membatasi akses ke catatan dan foto unggahan milik akun yang masuk, dan view `wallet_balances` menghitung saldo dari saldo awal dan transaksi terkait.

### Siapkan database

Untuk proyek Supabase hosted, pasang [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), buat proyek, lalu jalankan migrasi yang ada di [`supabase/migrations/`](supabase/migrations/).

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

Untuk mencoba database lokal dengan Docker, jalankan `supabase start`. Pengaturannya ada di [`supabase/config.toml`](supabase/config.toml). [Panduan migrasi Supabase](https://supabase.com/docs/guides/deployment/managing-environments).

### Isi variabel aplikasi

```sh
cp .env.example .env.local
```

Isi `.env.local` dengan URL proyek dan **publishable key** dari Supabase.

| Variabel | Isi |
| --- | --- |
| `SUPABASE_URL` | URL proyek Supabase, misalnya `https://YOUR_PROJECT_REF.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key yang berawalan `sb_publishable_` |

Vite membaca kedua nilai ini saat memulai server atau saat build. Mulai ulang server dev setelah mengubahnya. Simpan Google Client Secret di dashboard Supabase.

### Hubungkan Google OAuth

1. Buat OAuth client bertipe **Web application** di Google Auth Platform.
2. Masukkan origin aplikasi di **Authorized JavaScript origins**. Di **Authorized redirect URIs**, masukkan callback OAuth yang ditampilkan oleh provider Google di Supabase.
3. Aktifkan Google di **Supabase → Authentication → Sign In / Providers**, lalu isi Client ID dan Client Secret.
4. Di **Supabase → Authentication → URL Configuration**, atur **Site URL** ke domain aplikasi dan masukkan URL kembali ke halaman masuk ke **Redirect URLs**.

| Lingkungan | URL kembali ke Saldoskop |
| --- | --- |
| Vite lokal | `http://127.0.0.1:4173/sign-in` |
| Wrangler lokal | `http://127.0.0.1:8787/sign-in` |
| Produksi | `https://saldoskop.aguss.id/sign-in` |

Gunakan domain sendiri untuk fork. Login Google pada demo publik tersedia untuk akun penguji yang terdaftar. [Panduan Google OAuth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Panduan pengaturan redirect Supabase](https://supabase.com/docs/guides/auth/redirect-urls).

## Build dan deploy

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Jalankan Vite di port `4173`. |
| `npm run typecheck` | Periksa tipe TypeScript. |
| `npm run build` | Periksa tipe dan hasilkan aset produksi di `dist/`. |
| `npm run preview:workers` | Build lalu jalankan preview Cloudflare di port `8787`. Aliasnya `npm run preview`. |
| `npm run deploy:workers -- --dry-run` | Periksa build dan paket deploy. |
| `npm run deploy:workers` | Build dan publikasikan aset ke Cloudflare Workers. |

Untuk deploy dari fork, sesuaikan nama Worker dan `routes` di [`wrangler.jsonc`](wrangler.jsonc) dengan akun Cloudflare dan domain yang kamu gunakan. Kamu bisa memakai URL Workers bawaan dengan menghapus route domain kustom dan mempertahankan `workers_dev: true`. Sediakan variabel Supabase di lingkungan build jika login Google dipakai. [Panduan Custom Domains Cloudflare](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

```sh
npx wrangler login
npm run deploy:workers -- --dry-run
npm run deploy:workers
```

## Struktur proyek

Tampilan aplikasi ditulis sebagai HTML multi-halaman dan Tailwind CSS. JavaScript menangani interaksi seperti kalender, kalkulator, dan dropdown. TypeScript digunakan pada konfigurasi Vite, autentikasi, dan akses data. Browser menerima HTML, CSS, dan JavaScript hasil build.

| Lokasi | Isi |
| --- | --- |
| [`src/`](src/) | Landing page, halaman masuk, beranda, transaksi, dompet, dan profil. |
| [`src/js/`](src/js/) | Logika UI, autentikasi, penyimpanan, dan ekspor Excel. |
| [`src/assets/images/`](src/assets/images/) | Ikon, logo, maskot, dan screenshot. |
| [`src/prototypes/`](src/prototypes/) | Prototipe UI untuk alur transaksi. |
| [`supabase/migrations/`](supabase/migrations/) | Skema database, kebijakan akses, dan view saldo. |
| [`vite.config.ts`](vite.config.ts) | Build multi-halaman dan pengalihan URL lama. |
| [`wrangler.jsonc`](wrangler.jsonc) | Konfigurasi Workers Static Assets dan domain produksi. |

URL publik memakai rute seperti `/home`, `/transactions/new`, `/wallets`, dan `/reports`. Sebagai contoh, `/transactions/new` disajikan dari [`src/transactions/new.html`](src/transactions/new.html).

## Kontribusi

Fork repo dan buat branch dari `main`. Setelah mengubah kode, jalankan `npm run build` dan coba alur yang terdampak secara lokal. Sertakan ringkasan perubahan serta langkah pengujian di pull request.

## Kredit

Saldoskop berangkat dari template Uang Money Tracker oleh BuildWithAngga. [Halaman template](https://buildwithangga.com/kelas/source-code-html-tailwind-css-figma-web-uang-money-tracker).

# Saldoskop

Aplikasi pencatatan transaksi berbasis HTML multi-halaman, TypeScript, Vite, dan Tailwind CSS. Proyek ini berangkat dari [template Uang Money Tracker oleh BuildWithAngga](https://buildwithangga.com/kelas/source-code-html-tailwind-css-figma-web-uang-money-tracker). Halaman aplikasi ada di `src/` dan desain awal tersedia di [design/Uang Money Tracker.fig](design/Uang%20Money%20Tracker.fig).

## Jalankan di komputer lokal

Siapkan Node.js 22.12+ dan jalankan dari folder proyek.

```sh
npm ci
npm run dev
```

Vite melayani perubahan UI di [http://127.0.0.1:4173](http://127.0.0.1:4173). Prototipe alur transaksi tersedia di [halaman prototipe](http://127.0.0.1:4173/prototypes/alur-transaksi/?view=report). Jalankan `npm run typecheck` untuk memeriksa TypeScript atau `npm run build` untuk menghasilkan aset produksi di `dist/`.

## Cloudflare Workers

Jalankan `npm run preview:workers` untuk membuat build dan membukanya melalui Wrangler di [http://127.0.0.1:8787](http://127.0.0.1:8787). `wrangler.jsonc` menyajikan `dist/` sebagai Workers Static Assets. Cloudflare menyajikan halaman tanpa akhiran `.html` dan mengarahkan tautan lama ke URL baru.

Gunakan `npm run deploy:workers -- --dry-run` untuk memeriksa paket deploy. Untuk memublikasikan build, pilih akun Cloudflare yang sesuai di Wrangler, lalu jalankan `npm run deploy:workers`. Jika login Google dipakai, setel kedua variabel Supabase di lingkungan build.

Aplikasi produksi tersedia di [saldoskop.aguss.id](https://saldoskop.aguss.id/). Untuk deploy dari fork, sesuaikan nama Worker dan domain pada `wrangler.jsonc` dengan akun Cloudflare yang dipakai.

## Supabase

Migrasi di `supabase/migrations/` menyiapkan tabel dompet, transaksi, dan view saldo. RLS membatasi akses ke data milik akun yang masuk. View saldo menjumlahkan pemasukan dan pengeluaran sejak tanggal saldo awal. Untuk menguji migrasi lewat Supabase lokal, pasang [Supabase CLI dan Docker](https://supabase.com/docs/guides/local-development/cli/getting-started), lalu jalankan `supabase start` dari folder proyek.

Transaksi dan dompet pengguna yang masuk disimpan di Supabase. Perhitungan saldo akun berasal dari view `wallet_balances`. Mode tamu memakai penyimpanan browser. Dompet tamu yang baru dibuat dihitung dari saldo awal dan transaksi, sementara dompet lama dengan saldo manual masih bisa diedit dari Daftar Dompet.

### Login Google

1. Salin `.env.example` ke `.env`, lalu isi `SUPABASE_URL` dan `SUPABASE_PUBLISHABLE_KEY` dari proyek Supabase yang digunakan. Mode tamu juga bisa berjalan tanpa kedua variabel tersebut.
2. Buat OAuth client bertipe Web di Google Auth Platform. Masukkan domain aplikasi sebagai JavaScript origin dan callback yang ditampilkan Supabase sebagai **Authorized redirect URI**.
3. Aktifkan provider Google di Supabase Auth. Simpan Google Client ID serta Client Secret di dashboard Supabase.
4. Tambahkan callback Saldoskop ke **Redirect URLs** di Supabase Auth. Gunakan `http://127.0.0.1:4173/sign-in` untuk Vite, `http://127.0.0.1:8787/sign-in` untuk Wrangler, dan `https://saldoskop.aguss.id/sign-in` untuk produksi. Gunakan domain sendiri untuk deploy dari fork.

Panduan resmi tersedia di [Google OAuth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) dan [pengaturan redirect](https://supabase.com/docs/guides/auth/redirect-urls).

Client Google untuk rilis ini berada dalam mode **Testing**. Akun yang masuk harus terdaftar di daftar pengguna uji Google Auth Platform.

## Gunakan aplikasi

1. Masuk dengan Google atau lanjut sebagai tamu, lalu gunakan tombol tambah di navigasi bawah.
2. Catat nominal, kategori, dompet, dan tanggal. Transaksi muncul di Beranda dan Riwayat.
3. Buka **Ekspor Excel** di Riwayat atau Laporan untuk mengunduh transaksi dan dompet dalam satu file `.xlsx` dengan dua sheet.

Saldo dompet yang dihitung dari transaksi otomatis mengikuti perubahan pemasukan dan pengeluaran. Kursus dan paket Pro masih berupa demo template.

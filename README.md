# MuseumPhotoQu

Web portofolio fotografi bergaya museum 3D interaktif yang dibangun dengan Next.js dan Three.js. Pengunjung menjelajahi ruangan pameran bertema dengan scroll kamera sinematik, membaca cerita di balik setiap karya, membuka peta denah museum, dan mengirim pesan kerja sama dari Meja Kurator. Fotografer dapat mengelola ruangan, mengunggah foto, serta menulis cerita pameran langsung lewat Panel Kurator.

## Fitur Utama

- **Tur Museum 3D Berbasis Scroll:** Kamera meluncur melewati foyer, koridor penghubung, gerbang ruangan, dan 5 preset arsitektur berbeda (`warm-atrium`, `noir-industrial`, `classic-salon`, `brutalist-concrete`, `chronicle-rotunda`).
- **Inspeksi Karya & Plakat Cerita:** Klik foto untuk melihat resolusi penuh, cerita di balik jepretan, catatan balik layar opsional, dan info kamera.
- **Peta Denah Museum:** Denah SVG dinamis untuk melihat posisi saat ini dan berpindah langsung ke ruangan mana saja.
- **Mode Baca 2D & Aksesibilitas:** Fallback otomatis untuk perangkat tanpa WebGL atau pengguna dengan `prefers-reduced-motion`, kontrol jeda gerak ambien, serta navigasi keyboard penuh.
- **Panel Kurator (`/curator`):** Dilindungi PIN untuk menata ruangan, memilih preset arsitektur dan warna, mengunggah foto hingga 10 MB, menulis cerita karya, mengubah profil museum, dan membaca pesan client.
- **Penyimpanan Dual Mode (Lokal & Cloud Supabase):** Secara otomatis memakai penyimpanan lokal saat variabel Supabase kosong, dan otomatis beralih ke Postgres + Supabase Storage (dengan tautan unggah langsung agar foto hingga 10 MB melewati batas payload serverless) saat `NEXT_PUBLIC_SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` aktif.

## Menjalankan Secara Lokal

1. Salin `.env.example` menjadi `.env.local` (opsional untuk mode lokal, default PIN adalah `123456`):
   ```powershell
   Copy-Item .env.example .env.local
   ```
2. Pasang dependensi:
   ```powershell
   npm.cmd install
   ```
3. Jalankan server pengembangan:
   ```powershell
   npm.cmd run dev
   ```
4. Buka `http://localhost:3000` untuk museum pengunjung, atau `http://localhost:3000/curator` untuk Panel Kurator.

## Konfigurasi Cloud (Supabase + Vercel)

Untuk menjalankan secara online dengan penyimpanan permanen di Vercel:

1. Siapkan proyek Supabase dengan tabel `museum_settings`, `rooms`, `artworks`, `client_inquiries`, serta bucket publik `museum-media` (batas 10 MB, tipe JPEG/PNG/WebP/AVIF).
2. Atur Environment Variables berikut di Vercel (atau di `.env.local` jika ingin menguji koneksi cloud dari lokal):
   - `NEXT_PUBLIC_SUPABASE_URL`: URL API proyek Supabase.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Publishable key proyek Supabase.
   - `SUPABASE_SERVICE_ROLE_KEY`: Secret key / service_role key Supabase (hanya dibaca di sisi server).
   - `CURATOR_PIN`: PIN awal Panel Kurator (dapat diganti kapan saja di tab Profil & Pesan).
   - `CURATOR_SESSION_SECRET`: String acak minimal 32 karakter untuk menandatangani sesi login kurator.
3. Deploy lewat Vercel (terhubung otomatis ke branch `main` di GitHub). Saat kunjungan pertama, data pameran awal akan terisi otomatis bila database masih kosong.

## Perintah Pengujian & Build

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
```

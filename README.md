# MuseumPhotoQu

Web portofolio fotografi bergaya museum 3D interaktif yang dibangun dengan Next.js dan Three.js. Pengunjung menjelajahi ruangan pameran bertema dengan scroll kamera sinematik, membaca cerita di balik setiap karya, membuka peta denah museum, dan mengirim pesan kerja sama dari Meja Kurator. Fotografer dapat mengelola ruangan, mengunggah foto, serta menulis cerita pameran langsung lewat Panel Kurator.

## Fitur Utama

- **Tur Museum 3D Berbasis Scroll:** Kamera meluncur melewati foyer, gerbang ruangan, dan 5 preset arsitektur berbeda (`warm-atrium`, `noir-industrial`, `classic-salon`, `brutalist-concrete`, `chronicle-rotunda`).
- **Inspeksi Karya & Plakat Cerita:** Klik foto untuk melihat resolusi penuh, cerita di balik jepretan, catatan balik layar opsional, dan info kamera.
- **Peta Denah Museum:** Denah SVG dinamis untuk melihat posisi saat ini dan berpindah langsung ke ruangan mana saja.
- **Mode Baca 2D & Aksesibilitas:** Fallback otomatis untuk perangkat tanpa WebGL atau pengguna dengan `prefers-reduced-motion`, kontrol jeda gerak ambien, serta navigasi keyboard penuh.
- **Panel Kurator (`/curator`):** Dilindungi PIN lokal untuk menata ruangan, memilih preset arsitektur dan warna, mengunggah foto lokal, menulis cerita karya, mengubah profil museum, dan membaca pesan client.
- **Penyimpanan Lokal Siap Migrasi Cloud:** Semua operasi data dan media berada di balik antarmuka `MuseumRepository` dan `MediaStorage` sehingga siap diganti ke Supabase saat di-online-kan nanti.

## Menjalankan Secara Lokal

1. Salin `.env.example` menjadi `.env.local` (opsional, default PIN lokal adalah `123456`):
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

## Perintah Pengujian & Build

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
```

## Rencana Migrasi ke Online (Cloud)

Saat ingin mempublikasikan ke Vercel atau hosting serverless lain, buat implementasi cloud untuk antarmuka di `src/lib/storage/interfaces.ts` (`MuseumRepository` ke database Postgres/Supabase dan `MediaStorage` ke Supabase Storage atau S3), lalu arahkan factory di `src/lib/storage/index.ts` ke implementasi tersebut tanpa mengubah komponen UI maupun adegan 3D.

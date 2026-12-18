# MuseumPhotoQu Design Document

## 1. Intent and Why

**MuseumPhotoQu** adalah web portofolio fotografi sekaligus ruang simpan terkurasi bagi fotografer untuk memamerkan karya kepada calon client. Alih-alih menampilkan galeri grid vertikal statis yang hanya di-scroll lurus ke bawah, web ini menghadirkan pengalaman menjelajahi museum fisik dengan ruangan bertema berbeda.

Tujuan emosional utamanya adalah membangkitkan **rasa takjub seperti anak-anak saat mengunjungi museum**: rasa ingin tahu terhadap **sejarah dan cerita di balik setiap karya**, serta kekaguman pada **tata letak dan atmosfer setiap ruangan**. Bagi fotografer sendiri, web ini menyediakan **Panel Kurator** agar ia dapat mengunggah foto, menulis cerita pameran, serta menambah atau menata ruangan baru langsung dari browser, tanpa kehilangan kesan artistik dan terkurasi di tiap ruangannya.

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Menghadirkan tur museum 3D berbasis scroll yang sinematik di Next.js dan Three.js, di mana scroll menggerakkan kamera menembus foyer, gerbang ruangan, dan lorong pameran secara halus.
- Menyediakan 5 ruangan pameran awal dengan vibe, arsitektur, pencahayaan, dan pola tata letak gantung foto yang berbeda-beda, diisi 15 foto sampel pameran lokal (3 per ruangan) bertanda jujur `Contoh Pameran` yang siap langsung diganti atau ditambah lewat Panel Kurator.
- Memungkinkan pengunjung mengklik foto mana saja untuk masuk mode inspeksi beresolusi penuh beserta plakat cerita lengkap, catatan balik layar opsional, dan info teknis kamera opsional.
- Menyediakan peta denah museum interaktif untuk melihat posisi saat ini dan berpindah langsung ke ruangan mana saja dalam satu tampilan layar.
- Menyediakan Ruang Tamu / Meja Kurator di akhir tur bagi calon client untuk mengenal fotografer dan mengirim pesan minat kerja sama atau booking.
- Menyediakan Panel Kurator (`/curator`) yang dilindungi PIN lokal untuk mengelola profil museum, ruangan (termasuk preset arsitektur dan nuansa warna), unggah foto lokal, skala dan bingkai pajangan, cerita karya, serta kotak masuk pesan client.
- Membangun penyimpanan lokal (file data atomik + folder unggahan lokal) di balik antarmuka abstraksi (`MuseumRepository` dan `MediaStorage`) agar siap dipindahkan ke penyimpanan cloud (seperti Supabase) saat web di-online-kan nanti.

### Non-Goals
- Tidak membangun autentikasi multi-user, pembayaran/checkout e-commerce, atau sistem proofing album berbayar.
- Tidak membangun mode jalan bebas 360 derajat ala game FPS (WASD + tabrakan dinding), karena berisiko membingungkan calon client awam di trackpad maupun layar ponsel.
- Tidak langsung mengonfigurasi layanan cloud pihak ketiga (Supabase/S3/Vercel Blob) pada fase ini; fokus fase ini adalah jalan 100% mandiri di lingkungan lokal dengan jalur migrasi cloud yang rapi.
- Tidak menaruh statistik palsu, testimoni fiktif, logo client buatan, atau bagian FAQ generik.

### Anti-Goals (Yang Membuat Proyek Gagal Meski Jalan Secara Teknis)
- **Terasa seperti web scroll vertikal biasa** dengan efek 3D tempelan atau setiap ruangan terlihat identik dan cuma berbeda warna latar.
- **Panel Kurator mengubah ruangan menjadi grid kaku seragam** yang merusak nuansa kurasi tangan.
- **Layar membeku, patah-patah, atau tak bisa dipakai di ponsel/keyboard** karena 3D tidak dioptimalkan atau tidak punya fallback yang nyaman.
- **Tampilan generik ala template AI** (gradien biru-ungu, kaca buram di semua kotak, badge kapsul kosong, kartu statistik fiktif di Panel Kurator, atau teks penuh jargon).

## 3. Constraints and Confirmed Decisions

- **Stack wajib:** Next.js (App Router, TypeScript) dan Three.js (melalui React Three Fiber dan `@react-three/drei` untuk komposisi adegan 3D yang bersih dan modular).
- **Lingkungan mesin lokal:** Windows, Node.js v24.16.0, `npm.cmd` v11.13.0 (PowerShell memblokir `npm.ps1`, sehingga perintah CLI memakai `npm.cmd`).
- **Penyimpanan fase 1:** Lokal di server Next.js (`storage/museum-data.json` dengan penulisan atomik + `storage/uploads/` yang disajikan lewat route API aman `/api/media/[filename]`), berada di balik interface agar mudah diganti ke Supabase/cloud nanti.
- **Aset sampel terpisah dari unggahan runtime (Keputusan 1A):** 15 gambar sampel pameran disimpan terpisah di `public/samples/` (di-track di Git sebagai aset seed awal, rasio bervariasi mengikuti preset ruangan) dengan bendera `isSample: true`. Saat kurator mengganti karya sampel dengan foto sendiri, file baru masuk ke `storage/uploads/`, bendera berubah ke `isSample: false`, dan file seed di `public/samples/` tidak pernah terhapus oleh proses hapus/ganti runtime.
- **Kapasitas pameran terkurasi (Keputusan 2A):** Maksimal **12 karya per ruangan** dan **10 ruangan total** (divalidasi di API dan ditampilkan jelas di Panel Kurator). Batas ini menjaga proporsi ruang khusus (`chronicle-rotunda` dan `brutalist-concrete`), presisi scroll, performa memori WebGL, dan keterbacaan denah museum dalam satu layar.
- **Identitas & wordmark awal (Keputusan 3A):** Memakai wordmark tipografi **`MuseumPhotoQu`** (font `Fraunces` dengan garis bingkai kuningan tipis, tanpa upload file logo gambar), placeholder jujur `[Nama Fotografer]`, dan tautan kontak eksternal yang hanya tampil di halaman pengunjung apabila sudah diisi di Panel Kurator (sehingga tidak pernah ada tautan mati atau kontak palsu).
- **Disiplin Git:** Selalu commit dan push ke GitHub (`origin main` di `https://github.com/Mahdimaju/MuseumPhotoQu.git`) setiap beberapa file / setiap unit kerja kecil yang selesai dan terverifikasi.
- **Kualitas desain (Antislop DURING):**
  - Tanpa karakter em dash (`—`) di seluruh copy UI dan dokumen pengguna.
  - Seluruh pasangan teks/latar memenuhi kontras WCAG AA (minimal 4.5:1 teks normal, 3:1 teks besar dan batas komponen).
  - Target sentuh minimal 44x44 px di mobile, tanpa horizontal overflow, penuh navigasi keyboard (`Tab`, `Enter`, `Space`, `Escape`, tombol panah), menghormati `prefers-reduced-motion`, dan menyediakan Mode Baca 2D sekaligus fallback non-WebGL.

## 4. Approaches Considered and Chosen

Tiga pendekatan arsitektur dipertimbangkan:

1. **Tur Kamera 3D Sinematik Berbasis Scroll (Dipilih):** Satu dunia museum 3D utuh di Three.js yang dirangkai dalam jalur kamera mulus (spline) dari foyer melewati ruangan-ruangan bertema hingga meja kurator. Scroll menggerakkan kamera melewati gerbang ruangan dan berhenti lembut di depan karya, didukung mouse parallax, klik bingkai untuk inspeksi full-resolution dan plakat cerita, serta peta denah interaktif untuk lompat cepat antar ruangan.
   - *Trade-off:* Memberi rasa takjub paling kuat dan membuat scrolling menjadi pengalaman utama tanpa membingungkan client. Membutuhkan manajemen performa 3D yang disiplin (loading tekstur bertahap per ruangan, disposal tekstur saat jauh, pencahayaan efisien, kualitas adaptif di ponsel).
2. **Atrium 3D + Halaman Ruangan 2.5D Terpisah:** Lobi 3D berisi pintu-pintu tematik, sementara tiap ruangan dibuka di halaman terpisah dengan scroll horizontal 2.5D.
   - *Trade-off:* Lebih ringan dan sangat tajam di perangkat rendah, tetapi memutus alur perjalanan menyusuri gedung museum secara kontinu lewat scroll.
3. **Museum 3D Jelajah Bebas + Mode Tur Scroll (Dual Mode):** Menambahkan navigasi jalan bebas 360 derajat (klik lantai/drag kamera) di atas mode tur.
   - *Trade-off:* Bebas seperti game, namun melipatgandakan kompleksitas tabrakan dinding dan risiko client tersesat, sehingga menyita waktu dari kualitas ruang, cerita, dan Panel Kurator.

**Alasan pilihan:** Pengguna memilih **Pendekatan 1** karena paling selaras dengan inti pengalaman yang diinginkan: client langsung merasakan alur ruang museum yang hidup hanya dengan scroll, setiap ruangan memiliki arsitektur dan suasana khasnya sendiri, sambil tetap nyaman dikendalikan lewat peta denah dan mode klik inspeksi.

## 5. Visual Direction and Design System

### Design Read
- **Museum Pengunjung (`/`):** Reading this as: Interactive 3D photography museum portfolio for prospective photography clients, in a warm archival conservatory style, dial **ENERGY 3 / RHYTHM 3 / MOTION 3**.
- **Panel Kurator (`/curator`):** Reading this as: Curatorial archive workspace for the photographer, in a calm editorial studio style, dial **ENERGY 1 / RHYTHM 2 / MOTION 1**.

### Color Palette (Verified WCAG AA)
UI chrome dijaga tetap tenang dan konsisten dengan 3 warna inti netral-hangat + 1 aksen kuningan museum, sehingga atmosfer warna tiap ruangan 3D dan foto-foto karya tetap menjadi pusat perhatian:

| Token | Hex | Peran | Rasio Kontras Terverifikasi |
|---|---|---|---|
| `--surface-obsidian` | `#141311` | Latar HUD museum, scrim gelap, panel inspeksi | Basis gelap |
| `--surface-obsidian-elevated` | `#1E1C19` | Kartu overlay denah, panel kontrol gelap | Basis gelap sekunder |
| `--ink-ivory` | `#F5F1E8` | Teks utama di latar gelap, permukaan kertas plakat/studio terang | 16.47:1 di `#141311`, 15.08:1 di `#1E1C19` |
| `--ink-limestone` | `#C9C2B5` | Teks sekunder di latar gelap (tahun, lokasi, metadata) | 10.49:1 di `#141311` |
| `--surface-parchment` | `#F5F1E8` | Latar utama Panel Kurator dan plakat cerita bergaya kertas arsip | Basis terang |
| `--surface-parchment-alt` | `#EAE3D5` | Sidebar/kartu sekunder Panel Kurator | Basis terang sekunder |
| `--ink-charcoal` | `#181614` | Teks utama di latar terang | 16.01:1 di `#F5F1E8`, 14.13:1 di `#EAE3D5` |
| `--ink-umber` | `#524B42` | Teks sekunder di latar terang | 7.62:1 di `#F5F1E8` |
| `--accent-brass` | `#D4A853` | Aksen tunggal di permukaan gelap (sorotan aktif, CTA utama, penanda posisi denah) | 8.42:1 di `#141311`, 7.71:1 di `#1E1C19` |
| `--accent-brass-dark` | `#7B5410` | Aksen tunggal di permukaan terang Panel Kurator | 5.98:1 di `#F5F1E8` |
| `--border-dark` | `#7B7468` | Garis batas kontrol dan fokus halus di latar gelap | 4.01:1 di `#141311` (>= 3:1 non-text) |
| `--border-light` | `#8C8375` | Garis batas input dan kartu di latar terang | 3.32:1 di `#F5F1E8` (>= 3:1 non-text) |

### Typography
- **Display & Judul Pameran:** `Fraunces` (via `next/font/google`). Dipilih karena lengkungan serif optiknya memberi kesan hangat, arsip bersejarah, dan mengundang rasa ingin tahu tanpa terasa kaku atau dingin.
- **Body, Plakat Cerita, & UI Kurator:** `Plus Jakarta Sans` (via `next/font/google`) dengan `tabular-nums` untuk angka tahun, nomor katalog, dan spesifikasi kamera. Dipilih karena keterbacaan teks bahasa Indonesia yang bersih, modern, dan hangat, bukan font standar AI.
- **Skala fluid:** Menggunakan `clamp()` agar judul dan teks plakat menyesuaikan dari ponsel hingga layar lebar dan tetap terbaca baik saat zoom 200%.

### R-31 Design Rationale (Satu Alasan per Keputusan Utama)
- **Palet obsidian + gading arsip + aksen kuningan tunggal:** Meniru pencahayaan museum sungguhan agar foto berwarna maupun hitam-putih tampil menonjol tanpa bertabrakan dengan warna UI.
- **HUD gelap padat ber-scrim halus, bukan glassmorphism menyeluruh:** Menjaga kontras teks di atas adegan 3D yang berubah warna antar ruangan serta menjaga dosis blur tetap maksimal 1 elemen (hanya pada overlay denah jika diperlukan, sisanya solid/scrim).
- **Identity motif garis bingkai arsip & nomor katalog pameran (`R.01`, `K.03`):** Mengikat seluruh tampilan pengunjung, plakat cerita, peta denah, dan Panel Kurator ke satu bahasa museum yang khas.
- **Ikon SVG arsitektur kustom tipis-konsisten (denah, gerbang, bingkai, panah navigasi, tutup):** Menghindari tampilan generik satu paket ikon standar sambil tetap jelas maknanya dan dipasangkan dengan label teks.
- **Radius terukur (2px untuk bingkai & plakat arsip, 6px untuk kontrol Panel Kurator, 999px hanya untuk penanda posisi denah):** Membedakan elemen arsip fisik dari kontrol antarmuka.
- **Gerakan berkoreografi scroll + kontrol jeda partikel + fallback `prefers-reduced-motion`:** Gerakan hadir untuk menciptakan perjalanan melintasi ruang 3D, bukan animasi dekoratif berulang di setiap kotak.
- **Panel Kurator berlatar kertas arsip terang (`#F5F1E8`) dan tata letak kerja berfokus kurasi:** Membuat proses menulis cerita panjang dan mengatur ruangan terasa tenang seperti meja kurator, bukan dashboard SaaS generik dengan kartu statistik kosong.

## 6. Architecture Overview

```mermaid
flowchart TB
    subgraph ClientVisitor["Pengalaman Pengunjung (/)"]
        ScrollEngine["Scroll & Rail Choreography\n(Wheel / Touch / Keyboard / Jump)"]
        Canvas3D["Three.js Museum World\n(Foyer -> 5..10 Rooms -> Curator Desk)"]
        HUD["Museum HUD\n(Room Indicator, Mini Plaque, Floor Plan, 2D Reader Toggle)"]
        Inspector["Artwork Story Inspector\n(Full-Res Photo + Story Plaque + Behind-the-Shot + EXIF)"]
        ContactForm["Curator Desk Contact Form"]
    end

    subgraph CuratorStudio["Panel Kurator (/curator)"]
        AuthGate["PIN Auth Gate\n(HttpOnly Signed Cookie)"]
        RoomManager["Room & Architecture Preset Studio"]
        ArtworkManager["Photo Upload, Wall Placement & Story Editor"]
        SettingsInbox["Museum Profile & Client Inquiries Inbox"]
    end

    subgraph ApiLayer["Next.js Route Handlers (/api/*)"]
        MuseumApi["/api/museum (GET full exhibition)"]
        RoomsApi["/api/rooms & /api/rooms/[id] & /api/rooms/reorder"]
        ArtworksApi["/api/artworks & /api/artworks/[id] & /api/artworks/reorder"]
        UploadApi["/api/upload & /api/media/[filename]"]
        InquiryApi["/api/inquiries & /api/settings & /api/auth/*"]
    end

    subgraph StorageAbstraction["Storage Layer (Local Now, Cloud-Ready)"]
        RepoIface["MuseumRepository Interface"]
        MediaIface["MediaStorage Interface"]
        JsonRepo["LocalJsonRepository\n(storage/museum-data.json)"]
        LocalMedia["LocalFileMediaStorage\n(storage/uploads/)"]
        SeedSamples["Tracked Starter Samples\n(public/samples/)"]
    end

    ScrollEngine --> Canvas3D
    Canvas3D --> HUD
    Canvas3D --> Inspector
    ClientVisitor --> MuseumApi
    ContactForm --> InquiryApi
    CuratorStudio --> RoomsApi
    CuratorStudio --> ArtworksApi
    CuratorStudio --> UploadApi
    CuratorStudio --> InquiryApi
    ApiLayer --> RepoIface
    ApiLayer --> MediaIface
    RepoIface --> JsonRepo
    MediaIface --> LocalMedia
    Canvas3D --> SeedSamples
```

## 7. Detailed Feature Design

### 7.1. Dunia 3D Museum & 5 Preset Arsitektur Ruangan
Seluruh ruangan disusun secara prosedural sepanjang jalur spline 3D yang berbelok lembut (bukan lorong lurus monoton), dipisahkan oleh **gerbang lengkung transisi** yang menampilkan nama ruangan berikutnya. Saat kamera melintasi gerbang, warna kabut ruang, pencahayaan ambien, intensitas sorot, dan tint partikel bertransisi mulus.

Lima preset arsitektur awal yang langsung tersedia (sekaligus menjadi 5 ruangan starter, masing-masing berisi 3 karya sampel awal):

1. **Ruang Cahaya & Alam (`warm-atrium`)**
   - *Vibe & Arsitektur:* Atrium tinggi dengan kisi skylight di langit-langit, dinding batu travertine hangat (`#D9D0C1`), lantai batu pasir hangat, sorot sinar matahari miring, dan debu cahaya halus keemasan.
   - *Tata Letak Pajangan:* Kombinasi karya panorama besar sebagai pusat perhatian bergantian dengan karya vertikal intim di ceruk dinding bergeser.
2. **Ruang Jalanan & Malam (`noir-industrial`)**
   - *Vibe & Arsitektur:* Lorong industrial berstruktur rusuk beton gelap (`#1B1E24`), rel lampu sorot panggung di langit-langit, cahaya tungsten hangat kontras dengan bayangan dingin, lantai batu gelap sedikit reflektif.
   - *Tata Letak Pajangan:* Pengelompokan asimetris (diptik dan sorotan rapat) dengan kamera mendekat lebih intim seperti menyusuri gang kota malam hari.
3. **Ruang Potret & Jiwa (`classic-salon`)**
   - *Vibe & Arsitektur:* Galeri salon hangat berdinding panel wainscoting umber tua (`#2B2120`), rel gantung kuningan, ambang lengkung klasik, pencahayaan galeri hangat lembut.
   - *Tata Letak Pajangan:* Komposisi salon bertingkat halus dengan jeda fokus kamera sedikit lebih lama agar ekspresi dan cerita subjek terasa dekat.
4. **Ruang Arsitektur & Garis (`brutalist-concrete`)**
   - *Vibe & Arsitektur:* Galeri beton minimalis terang (`#C8C6C0`) dengan dinding monolit berdiri bebas di tengah ruangan sehingga jalur kamera **membelok mengitari partisi tengah**.
   - *Tata Letak Pajangan:* Kontras skala ekstrem antara cetakan besar dan ruang kosong arsitektural yang lega.
5. **Ruang Kisah & Momen (`chronicle-rotunda`)**
   - *Vibe & Arsitektur:* Ruangan melingkar/oktagonal dengan tiang/pedestal pusat bercahaya lembut dan dinding lengkung melingkar membentuk alur cerita kronologis.
   - *Tata Letak Pajangan:* Karya tersusun mengikuti busur melingkar layaknya bab-bab sejarah yang saling menyambung.

Setiap ruangan baru yang dibuat lewat Panel Kurator memilih salah satu dari 5 preset arsitektur ini, lalu dapat menimpa warna dinding (`wallColorOverride`), warna cahaya sorot (`lightColorOverride`), serta narasi pengantar ruangannya. Ruang-ruang 3D menggunakan loading tekstur berbasis jarak ruangan (ruangan aktif dan tetangganya dimuat penuh, ruangan jauh dilepas teksturnya bila perlu) agar performa tetap halus di laptop biasa maupun ponsel.

### 7.2. Interaksi Pengunjung, Plakat Cerita, & Mode Aksesibel
- **Scroll & Navigasi:**
  - Desktop: scroll mouse/trackpad meluncurkan kamera sepanjang rel dengan redaman halus; tombol panah keyboard (`ArrowDown`/`ArrowRight` ke pemberhentian berikutnya, `ArrowUp`/`ArrowLeft` ke sebelumnya); mouse memberi parallax pandang halus (otomatis nonaktif pada `prefers-reduced-motion`).
  - Mobile: usap vertikal menggerakkan tur; bilah bawah ringkas menyediakan tombol `Sebelumnya`, `Denah`, dan `Berikutnya` dengan area sentuh minimal 44x44 px dan jarak aman (safe area).
  - Kontrol **Jeda Gerak Ambien** pada HUD agar partikel/gerak latar yang berlangsung lebih dari 5 detik dapat dijeda pengguna kapan saja.
- **Dwell Focus & Plakat Mini:** Saat kamera masuk radius fokus suatu karya, lampu sorot karya menguat dan plakat ringkas muncul di sudut bawah dengan judul, tahun/lokasi, 1 kalimat pembuka cerita, dan tombol **Baca Cerita & Perbesar**.
- **Inspeksi Karya (Lightbox Arsip):** Klik bingkai di ruang 3D atau tombol plakat membuka tampilan 2 panel (tumpuk vertikal di ponsel):
  - Kiri: foto resolusi penuh dengan kontrol zoom-in/out dan navigasi karya sebelumnya/berikutnya di ruangan itu.
  - Kanan: plakat kertas arsip (`#F5F1E8`) berisi judul, nomor katalog, tahun & lokasi, teks **Cerita di Balik Jepretan**, bagian lipat **Catatan Balik Layar** (interaksi rasa ingin tahu opsional jika diisi kurator), dan spesifikasi kamera jika tersedia. Dapat ditutup dengan tombol Tutup atau tombol `Escape`.
- **Peta Denah Museum (`Denah`):** Drawer/overlay berisi denah arsitektur SVG yang digambar otomatis dari daftar ruangan aktif (maksimal 10 ruangan sehingga selalu terbaca utuh dalam satu layar), menunjukkan posisi pengunjung secara langsung, serta tombol klik tiap ruangan untuk meluncur instan ke gerbang ruangan tersebut.
- **Mode Baca 2D (Katalog Pameran) & Fallback WebGL:** Tombol alih `Mode Baca 2D` di bilah atas menyajikan seluruh ruangan, pengantar, dan koleksi foto + cerita dalam tata letak editorial 2D responsif yang cepat. Mode ini juga aktif otomatis apabila perangkat tidak mendukung WebGL atau pengguna memilih `prefers-reduced-motion: reduce` (dengan opsi tetap menyalakan 3D jika mau).
- **Akhir Tur (Meja Kurator):** Menyajikan profil fotografer (editable di Panel Kurator), tautan kontak langsung yang hanya muncul jika sudah diisi, serta formulir pesan client (`Nama`, `Email`, `Jenis Kebutuhan Foto`, `Pesan`) dengan validasi jelas, status loading, konfirmasi terkirim, dan langsung masuk ke kotak masuk Panel Kurator.

### 7.3. Panel Kurator (`/curator`)
Dirancang sebagai meja kerja kurator yang tenang (bukan dashboard SaaS generik):
- **Keamanan Lokal:** Halaman `/curator` meminta PIN Kurator (nilai awal dibaca dari `CURATOR_PIN` di `.env.local` atau default lokal `123456` yang langsung disarankan diganti di Pengaturan, tersimpan sebagai hash + cookie HttpOnly bertanda tangan HMAC).
- **Navigasi 3 Area Kerja (Collapsible + Drawer di Mobile):**
  1. **Ruangan & Suasana:** Daftar ruangan sesuai urutan tur (dengan tombol naik/turun urutan, indikator kapasitas `N / 10 ruangan`), tombol tambah ruangan baru, dan editor ruangan (Nama, Slug, Subjudul/Era, Narasi Pengantar, Preset Arsitektur 1 dari 5 dengan pratinjau visual skema ruang, penyesuaian warna dinding/cahaya, status tampil di museum).
  2. **Karya & Cerita (per Ruangan Terpilih):** Indikator kapasitas `N / 12 karya`, unggah foto drag-and-drop atau pilih file (validasi MIME JPEG/PNG/WebP/AVIF, batas 10 MB), daftar karya dengan label `Contoh Pameran` jika masih memakai gambar seed, aksi ganti foto maupun tambah karya baru, serta kontrol kurasi per karya:
     - Skala pajangan: `Centerpiece (Besar)`, `Standar`, `Intim (Kecil)`
     - Gaya bingkai: `Kuningan Klasik`, `Galeri Gelap`, `Kayu Hangat`, `Mengambang Tanpa Bingkai`
     - Sisi penempatan dinding: `Otomatis Mengikuti Preset`, `Dinding Kiri`, `Dinding Kanan`, `Pusat / Monolit`
     - Urutan karya (tombol naik/turun)
     - Konten cerita: Judul, Tahun, Lokasi, Ringkasan Plakat, Cerita Lengkap, Catatan Balik Layar (opsional), Metadata Kamera (Kamera, Lensa, Pengaturan eksposur, opsional).
     - Tombol **Lihat Ruangan di Museum 3D** (`/?room=<slug>`) untuk langsung mengecek hasil kurasi di dunia 3D.
  3. **Profil Museum & Pesan Client:** Edit nama museum, judul foyer, narasi pembuka, nama & bio fotografer, email/WhatsApp/Instagram, ubah PIN Kurator, serta daftar pesan masuk dari form client (dengan state kosong yang jujur jika belum ada pesan, tandai sudah dibaca, dan hapus pesan).

### 7.4. Model Data & Abstraksi Penyimpanan

```ts
export const MAX_ROOMS = 10;
export const MAX_ARTWORKS_PER_ROOM = 12;

export type RoomPresetId =
  | 'warm-atrium'
  | 'noir-industrial'
  | 'classic-salon'
  | 'brutalist-concrete'
  | 'chronicle-rotunda';

export type FrameStyle = 'brass-classic' | 'dark-gallery' | 'warm-oak' | 'frameless-float';
export type DisplayScale = 'centerpiece' | 'standard' | 'intimate';
export type WallPlacement = 'auto' | 'left' | 'right' | 'center';

export interface MuseumSettings {
  museumName: string;
  foyerHeadline: string;
  foyerSubtitle: string;
  photographerName: string;
  photographerBio: string;
  contactEmail: string;
  contactWhatsapp: string;
  contactInstagram: string;
  curatorPinHash: string;
}

export interface Room {
  id: string;
  slug: string;
  title: string;
  eraOrSubtitle: string;
  curatorialIntro: string;
  preset: RoomPresetId;
  wallColorOverride?: string;
  lightColorOverride?: string;
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Artwork {
  id: string;
  roomId: string;
  title: string;
  year: string;
  location: string;
  plaqueTeaser: string;
  story: string;
  behindTheShot?: string;
  cameraMeta?: {
    camera?: string;
    lens?: string;
    settings?: string;
  };
  imageUrl: string;
  aspectRatio: number;
  frameStyle: FrameStyle;
  displayScale: DisplayScale;
  wallPlacement: WallPlacement;
  order: number;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClientInquiry {
  id: string;
  name: string;
  email: string;
  projectType: string;
  message: string;
  read: boolean;
  createdAt: string;
}
```

- **Abstraksi Penyimpanan:**
  - `MuseumRepository` mengelola semua operasi baca/tulis data (`getExhibition()`, `saveSettings()`, CRUD `Room`, CRUD `Artwork`, CRUD `ClientInquiry`, termasuk penegakan batas `MAX_ROOMS` dan `MAX_ARTWORKS_PER_ROOM`). Implementasi fase 1 (`LocalJsonRepository`) menulis atomik ke `storage/museum-data.json` menggunakan antrean penulisan berurutan agar tidak korup saat ada permintaan bersamaan.
  - `MediaStorage` mengelola file foto unggahan runtime (`saveImage()`, `deleteImage()`). Implementasi fase 1 (`LocalFileMediaStorage`) menyimpan ke `storage/uploads/` dengan nama file acak aman (menolak path traversal dan memverifikasi magic bytes gambar) serta menyajikannya lewat `/api/media/[filename]`. File sampel awal di `public/samples/` hanya dibaca dan tidak pernah disentuh oleh `deleteImage()`.
  - Migrasi ke online/Supabase di fase berikutnya cukup membuat `SupabaseMuseumRepository` dan `SupabaseMediaStorage` tanpa menyentuh UI maupun adegan 3D.

## 8. Calls Made on Your Behalf (Untuk Kamu Cek Saat Membaca)

Berikut beberapa keputusan teknis/desain yang saya tetapkan agar implementasi bersih dan konsisten (koreksi saja jika ada yang mau diubah):
1. **Keamanan PIN Kurator lokal:** Default PIN awal `123456` (bisa ditimpa lewat `CURATOR_PIN` di `.env.local` dan diganti kapan saja di tab Profil Museum), memakai sesi cookie `HttpOnly` bertanda tangan HMAC.
2. **Pemisahan file sampel & file upload:** 15 foto sampel ditaruh di `public/samples/` (ikut ter-commit di Git), sedangkan foto yang kamu unggah lewat Panel Kurator disimpan di `storage/uploads/` (di-ignore Git agar repo tidak membengkak) dan dilayani lewat `/api/media/[filename]`.
3. **Mode Baca 2D + Fallback WebGL:** Selain dunia 3D utama, pengunjung mendapat tombol `Mode Baca 2D` yang otomatis aktif bila browser tidak mendukung WebGL atau preferensi perangkat mengurangi animasi (`prefers-reduced-motion`), sehingga portofoliomu tetap dapat dinikmati client di perangkat apa pun.
4. **Tipografi & Palet:** Memakai `Fraunces` + `Plus Jakarta Sans` pada palet obsidian (`#141311`), gading arsip (`#F5F1E8`), dan aksen kuningan tunggal (`#D4A853` / `#7B5410`), seluruhnya sudah terverifikasi lolos kontras WCAG AA.

## 9. What Is Left to the Builder

Detail berikut akan disusun secara presisi pada tahap rencana implementasi (`implementation_plan.md`) setelah dokumen desain ini disetujui:
- Pemecahan modul komponen React Three Fiber, koordinat geometri 3D tiap preset ruangan, dan perhitungan titik spline jalur kamera.
- Pengujian otomatis (`vitest` untuk penyimpanan/API/kalkulasi rel 3D + verifikasi browser nyata di desktop & mobile untuk seluruh kontrol interaktif).
- Daftar urutan commit GitHub per unit kecil (setiap beberapa file yang selesai dan terverifikasi).

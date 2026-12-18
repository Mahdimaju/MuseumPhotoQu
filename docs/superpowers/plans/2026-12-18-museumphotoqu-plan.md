# MuseumPhotoQu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `MuseumPhotoQu`, a Next.js + Three.js interactive 3D photography museum portfolio with scroll-choreographed room transitions, rich story plaques, an accessible 2D reader fallback, and a PIN-protected Curator Panel backed by local cloud-ready storage.

**Architecture:** A continuous Three.js / React Three Fiber museum world procedurally places up to 10 architectural rooms (using 5 distinct room presets) and up to 12 curated artworks per room along a curved Catmull-Rom spline camera rail driven by smooth scroll, keyboard, touch, and interactive floorplan jumps. All museum content, uploads, and client inquiries run through Next.js Route Handlers backed by `MuseumRepository` and `MediaStorage` interfaces (implemented locally via atomic JSON + `storage/uploads/` served through `/api/media/[filename]`) so migrating to Supabase later is a single adapter swap.

**Tech Stack:** Next.js `16.5.3` (App Router, TypeScript), React `19.3.1`, Three.js `0.187.0`, `@react-three/fiber` `9.8.2`, `@react-three/drei` `10.7.9`, Tailwind CSS v4, Zod `4.6.7`, Vitest `5.1.2`.

**Spec:** [design_doc.md](file:///C:/Users/majum/.gemini/antigravity/brain/88eb1e7b-f0a5-4acf-8f16-3d33182d5d8c/design_doc.md) (committed to `docs/superpowers/specs/2026-12-18-museumphotoqu-design.md` in Task 1).

## Global Constraints

- Environment: Windows, Node.js `v24.16.0`, invoke npm exclusively via `npm.cmd` (`v11.13.0`) because PowerShell blocks `npm.ps1`.
- Curated limits: `MAX_ROOMS = 10`, `MAX_ARTWORKS_PER_ROOM = 12`, upload size limit `10 * 1024 * 1024` bytes (JPEG, PNG, WebP, AVIF verified by magic bytes).
- Starter sample assets: 15 original exhibition sample images stored in `public/samples/` (tracked in Git, flagged `isSample: true`, never deleted by runtime `MediaStorage.deleteImage`). Runtime curator uploads live in `storage/uploads/` (gitignored) and are served via `/api/media/[filename]`.
- Brand identity: Text-only wordmark `MuseumPhotoQu` (`Fraunces` display font + `Plus Jakarta Sans` body/UI font), honest placeholders (`[Nama Fotografer]`), external contact links hidden until populated in Curator Settings.
- Color tokens (WCAG AA verified): Obsidian `#141311` / `#1E1C19`, Archival Ivory `#F5F1E8` / `#EAE3D5`, Limestone `#C9C2B5`, Charcoal `#181614`, Umber `#524B42`, Brass accent `#D4A853` (dark) / `#7B5410` (light), Borders `#7B7468` (dark) / `#8C8375` (light).
- Antislop DURING rules: zero em dashes (`—`) in any copy, zero fabricated stats/testimonials/FAQ, explicit Empty/Loading/Error states on all data views, `cursor: pointer` base layer on all enabled interactive controls, full keyboard accessibility (`Tab`, `Enter`, `Space`, `Escape`, arrow keys), `prefers-reduced-motion` support + ambient motion pause button, >= 44x44 px touch targets on mobile, zero horizontal overflow.
- Git workflow: commit and push to `origin main` (`https://github.com/Mahdimaju/MuseumPhotoQu.git`) at the end of every task (every few files).

## Review Focus

1. **Path traversal and spoofed image uploads:** `/api/upload` must inspect file magic bytes (rejecting renamed HTML/SVG/text files with HTTP 400) and `/api/media/[filename]` must reject any path traversal (`..`, slashes, unknown extensions) with HTTP 400/404. (Pinned by tests in Tasks 3 and 5.)
2. **Boundary and empty exhibition states:** Creating an 11th room or a 13th artwork in one room returns HTTP 400 with a clear Indonesian message; rendering an exhibition with 0 published rooms or a room with 0 artworks must never divide by zero or crash the 3D rail builder, showing an honest empty-museum message instead. (Pinned by tests in Tasks 3 and 6.)
3. **Concurrent JSON repository writes:** Parallel mutations (e.g., rapid artwork updates + room reorders) must serialize through an in-process write mutex and atomic `.tmp` rename so `storage/museum-data.json` never corrupts. (Pinned by tests in Task 3.)
4. **Protected starter sample assets on replace/delete:** Replacing a sample artwork's image flips `isSample` to `false`, stores the new upload in `storage/uploads/`, and leaves `public/samples/*` untouched; deleting a user-uploaded artwork removes its `storage/uploads/` file. (Pinned by tests in Task 3 and 5.)
5. **Unauthenticated curator API calls and invalid `?room=` deep link:** Mutating curator endpoints without a valid HMAC-signed HttpOnly cookie return HTTP 401; visiting `/?room=does-not-exist` safely lands at the Foyer (`t = 0`) without errors. (Pinned by tests in Tasks 5 and 6.)

---

## File Map Overview

| Area | Files | Responsibility |
|---|---|---|
| Docs & Config | `docs/superpowers/specs/...`, `docs/superpowers/plans/...`, `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `postcss.config.mjs`, `.gitignore`, `.env.example`, `README.md` | Project scaffold, pinned dependencies, test runner, environment docs |
| Theme & Layout | `src/app/globals.css`, `src/app/layout.tsx`, `src/components/icons/MuseumIcons.tsx` | Verified WCAG AA tokens, `Fraunces` + `Plus Jakarta Sans`, a11y base layer, custom museum SVGs |
| Domain & Seed | `src/lib/museum/types.ts`, `src/lib/museum/presets.ts`, `src/lib/museum/validation.ts`, `src/lib/museum/seed.ts` | Domain types, 5 room presets, Zod v4 schemas, 5 starter rooms + 15 sample stories |
| Storage & Auth | `src/lib/storage/interfaces.ts`, `src/lib/storage/image-inspector.ts`, `src/lib/storage/local-json-repository.ts`, `src/lib/storage/local-media-storage.ts`, `src/lib/storage/index.ts`, `src/lib/auth/curator-auth.ts` | Cloud-ready interfaces, magic-byte & dimension parser, atomic JSON store, local file store, scrypt + HMAC auth |
| Sample Assets | `public/samples/room-{1..5}-art-{1..3}.png` (15 files) | Original local starter exhibition photographs across varied aspect ratios |
| API Routes | `src/app/api/museum/route.ts`, `src/app/api/auth/*`, `src/app/api/rooms/**`, `src/app/api/artworks/**`, `src/app/api/upload/route.ts`, `src/app/api/media/[filename]/route.ts`, `src/app/api/settings/route.ts`, `src/app/api/inquiries/**` | Validated REST endpoints for public museum and authenticated curator actions |
| 3D Spatial Math | `src/lib/three/museum-layout.ts`, `src/lib/three/scroll-rail.ts` | Pure procedural room placement, archway portals, preset-driven artwork framing, Catmull-Rom rail & dwell sampling, 2D floorplan geometry |
| 3D World & Visitor UI | `src/components/museum/MuseumCanvas.tsx`, `CameraRailRig.tsx`, `RoomChamber.tsx`, `ArtworkFrame3D.tsx`, `MuseumHud.tsx`, `FloorPlanDrawer.tsx`, `ArtworkInspectorModal.tsx`, `CuratorDeskSection.tsx`, `ExhibitionReader2D.tsx`, `MuseumExperience.tsx`, `src/app/page.tsx` | Three.js museum chambers, smooth scroll choreography, story inspector, SVG floorplan, 2D reader fallback, client contact desk |
| Curator Studio | `src/components/curator/CuratorPinGate.tsx`, `CuratorShell.tsx`, `RoomStudioPanel.tsx`, `ArtworkStudioPanel.tsx`, `ProfileInboxPanel.tsx`, `src/app/curator/page.tsx` | Calm editorial curator studio for rooms, photo uploads, story editing, profile settings, and client inquiry inbox |

---

### Task 1: Project Scaffold, Docs Archive, Base Theme & A11y Foundation

**Files:**
- Create: `docs/superpowers/specs/2026-12-18-museumphotoqu-design.md`
- Create: `docs/superpowers/plans/2026-12-18-museumphotoqu-plan.md`
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `postcss.config.mjs`, `.gitignore`, `.env.example`, `README.md`
- Create: `src/app/globals.css`, `src/app/layout.tsx`
- Create: `src/components/icons/MuseumIcons.tsx`

**Interfaces:**
- Consumes: Approved design doc & implementation plan artifacts.
- Produces:
  - CSS custom properties in `src/app/globals.css` (`--surface-obsidian`, `--surface-obsidian-elevated`, `--ink-ivory`, `--ink-limestone`, `--surface-parchment`, `--surface-parchment-alt`, `--ink-charcoal`, `--ink-umber`, `--accent-brass`, `--accent-brass-dark`, `--border-dark`, `--border-light`, `--font-display`, `--font-sans`).
  - `MuseumIcons.tsx` exporting `FloorPlanIcon`, `ArchwayIcon`, `FrameIcon`, `ArrowPrevIcon`, `ArrowNextIcon`, `CloseIcon`, `ZoomInIcon`, `ZoomOutIcon`, `PauseIcon`, `PlayIcon`, `ReaderModeIcon`, `Cube3DIcon`, `UploadIcon`, `SettingsIcon`, `InboxIcon`, `MenuIcon` (all `(props: { className?: string }) => JSX.Element` with `aria-hidden="true"`).

- [ ] **Step 1: Initialize Next.js 16 + TypeScript + Three.js + Tailwind v4 + Vitest configuration files**
  Create `package.json` pinning:
  - Dependencies: `next@16.5.3`, `react@19.3.1`, `react-dom@19.3.1`, `three@0.187.0`, `@react-three/fiber@9.8.2`, `@react-three/drei@10.7.9`, `zod@4.6.7`.
  - DevDependencies: `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `@types/three`, `tailwindcss`, `@tailwindcss/postcss`, `vitest@5.1.2`, `@vitejs/plugin-react`, `eslint`, `eslint-config-next`.
  - Scripts: `dev`, `build`, `start`, `lint`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`).
  Create `.gitignore` ignoring `node_modules/`, `.next/`, `.env.local`, `storage/museum-data.json`, `storage/uploads/*`, `!storage/uploads/.gitkeep`.
  Create `.env.example` documenting `CURATOR_PIN=123456` and `CURATOR_SESSION_SECRET=replace-with-local-random-secret`.
  Copy the approved design doc and plan into `docs/superpowers/specs/2026-12-18-museumphotoqu-design.md` and `docs/superpowers/plans/2026-12-18-museumphotoqu-plan.md`.

- [ ] **Step 2: Install dependencies and verify toolchain**
  Run: `npm.cmd install`
  Expected: Exits 0 with clean peer-dependency resolution (no `--force` required).

- [ ] **Step 3: Author `src/app/globals.css`, `src/app/layout.tsx`, and `src/components/icons/MuseumIcons.tsx`**
  - `src/app/globals.css`: import Tailwind v4 (`@import "tailwindcss";`), define all WCAG-verified design tokens under `:root`, add `@layer base` pointer cursor rules (`a[href], button, summary, select, label[for], [role="button"], ... { cursor: pointer; }`, `:disabled, [aria-disabled="true"] { cursor: not-allowed; }`), high-contrast `:focus-visible` outlines (`2px solid var(--accent-brass)` / `var(--accent-brass-dark)` with `2px` offset), `.skip-link`, and `@media (prefers-reduced-motion: reduce)` safeguard.
  - `src/app/layout.tsx`: load `Fraunces` (`--font-display`) and `Plus_Jakarta_Sans` (`--font-sans`) via `next/font/google`, set `<html lang="id">`, unique `<title>MuseumPhotoQu | Pameran Portofolio Fotografi</title>`, skip link `<a href="#main-content" className="skip-link">Lewati ke isi utama</a>`.
  - `src/components/icons/MuseumIcons.tsx`: custom architectural thin-stroke (1.5px, sharp museum geometry) SVG icons with `aria-hidden="true"`.

- [ ] **Step 4: Verify TypeScript compilation**
  Run: `npm.cmd run typecheck`
  Expected: Exit code 0 with zero errors.

- [ ] **Step 5: Commit and push Task 1**
  Run: `git add -A; git commit -m "chore: scaffold MuseumPhotoQu Next.js + Three.js workspace and design tokens"; git push -u origin main`
  Expected: Commit succeeds and pushes cleanly to `origin main`.

---

### Task 2: Domain Types, 5 Room Architecture Presets, Validation Schemas & Seed Data

**Files:**
- Create: `src/lib/museum/types.ts`
- Create: `src/lib/museum/presets.ts`
- Create: `src/lib/museum/validation.ts`
- Create: `src/lib/museum/seed.ts`
- Test: `tests/museum-domain.test.ts`

**Interfaces:**
- Consumes: `zod`
- Produces:
  - `src/lib/museum/types.ts`: `MAX_ROOMS`, `MAX_ARTWORKS_PER_ROOM`, `RoomPresetId`, `FrameStyle`, `DisplayScale`, `WallPlacement`, `MuseumSettings`, `PublicMuseumSettings`, `Room`, `Artwork`, `ClientInquiry`, `MuseumDataFile`, `ExhibitionPayload`.
  - `src/lib/museum/presets.ts`: `RoomPresetConfig`, `ROOM_PRESETS: Record<RoomPresetId, RoomPresetConfig>`, `ROOM_PRESET_LIST: RoomPresetConfig[]`, `getRoomPreset(id: RoomPresetId): RoomPresetConfig`.
  - `src/lib/museum/validation.ts`: `createRoomSchema`, `updateRoomSchema`, `createArtworkSchema`, `updateArtworkSchema`, `updateSettingsSchema`, `createInquirySchema`, `reorderIdsSchema`, `changePinSchema`, `slugifyRoomTitle(title: string): string`.
  - `src/lib/museum/seed.ts`: `createInitialMuseumData(pinHash: string): MuseumDataFile`.

- [ ] **Step 1: Write failing domain and validation tests in `tests/museum-domain.test.ts`**
  Assert:
  - `ROOM_PRESET_LIST` has exactly 5 presets (`warm-atrium`, `noir-industrial`, `classic-salon`, `brutalist-concrete`, `chronicle-rotunda`), each with valid hex colors, lighting config, and non-empty Indonesian description.
  - `createInitialMuseumData('hash')` produces 5 published rooms using all 5 distinct presets and 15 sample artworks (3 per room, every `isSample === true`, every `imageUrl` matching `/samples/room-[1-5]-art-[1-3].png`, zero em dashes `—` in any seeded title/intro/story).
  - `createRoomSchema` accepts valid payload, rejects invalid hex `wallColorOverride: 'not-a-hex'`.
  - `createInquirySchema` rejects invalid email and empty message.
  - `slugifyRoomTitle('Ruang Cahaya & Alam')` returns `'ruang-cahaya-alam'`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm.cmd test -- tests/museum-domain.test.ts`
  Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `types.ts`, `presets.ts`, `validation.ts`, and `seed.ts`**
  - Define exact constants `MAX_ROOMS = 10`, `MAX_ARTWORKS_PER_ROOM = 12`.
  - Each preset in `presets.ts` specifies: `id`, `name`, `tagline`, `wallColor`, `floorColor`, `ceilingColor`, `trimColor`, `ambientColor`, `ambientIntensity`, `spotColor`, `spotIntensity`, `fogColor`, `dustColor`, `architectureKind` (`'vaulted-atrium' | 'ribbed-corridor' | 'wainscot-salon' | 'monolith-gallery' | 'octagonal-rotunda'`), and `defaultPlacementCycle`.
  - `seed.ts` writes vivid, natural Indonesian museum copy (zero em dashes, zero buzzwords) for all 5 rooms and 15 starter sample stories, and honest placeholders (`photographerName: '[Nama Fotografer]'`, empty `contactEmail`, `contactWhatsapp`, `contactInstagram`).

- [ ] **Step 4: Run tests and typecheck**
  Run: `npm.cmd test -- tests/museum-domain.test.ts; npm.cmd run typecheck`
  Expected: All assertions PASS, zero TS errors.

- [ ] **Step 5: Commit and push Task 2**
  Run: `git add src/lib/museum tests/museum-domain.test.ts; git commit -m "feat: add museum domain types, 5 room presets, validation, and seed exhibition"; git push origin main`

---

### Task 3: Storage Abstraction, Image Inspector, Atomic JSON Repository & Curator Auth

**Files:**
- Create: `src/lib/storage/interfaces.ts`
- Create: `src/lib/storage/image-inspector.ts`
- Create: `src/lib/storage/local-json-repository.ts`
- Create: `src/lib/storage/local-media-storage.ts`
- Create: `src/lib/storage/index.ts`
- Create: `src/lib/auth/curator-auth.ts`
- Create: `storage/uploads/.gitkeep`
- Test: `tests/storage-and-auth.test.ts`

**Interfaces:**
- Consumes: `src/lib/museum/types.ts`, `src/lib/museum/seed.ts`.
- Produces:
  - `MuseumRepository` interface: `getExhibition()`, `getAllData()`, `createRoom()`, `updateRoom()`, `deleteRoom()`, `reorderRooms()`, `createArtwork()`, `updateArtwork()`, `deleteArtwork()`, `reorderArtworks()`, `updateSettings()`, `createInquiry()`, `setInquiryRead()`, `deleteInquiry()`.
  - `MediaStorage` interface: `saveImage(buffer: Buffer, originalName?: string): Promise<StoredImageInfo>`, `readImage(filename: string): Promise<{ buffer: Buffer; contentType: string } | null>`, `deleteImage(imageUrl: string): Promise<void>`.
  - `inspectImageBuffer(buffer: Buffer): { mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/avif'; extension: string; width: number; height: number; aspectRatio: number }` (throws on unsupported/spoofed data or > 10 MB).
  - `curator-auth.ts`: `hashPin(pin: string): string`, `verifyPin(pin: string, storedHash: string): boolean`, `signSessionToken(payload: { role: 'curator'; exp: number }): string`, `verifySessionToken(token: string): boolean`, `CURATOR_COOKIE_NAME`.

- [ ] **Step 1: Write failing tests in `tests/storage-and-auth.test.ts` covering Review Focus #1, #2, #3, #4**
  Using an isolated `os.tmpdir()` workspace per test:
  - `inspectImageBuffer` parses a real minimal PNG header (returns exact `width`, `height`, `aspectRatio`, `image/png`) and rejects a spoofed `<script>` buffer pretending to be `.jpg`.
  - `LocalFileMediaStorage.readImage('../museum-data.json')` returns `null` (blocks path traversal); `deleteImage('/samples/room-1-art-1.png')` is a safe no-op that never deletes files outside `storage/uploads/`.
  - `LocalJsonRepository` auto-seeds 5 rooms & 15 artworks on first read, enforces `MAX_ROOMS = 10` (11th room throws `CapacityError`) and `MAX_ARTWORKS_PER_ROOM = 12` (13th artwork throws `CapacityError`).
  - Concurrent mutations (`Promise.all` of 8 simultaneous `createInquiry` / `updateRoom` calls) all persist cleanly with valid JSON on disk.
  - `hashPin` + `verifyPin` and `signSessionToken` + `verifySessionToken` accept valid credentials and reject tampered or expired tokens.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm.cmd test -- tests/storage-and-auth.test.ts`
  Expected: FAIL (modules not found).

- [ ] **Step 3: Implement storage layer and auth helper**
  - `image-inspector.ts`: pure TypeScript parser inspecting PNG IHDR, JPEG SOF0/SOF2 markers, WebP VP8/VP8L/VP8X chunks, and AVIF `ftyp`/`ispe` boxes with 10 MB size guard.
  - `local-json-repository.ts`: serializes mutations via an internal promise chain queue and writes atomically (`museum-data.json.<pid>.tmp` -> `fs.rename`). Exposes `CapacityError` and `NotFoundError` for clean HTTP 400/404 mapping.
  - `local-media-storage.ts`: writes verified buffers to `storage/uploads/<uuid>.<ext>`, returns `imageUrl: '/api/media/<uuid>.<ext>'`. Strict regex `/^[a-f0-9-]+\.(jpg|jpeg|png|webp|avif)$/i` on `readImage` and `deleteImage`.
  - `curator-auth.ts`: `crypto.scryptSync` with random 16-byte salt + `crypto.timingSafeEqual`; HMAC-SHA256 session token using `CURATOR_SESSION_SECRET` (or deterministic local dev fallback key warning in dev).

- [ ] **Step 4: Run tests and typecheck**
  Run: `npm.cmd test -- tests/storage-and-auth.test.ts; npm.cmd run typecheck`
  Expected: All assertions PASS, zero TS errors.

- [ ] **Step 5: Commit and push Task 3**
  Run: `git add src/lib/storage src/lib/auth storage/uploads/.gitkeep tests/storage-and-auth.test.ts; git commit -m "feat: implement cloud-ready local storage repository, image inspector, and curator auth"; git push origin main`

---

### Task 4: Generate 15 High-Resolution Original Sample Exhibition Photographs

**Files:**
- Create: `public/samples/room-1-art-1.png`, `room-1-art-2.png`, `room-1-art-3.png` (Ruang Cahaya & Alam)
- Create: `public/samples/room-2-art-1.png`, `room-2-art-2.png`, `room-2-art-3.png` (Ruang Jalanan & Malam)
- Create: `public/samples/room-3-art-1.png`, `room-3-art-2.png`, `room-3-art-3.png` (Ruang Potret & Jiwa)
- Create: `public/samples/room-4-art-1.png`, `room-4-art-2.png`, `room-4-art-3.png` (Ruang Arsitektur & Garis)
- Create: `public/samples/room-5-art-1.png`, `room-5-art-2.png`, `room-5-art-3.png` (Ruang Kisah & Momen)
- Modify: `src/lib/museum/seed.ts` (sync exact measured `aspectRatio` for each generated sample image)

**Interfaces:**
- Consumes: `src/lib/storage/image-inspector.ts` (to measure exact width/height/aspectRatio of all 15 files).
- Produces: 15 cohesive, gallery-grade photographic sample assets matching each room's visual vibe and varied aspect ratios (panoramic, landscape, vertical portrait, square-ish).

- [ ] **Step 1: Generate 15 sample exhibition artworks using `image-generator` subagent (batched per room theme)**
  - Room 1 (`warm-atrium` - Cahaya & Alam): golden-hour misty highland valley (wide 16:10), sunlit forest ferns with morning dew (vertical 3:4), quiet coastal horizon at twilight (landscape 3:2).
  - Room 2 (`noir-industrial` - Jalanan & Malam): rain-slicked neon-amber alleyway reflection (landscape 3:2), solitary commuter silhouette under warm station lamp (vertical 3:4), moody late-night street food steam & tungsten glow (4:3).
  - Room 3 (`classic-salon` - Potret & Jiwa): warm window-lit artisan hands crafting ceramics (vertical 3:4), expressive quiet elder portrait in warm side-light (vertical 4:5), silhouette of violinist in sunlit conservatory hall (landscape 4:3).
  - Room 4 (`brutalist-concrete` - Arsitektur & Garis): geometric concrete museum staircase bathed in sharp diagonal sunlight (vertical 3:4), sweeping modern bridge symmetry in soft fog (wide 16:10), minimalist stone courtyard shadow rhythm (square 1:1).
  - Room 5 (`chronicle-rotunda` - Kisah & Momen): vintage train window looking out at passing green hills (landscape 3:2), handwritten letters and brass compass on sunlit wooden table (4:3), child gazing up in wonder inside an arched sunlight library/gallery hall (vertical 3:4).

- [ ] **Step 2: Inspect generated images and sync exact aspect ratios in `src/lib/museum/seed.ts`**
  Verify every file exists in `public/samples/`, inspect dimensions with `inspectImageBuffer` (via a quick unit test assertion in `tests/museum-domain.test.ts` verifying all 15 `public/samples/` files exist and match their declared `aspectRatio` within `0.02`).

- [ ] **Step 3: Run tests to confirm all 15 sample files are valid images**
  Run: `npm.cmd test -- tests/museum-domain.test.ts`
  Expected: PASS.

- [ ] **Step 4: Commit and push Task 4**
  Run: `git add public/samples src/lib/museum/seed.ts tests/museum-domain.test.ts; git commit -m "assets: add 15 original starter sample exhibition photographs across 5 room themes"; git push origin main`

---

### Task 5: Next.js API Route Handlers (Public Museum, Media Serving, Auth, CRUD & Inquiries)

**Files:**
- Create: `src/lib/api/http.ts` (JSON error mapper + `requireCuratorSession` guard)
- Create: `src/app/api/museum/route.ts`
- Create: `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/api/auth/session/route.ts`
- Create: `src/app/api/rooms/route.ts`, `src/app/api/rooms/[id]/route.ts`, `src/app/api/rooms/reorder/route.ts`
- Create: `src/app/api/artworks/route.ts`, `src/app/api/artworks/[id]/route.ts`, `src/app/api/artworks/reorder/route.ts`
- Create: `src/app/api/upload/route.ts`, `src/app/api/media/[filename]/route.ts`
- Create: `src/app/api/settings/route.ts`
- Create: `src/app/api/inquiries/route.ts`, `src/app/api/inquiries/[id]/route.ts`
- Test: `tests/api-routes.test.ts`

**Interfaces:**
- Consumes: `src/lib/storage/index.ts`, `src/lib/auth/curator-auth.ts`, `src/lib/museum/validation.ts`.
- Produces:
  - `GET /api/museum` -> `ExhibitionPayload` (published rooms ordered + artworks ordered + `PublicMuseumSettings`, never leaking `curatorPinHash`).
  - `POST /api/auth/login` (`{ pin }`) -> sets `HttpOnly`, `SameSite=Lax`, `Path=/` cookie.
  - `GET /api/auth/session` -> `{ authenticated: boolean }`.
  - `POST /api/auth/logout` -> clears session cookie.
  - Curator-protected endpoints (`401` if unauthenticated): `GET/POST /api/rooms`, `PATCH/DELETE /api/rooms/[id]`, `POST /api/rooms/reorder`, `POST /api/artworks`, `PATCH/DELETE /api/artworks/[id]`, `POST /api/artworks/reorder`, `POST /api/upload`, `GET/PATCH /api/settings`, `GET /api/inquiries`, `PATCH/DELETE /api/inquiries/[id]`.
  - Public endpoints: `GET /api/museum`, `GET /api/media/[filename]`, `POST /api/inquiries`.

- [ ] **Step 1: Write failing API handler tests in `tests/api-routes.test.ts` covering Review Focus #1, #4, #5**
  Test directly against Route Handler functions:
  - `GET /api/museum` returns 200 with 5 rooms, 15 artworks, and `settings` without `curatorPinHash`.
  - `POST /api/rooms` without session cookie returns 401.
  - `POST /api/upload` with spoofed non-image file (authenticated) returns 400; with valid PNG returns 201 `{ imageUrl, width, height, aspectRatio }` and `GET /api/media/[filename]` streams back exact bytes with `Content-Type: image/png`.
  - `GET /api/media/..%2Fmuseum-data.json` returns 400.
  - Replacing a sample artwork's `imageUrl` via `PATCH /api/artworks/[id]` flips `isSample: false` and keeps `/samples/...` intact; deleting a user-uploaded artwork removes its file from `storage/uploads/`.
  - `POST /api/inquiries` validates input, persists inquiry, and `GET /api/inquiries` returns it only when authenticated.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm.cmd test -- tests/api-routes.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/api/http.ts` and all Route Handlers**
  - Enforce `requireCuratorSession(request)` on every curator mutation/read endpoint.
  - When updating an artwork with a new `imageUrl`, automatically set `isSample = newUrl.startsWith('/samples/')` and delete the previous user-uploaded image (only if it started with `/api/media/` and changed).
  - Return clear Indonesian validation messages from Zod issues.

- [ ] **Step 4: Run all tests and typecheck**
  Run: `npm.cmd test; npm.cmd run typecheck`
  Expected: All test suites PASS, zero TS errors.

- [ ] **Step 5: Commit and push Task 5**
  Run: `git add src/lib/api src/app/api tests/api-routes.test.ts; git commit -m "feat: add public museum, media streaming, auth, and curator API routes"; git push origin main`

---

### Task 6: 3D Procedural Museum Layout Engine & Camera Rail Choreography Math

**Files:**
- Create: `src/lib/three/museum-layout.ts`
- Create: `src/lib/three/scroll-rail.ts`
- Test: `tests/museum-layout.test.ts`

**Interfaces:**
- Consumes: `src/lib/museum/types.ts`, `src/lib/museum/presets.ts`, `three`.
- Produces:
  - `buildMuseumLayout(rooms: Room[], artworksByRoom: Record<string, Artwork[]>): MuseumWorldLayout` returning:
    - `rooms: RoomLayout3D[]` (each with world origin `center`, `dimensions`, `entryPortal`, `exitPortal`, `preset`, `tStart`, `tEnd`, `artworks: ArtworkPlacement3D[]`, and 2D normalized `floorPlanRect` for the SVG floorplan).
    - `stops: RailStop[]` (Foyer stop `t=0`, every Room Entry stop, every Artwork focus stop with `cameraPos`, `lookAt`, `t`, and Final Curator Desk stop `t=1`).
    - `cameraPoints: [number, number, number][]` and `lookAtPoints: [number, number, number][]` forming a gentle curved S-path with preset-aware detours (e.g., curving around the central monolith in `brutalist-concrete` and sweeping along the curved arc in `chronicle-rotunda`).
  - `sampleCameraRail(layout: MuseumWorldLayout, rawProgress: number): CameraRailSample` returning interpolated `position`, `lookAt`, `activeRoomId`, `activeArtworkId`, `activeRoomBlend` (smooth color/lighting interpolation factor across room portals), and `atCuratorDesk: boolean`.
  - `resolveInitialProgressForRoomSlug(layout: MuseumWorldLayout, slug: string | null): number` (returns room entry `t`, or `0` safely if slug not found).

- [ ] **Step 1: Write failing spatial layout & rail tests in `tests/museum-layout.test.ts` covering Review Focus #2 and #5**
  Assert:
  - Empty `rooms = []` returns valid `MuseumWorldLayout` with Foyer + Curator Desk stops, finite coordinates (no `NaN`/`Infinity`), and `sampleCameraRail(layout, 0.5)` returns finite vectors.
  - Room with 0 artworks still gets valid chamber dimensions, portals, and smooth camera transit.
  - 5 seeded rooms produce monotonically increasing stop `t` values in `[0, 1]`, distinct chamber geometry placements per preset (e.g. `brutalist-concrete` includes a central monolith divider; `chronicle-rotunda` places artworks along a radial arc), and zero overlapping artwork bounding boxes within any room (even at `MAX_ARTWORKS_PER_ROOM = 12`).
  - `resolveInitialProgressForRoomSlug(layout, 'ruang-jalanan-malam')` returns that room's `tStart` (> 0); `resolveInitialProgressForRoomSlug(layout, 'does-not-exist')` returns `0`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm.cmd test -- tests/museum-layout.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `museum-layout.ts` and `scroll-rail.ts`**
  - Compute per-artwork physical 3D width/height from `displayScale` (`centerpiece: 2.8m`, `standard: 2.0m`, `intimate: 1.4m` max side) and exact `aspectRatio` so photos never stretch.
  - Space chambers dynamically along Z with gentle alternating X offsets (`±3.2m`) connected by vaulted transition corridors so every portal turn feels genuinely architectural.
  - Add smooth dwell easing around each artwork stop so scroll naturally slows slightly while admiring a piece without feeling sticky or hijacked.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npm.cmd test; npm.cmd run typecheck`
  Expected: PASS, zero TS errors.

- [ ] **Step 5: Commit and push Task 6**
  Run: `git add src/lib/three tests/museum-layout.test.ts; git commit -m "feat: add procedural 3D museum spatial layout and Catmull-Rom scroll rail engine"; git push origin main`

---

### Task 7: Three.js 3D Museum World (Foyer, 5 Distinct Architectural Chambers, Frames & Camera Rig)

**Files:**
- Create: `src/components/museum/ArtworkFrame3D.tsx`
- Create: `src/components/museum/RoomChamber.tsx`
- Create: `src/components/museum/CameraRailRig.tsx`
- Create: `src/components/museum/MuseumCanvas.tsx`

**Interfaces:**
- Consumes: `src/lib/three/museum-layout.ts`, `src/lib/three/scroll-rail.ts`, `@react-three/fiber`, `@react-three/drei`, `three`.
- Produces:
  - `MuseumCanvas(props: { layout: MuseumWorldLayout; settings: PublicMuseumSettings; progressRef: React.MutableRefObject<number>; targetProgressRef: React.MutableRefObject<number>; activeRoomId: string | null; activeArtworkId: string | null; inspectedArtworkId: string | null; ambientPaused: boolean; reducedMotion: boolean; onSelectArtwork: (artwork: Artwork) => void; onRailSample: (sample: CameraRailSample) => void; onWebGLUnavailable: () => void })`.

- [ ] **Step 1: Implement `ArtworkFrame3D.tsx`**
  - Render 4 genuinely distinct 3D frame profiles (`brass-classic` beveled gold frame with matte cream passe-partout, `dark-gallery` recessed shadowbox frame, `warm-oak` natural timber box frame, `frameless-float` museum acrylic float mount with subtle wall standoff).
  - Load artwork texture only when its room is within distance `<= 1` of the active room (progressive texture loading + proper `texture.dispose()` on unmount to keep mobile WebGL memory lean).
  - Dedicated focused spotlight cone / gallery washlight that smoothly intensifies when `isActive` or hovered; clicking/tapping triggers `onSelectArtwork(artwork)`.

- [ ] **Step 2: Implement `RoomChamber.tsx`**
  - Build 5 genuinely distinct 3D architectural shells switched by `preset.architectureKind`:
    - `vaulted-atrium`: tall vaulted ceiling ribs, sunlit skylight louvers overhead, travertine piers, warm angled sun shafts.
    - `noir-industrial`: dark concrete ceiling beams, track lighting bars, moody dark slate walls, subtle floor sheen.
    - `wainscot-salon`: molded lower wall wainscoting, brass picture rail trim, warm cove sconces, classic gallery ceiling cornice.
    - `monolith-gallery`: crisp concrete architectural room with a cantilevered freestanding central monolith wall that the camera curves around.
    - `octagonal-rotunda`: 8-sided circular chamber with a softly lit central museum pedestal/column and curved storytelling wall bays.
  - Render an engraved **Archway Portal** at each room entrance displaying the room catalog code (`R.01`) and room title in crisp 3D signage (`<Text>` from `@react-three/drei`) plus a welcoming Foyer archway at `t = 0` and an atmospheric Curator Desk monument at `t = 1`.

- [ ] **Step 3: Implement `CameraRailRig.tsx` and `MuseumCanvas.tsx`**
  - `CameraRailRig`: smoothly damps `progressRef` toward `targetProgressRef` in `useFrame`, samples `sampleCameraRail`, applies subtle mouse look parallax (zeroed out when inspecting an artwork or when `reducedMotion` is true), and smoothly zooms toward the inspected artwork when `inspectedArtworkId` is set.
  - `MuseumCanvas`: detects WebGL capability before mounting `<Canvas>`, uses adaptive DPR `[1, 1.75]`, dynamically interpolates scene background/fog/ambient light as the visitor glides between rooms, and renders atmospheric sunlit dust particles (`<Sparkles>` or custom instanced dust motes) that freeze cleanly when `ambientPaused` or `reducedMotion` is active.

- [ ] **Step 4: Verify TypeScript compilation**
  Run: `npm.cmd run typecheck`
  Expected: Exit code 0 with zero errors.

- [ ] **Step 5: Commit and push Task 7**
  Run: `git add src/components/museum/ArtworkFrame3D.tsx src/components/museum/RoomChamber.tsx src/components/museum/CameraRailRig.tsx src/components/museum/MuseumCanvas.tsx; git commit -m "feat: build Three.js 3D museum chambers, 5 architecture presets, artwork frames, and camera rig"; git push origin main`

---

### Task 8: Visitor HUD, Interactive SVG Floor Plan & Archival Story Inspector Modal

**Files:**
- Create: `src/components/museum/MuseumHud.tsx`
- Create: `src/components/museum/FloorPlanDrawer.tsx`
- Create: `src/components/museum/ArtworkInspectorModal.tsx`

**Interfaces:**
- Consumes: `MuseumWorldLayout`, `Room`, `Artwork`, `PublicMuseumSettings`, `MuseumIcons`.
- Produces:
  - `MuseumHud`: top museum header (wordmark `MuseumPhotoQu`, active room label & catalog code, `Denah Museum` button, `Mode Baca 2D` toggle, `Jeda Ambien` motion toggle, link `/curator`), Foyer opening hero caption at `t < 0.04` with primary CTA `"Mulai Tur Museum"`, bottom-left floating archival mini plaque when dwelling near an artwork with `"Baca Cerita & Perbesar"` button, and mobile bottom bar (`Sebelumnya`, `Denah`, `Berikutnya`, >= 44x44 px touch targets with safe-area padding).
  - `FloorPlanDrawer`: modal drawer with focus trap, `Escape` close, dynamic architectural SVG rendering all active rooms and connecting portals in a single crisp viewport, animated brass live-position marker, and room list buttons that glide the camera directly to that room.
  - `ArtworkInspectorModal`: accessible modal dialog (`role="dialog"`, `aria-modal="true"`, focus trap, `Escape` close) splitting left full-resolution artwork viewer (with zoom toggle `1x` / `1.75x`, intrinsic aspect ratio container, `alt` text, prev/next artwork controls) and right tactile parchment archival plaque (`#F5F1E8`, catalog number, title, year, location, multi-paragraph story, expandable `"Buka Catatan Balik Layar"` disclosure when present, and optional camera specs table).

- [ ] **Step 1: Implement `MuseumHud.tsx`**
  - Verify strict antislop compliance: solid dark obsidian scrim (`#141311`/92%) for high contrast over any 3D room color (no blurry glassmorphism everywhere), zero em dashes, single brass CTA (`#D4A853` with `#141311` ink), clear hover/active/focus-visible states, and responsive mobile reflow (collapsing secondary controls cleanly so nothing wraps or overflows at 375px width).

- [ ] **Step 2: Implement `FloorPlanDrawer.tsx`**
  - Render normalized architectural SVG rooms with room titles, preset tags, and live progress dot along the rail path; clicking any room in the SVG or accessible room list jumps immediately and closes the drawer returning focus cleanly.

- [ ] **Step 3: Implement `ArtworkInspectorModal.tsx`**
  - Implement focus trap + return-focus on close, keyboard `ArrowLeft`/`ArrowRight` to step through artworks in the room, `Escape` to close, honest `Contoh Pameran` note only when `isSample === true` (unobtrusive museum archive note), and clean single-column scrollable layout on mobile.

- [ ] **Step 4: Verify TypeScript compilation**
  Run: `npm.cmd run typecheck`
  Expected: Exit code 0.

- [ ] **Step 5: Commit and push Task 8**
  Run: `git add src/components/museum/MuseumHud.tsx src/components/museum/FloorPlanDrawer.tsx src/components/museum/ArtworkInspectorModal.tsx; git commit -m "feat: add museum HUD, interactive SVG floor plan drawer, and archival story inspector"; git push origin main`

---

### Task 9: Curator Desk Contact Section, 2D Editorial Reader Mode & Visitor Page Assembly (`/`)

**Files:**
- Create: `src/components/museum/CuratorDeskSection.tsx`
- Create: `src/components/museum/ExhibitionReader2D.tsx`
- Create: `src/components/museum/MuseumExperience.tsx`
- Create: `src/app/page.tsx`

**Interfaces:**
- Consumes: `MuseumCanvas`, `MuseumHud`, `FloorPlanDrawer`, `ArtworkInspectorModal`, `buildMuseumLayout`, `resolveInitialProgressForRoomSlug`, `POST /api/inquiries`, `getMuseumRepository()`.
- Produces:
  - Full interactive museum visitor route `/` supporting:
    - Continuous 3D scroll tour (wheel, touch swipe, arrow keys, floorplan jump, `?room=<slug>` deep link).
    - End-of-tour `CuratorDeskSection` with photographer profile, conditional real contact links (email/WhatsApp/Instagram rendered ONLY if non-empty), and working Client Inquiry form (`Nama`, `Email`, `Jenis Kebutuhan Foto`, `Pesan`) with accessible inline validation (`aria-invalid`, `aria-describedby`, `role="alert"`), loading state, success confirmation, and error recovery.
    - Full `ExhibitionReader2D` (semantic HTML exhibition catalog with distinct room banners, varied editorial artwork compositions matching `displayScale`, click-to-inspect sharing `ArtworkInspectorModal`, and embedded `CuratorDeskSection`) used both via the `Mode Baca 2D` toggle and automatically when WebGL is unavailable or `prefers-reduced-motion: reduce` is enabled.
    - Honest empty-museum state if the curator unpublishes all rooms (with direct link to `/curator`).

- [ ] **Step 1: Implement `CuratorDeskSection.tsx`**
  - Build real form submission to `POST /api/inquiries` with explicit labels (`<label htmlFor>`), Indonesian field validation, focus on first invalid input on error, disabled submit during request with text `"Mengirim pesan..."`, and clear confirmation panel.

- [ ] **Step 2: Implement `ExhibitionReader2D.tsx`**
  - Give each room its own visual atmosphere stripe/banner derived from its preset palette (verified contrast), varied editorial rhythm (centerpieces span wider than intimate frames, never a monotonous uniform card grid), `width`/`height`/`aspect-ratio` on every image, and hero opening image with `fetchPriority="high"` (R-40).

- [ ] **Step 3: Implement `MuseumExperience.tsx` and `src/app/page.tsx`**
  - `src/app/page.tsx` is a dynamic Server Component (`export const dynamic = 'force-dynamic'`) fetching the live exhibition from `getMuseumRepository().getExhibition()` and passing initial data plus `searchParams.room` to `<MuseumExperience />`.
  - Wire smooth wheel/touch/keyboard scroll physics (wheel delta -> `targetProgressRef`, arrow keys -> snap to next/previous `RailStop`, `M` key -> toggle Denah, `Esc` -> close active modal/drawer).

- [ ] **Step 4: Run build and typecheck**
  Run: `npm.cmd run typecheck; npm.cmd run build`
  Expected: Production build succeeds with zero errors.

- [ ] **Step 5: Commit and push Task 9**
  Run: `git add src/components/museum/CuratorDeskSection.tsx src/components/museum/ExhibitionReader2D.tsx src/components/museum/MuseumExperience.tsx src/app/page.tsx; git commit -m "feat: assemble interactive museum experience, 2D editorial reader, and client inquiry desk"; git push origin main`

---

### Task 10: Curator Studio Shell, PIN Gate & Room Architecture Manager (`/curator`)

**Files:**
- Create: `src/components/curator/CuratorPinGate.tsx`
- Create: `src/components/curator/CuratorShell.tsx`
- Create: `src/components/curator/RoomStudioPanel.tsx`
- Create: `src/app/curator/page.tsx`

**Interfaces:**
- Consumes: `/api/auth/login`, `/api/auth/logout`, `/api/rooms`, `/api/rooms/[id]`, `/api/rooms/reorder`, `ROOM_PRESET_LIST`, `MuseumIcons`.
- Produces:
  - Authenticated Curator Studio at `/curator` on calm archival parchment (`#F5F1E8` / `#EAE3D5`, dial `ENERGY 1 / RHYTHM 2 / MOTION 1`), with designed collapsible sidebar + mobile drawer trigger (`aria-expanded`, Escape close, focus restoration) across 3 real workspaces: `Ruangan & Suasana`, `Karya & Cerita`, and `Profil & Pesan Client`.
  - `RoomStudioPanel`: real room count indicator (`N / 10 ruangan`), create/edit/delete room forms, keyboard-accessible move-up/move-down buttons (WCAG 2.5.7 alternative to drag-only), visual 5-preset architecture selector showing each preset's palette & layout description, optional wall/light hex color override with reset button, publish/draft switch, and direct `"Lihat Ruangan di Museum 3D"` link (`/?room=<slug>`).

- [ ] **Step 1: Implement `CuratorPinGate.tsx` and `CuratorShell.tsx`**
  - Calm centered archival sign-in card with explicit PIN label, clear error message on wrong PIN, and helpful local note mentioning the default initial PIN can be changed in Profil Museum.
  - `CuratorShell`: grouped navigation (Ruang Kurasi: `Ruangan & Suasana`, `Karya & Cerita`; Administrasi: `Profil & Pesan Client` with real unread inquiry count badge only when `unreadCount > 0`), active state marked by left brass indicator + bold weight + surface tint, collapse toggle on desktop, slide-over sheet drawer on mobile, plus `"Buka Museum"` link and `"Keluar"` button.

- [ ] **Step 2: Implement `RoomStudioPanel.tsx` and wire initial `/curator/page.tsx`**
  - Full Loading, Empty (e.g. if all rooms deleted, clear button to create first room), and Error states with retry action.
  - Disable `"Tambah Ruangan"` with clear explanation when `rooms.length >= MAX_ROOMS (10)`.

- [ ] **Step 3: Verify TypeScript compilation**
  Run: `npm.cmd run typecheck`
  Expected: Exit code 0.

- [ ] **Step 4: Commit and push Task 10**
  Run: `git add src/components/curator/CuratorPinGate.tsx src/components/curator/CuratorShell.tsx src/components/curator/RoomStudioPanel.tsx src/app/curator/page.tsx; git commit -m "feat: build PIN-protected Curator Studio shell and Room Architecture Manager"; git push origin main`

---

### Task 11: Curator Artwork Upload & Story Editor + Profile & Inquiries Inbox

**Files:**
- Create: `src/components/curator/ArtworkStudioPanel.tsx`
- Create: `src/components/curator/ProfileInboxPanel.tsx`
- Modify: `src/components/curator/CuratorShell.tsx` (connect all 3 panels seamlessly with shared live state)

**Interfaces:**
- Consumes: `/api/upload`, `/api/artworks`, `/api/artworks/[id]`, `/api/artworks/reorder`, `/api/settings`, `/api/inquiries`, `/api/inquiries/[id]`.
- Produces:
  - `ArtworkStudioPanel`: room switcher, capacity indicator (`N / 12 karya`), drag-and-drop + accessible file picker uploading directly to `/api/upload` with instant preview & validation feedback, artwork list with `Contoh Pameran` indicator (when `isSample === true`), keyboard-accessible move up/down reorder, full metadata & curation editor (Display Scale, Frame Style, Wall Placement, Title, Year, Location, Plaque Teaser, Full Story, Behind-the-Shot optional note, Camera/Lens/Settings optional fields), one-click `"Ganti Foto"` uploader, delete confirmation, and `"Lihat Ruangan di Museum 3D"` button.
  - `ProfileInboxPanel`: form to edit `museumName`, `foyerHeadline`, `foyerSubtitle`, `photographerName`, `photographerBio`, `contactEmail`, `contactWhatsapp`, `contactInstagram`; separate `"Ubah PIN Kurator"` form (`PIN Lama`, `PIN Baru`, `Konfirmasi PIN`); and `"Pesan Client Masuk"` inbox displaying real inquiries with honest empty state (`"Belum ada pesan client masuk. Pesan dari formulir Meja Kurator di akhir tur akan tampil di sini."`), mark read/unread button, and delete button.

- [ ] **Step 1: Implement `ArtworkStudioPanel.tsx`**
  - Ensure every form field has an explicit `<label htmlFor>`, clear Indonesian placeholder hints (never fake people like `John Doe`), live feedback toast announced via an `aria-live="polite"` region, and clean mobile stacking.

- [ ] **Step 2: Implement `ProfileInboxPanel.tsx` and wire into `CuratorShell.tsx`**
  - Wire full live state refresh after every room, artwork, setting, or inquiry mutation so switching tabs or opening the 3D museum immediately reflects every change.

- [ ] **Step 3: Run full test suite and production build**
  Run: `npm.cmd test; npm.cmd run typecheck; npm.cmd run build`
  Expected: All tests PASS, zero TS errors, production build exits 0.

- [ ] **Step 4: Commit and push Task 11**
  Run: `git add src/components/curator/ArtworkStudioPanel.tsx src/components/curator/ProfileInboxPanel.tsx src/components/curator/CuratorShell.tsx; git commit -m "feat: add Curator artwork upload/story studio and museum profile + inquiries inbox"; git push origin main`

---

### Task 12: End-to-End Browser Verification, Antislop Delivery Gate & Final Polish

**Files:**
- Modify: any targeted fixes uncovered during live verification
- Update: `README.md` (clear Indonesian setup, Curator PIN usage, and future Supabase migration guide)

- [ ] **Step 1: Start local production/dev server and inspect live app in real browser (Desktop 1440px, Tablet 820px, Mobile 375px)**
  Using the browser subagent (and checking browser console for zero errors):
  - Visit `/` on desktop: verify 3D Foyer renders cleanly, scroll glides smoothly into Room 1 -> Room 2 -> ... -> Curator Desk, room atmospheres visibly transform, click an artwork frame -> `ArtworkInspectorModal` opens with high-res photo + story + expandable `Catatan Balik Layar` -> closes on `Escape`.
  - Click `Denah Museum` -> verify SVG floorplan renders all 5 rooms + live position -> click Room 4 -> camera glides to Room 4.
  - Click `Jeda Ambien` -> verify toggle state changes; click `Mode Baca 2D` -> verify 2D editorial catalog renders cleanly with zero broken images and switches back to 3D smoothly.
  - Submit the Client Inquiry form at `CuratorDeskSection` (test empty validation first, then valid submission -> verify success feedback).
  - Visit `/curator`: verify PIN Gate rejects wrong PIN with error message, accepts `123456`, verify all 3 workspaces (`Ruangan & Suasana`, `Karya & Cerita`, `Profil & Pesan Client`), test editing a room/artwork, uploading a real image via `/api/upload` and confirming it renders via `/api/media/...` both in `/curator` and on `/`, verify the submitted Client Inquiry appears in the inbox, then clean up test inquiry/test upload so starter data stays pristine.
  - Check Mobile (`375px`) and Tablet (`820px`) on both `/` and `/curator`: verify zero horizontal overflow, >= 44px touch targets, bottom nav usability, mobile curator drawer opens/closes, and keyboard-only navigation (`Tab`, `Enter`, `Escape`).

- [ ] **Step 2: Run full automated checks & Antislop Delivery Gate audit**
  - Verify zero em dashes (`—`) across `src/` and `README.md`.
  - Verify contrast pairings with `contrast-check.py` if any color changed.
  - Run `npm.cmd test; npm.cmd run lint; npm.cmd run typecheck; npm.cmd run build`.
  - Compile the full item-by-item PASS/FAIL Antislop Delivery Gate report with recorded click-through evidence.

- [ ] **Step 3: Final commit, push to GitHub & create Walkthrough artifact**
  Run: `git add -A; git commit -m "chore: finalize polish, README documentation, and verification"; git push origin main`
  Create `<Artifact Directory>/walkthrough.md` summarizing changes, verification evidence, and screenshots from the live browser walkthrough.

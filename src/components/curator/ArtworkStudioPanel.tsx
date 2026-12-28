'use client';

import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import Link from 'next/link';
import {
  MAX_ARTWORKS_PER_ROOM,
  MAX_UPLOAD_BYTES,
  type Artwork,
  type DisplayScale,
  type FrameStyle,
  type Room,
  type WallPlacement,
} from '@/lib/museum/types';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  TrashIcon,
  UploadIcon,
} from '@/components/icons/MuseumIcons';

interface ArtworkStudioPanelProps {
  rooms: Room[];
  artworks: Artwork[];
  initialRoomId: string | null;
  onDataChanged: (notice: string) => Promise<void>;
}

interface ArtworkDraft {
  roomId: string;
  title: string;
  year: string;
  location: string;
  plaqueTeaser: string;
  story: string;
  behindTheShot: string;
  camera: string;
  lens: string;
  settings: string;
  imageUrl: string;
  aspectRatio: number;
  frameStyle: FrameStyle;
  displayScale: DisplayScale;
  wallPlacement: WallPlacement;
}

const FRAME_OPTIONS: Array<{ id: FrameStyle; label: string; desc: string }> = [
  { id: 'brass-classic', label: 'Kuningan Klasik', desc: 'Bingkai kuningan antik dengan mat arsip krem.' },
  { id: 'dark-gallery', label: 'Galeri Gelap', desc: 'Bingkai obsidian dalam dengan garis kuningan tipis.' },
  { id: 'warm-oak', label: 'Kayu Hangat', desc: 'Bingkai kayu ek alami berpasangan dengan mat gading.' },
  { id: 'frameless-float', label: 'Mengambang Tanpa Bingkai', desc: 'Cetakan menonjol dari dinding tanpa bingkai luar.' },
];

const SCALE_OPTIONS: Array<{ id: DisplayScale; label: string }> = [
  { id: 'centerpiece', label: 'Centerpiece (Besar, Fokus Utama)' },
  { id: 'standard', label: 'Standar (Proporsi Galeri)' },
  { id: 'intimate', label: 'Intim (Kecil, Detail Dekat)' },
];

const PLACEMENT_OPTIONS: Array<{ id: WallPlacement; label: string }> = [
  { id: 'auto', label: 'Otomatis Mengikuti Preset Ruangan' },
  { id: 'left', label: 'Dinding Kiri' },
  { id: 'right', label: 'Dinding Kanan' },
  { id: 'center', label: 'Dinding Tengah / Monolit' },
];

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

function resolveImageMimeType(file: File): string {
  if (file.type && ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return file.type.toLowerCase();
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.avif')) return 'image/avif';
  return '';
}

function clampAspectRatio(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 1.5;
  }
  const raw = width / height;
  return Math.round(Math.min(3.2, Math.max(0.35, raw)) * 1000) / 1000;
}

async function measureImageAspectRatio(file: File): Promise<number> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      const ratio = clampAspectRatio(bitmap.width, bitmap.height);
      bitmap.close();
      return ratio;
    } catch {
      // Fall back to HTMLImageElement below
    }
  }
  return new Promise<number>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const ratio = clampAspectRatio(img.naturalWidth, img.naturalHeight);
      URL.revokeObjectURL(objectUrl);
      resolve(ratio);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(1.5);
    };
    img.src = objectUrl;
  });
}

function emptyDraft(roomId: string): ArtworkDraft {
  return {
    roomId,
    title: '',
    year: String(new Date().getFullYear()),
    location: '',
    plaqueTeaser: '',
    story: '',
    behindTheShot: '',
    camera: '',
    lens: '',
    settings: '',
    imageUrl: '',
    aspectRatio: 1.5,
    frameStyle: 'brass-classic',
    displayScale: 'standard',
    wallPlacement: 'auto',
  };
}

function artworkToDraft(art: Artwork): ArtworkDraft {
  return {
    roomId: art.roomId,
    title: art.title,
    year: art.year,
    location: art.location,
    plaqueTeaser: art.plaqueTeaser,
    story: art.story,
    behindTheShot: art.behindTheShot ?? '',
    camera: art.cameraMeta?.camera ?? '',
    lens: art.cameraMeta?.lens ?? '',
    settings: art.cameraMeta?.settings ?? '',
    imageUrl: art.imageUrl,
    aspectRatio: art.aspectRatio,
    frameStyle: art.frameStyle,
    displayScale: art.displayScale,
    wallPlacement: art.wallPlacement,
  };
}

export function ArtworkStudioPanel({
  rooms,
  artworks,
  initialRoomId,
  onDataChanged,
}: ArtworkStudioPanelProps) {
  const defaultRoomId =
    (initialRoomId && rooms.some((r) => r.id === initialRoomId)
      ? initialRoomId
      : rooms[0]?.id) ?? '';

  const [activeRoomId, setActiveRoomId] = useState<string>(defaultRoomId);
  const currentRoom = rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? null;
  const effectiveRoomId = currentRoom?.id ?? '';

  const roomArtworks = artworks
    .filter((a) => a.roomId === effectiveRoomId)
    .sort((a, b) => a.order - b.order);

  const [selectedArtworkId, setSelectedArtworkId] = useState<string | 'new'>(
    () => roomArtworks[0]?.id ?? 'new',
  );
  const [draft, setDraft] = useState<ArtworkDraft>(() =>
    roomArtworks[0] ? artworkToDraft(roomArtworks[0]) : emptyDraft(effectiveRoomId),
  );
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedArtwork =
    selectedArtworkId === 'new'
      ? null
      : roomArtworks.find((a) => a.id === selectedArtworkId) ?? null;

  function handleRoomSwitch(nextRoomId: string) {
    setActiveRoomId(nextRoomId);
    const nextList = artworks
      .filter((a) => a.roomId === nextRoomId)
      .sort((a, b) => a.order - b.order);
    if (nextList[0]) {
      setSelectedArtworkId(nextList[0].id);
      setDraft(artworkToDraft(nextList[0]));
    } else {
      setSelectedArtworkId('new');
      setDraft(emptyDraft(nextRoomId));
    }
    setError('');
    setConfirmDeleteId(null);
  }

  function selectArtwork(art: Artwork) {
    setSelectedArtworkId(art.id);
    setDraft(artworkToDraft(art));
    setError('');
    setConfirmDeleteId(null);
  }

  function startNewArtwork() {
    setSelectedArtworkId('new');
    setDraft(emptyDraft(effectiveRoomId));
    setError('');
    setConfirmDeleteId(null);
  }

  async function uploadFile(file: File) {
    const resolvedMimeType = resolveImageMimeType(file);
    if (!resolvedMimeType) {
      setError('Format file tidak didukung. Unggah foto dalam format JPEG, PNG, WebP, atau AVIF.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Ukuran foto maksimal 10 MB.');
      return;
    }

    setUploading(true);
    setError('');
    try {
      const signRes = await fetch('/api/upload/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: resolvedMimeType,
          sizeBytes: file.size,
        }),
      });
      const signData = await signRes.json();
      if (!signRes.ok) {
        setError(signData.error || 'Gagal menyiapkan proses unggah foto.');
        return;
      }

      if (signData.mode === 'supabase-signed' && typeof signData.signedUrl === 'string') {
        const aspectRatio = await measureImageAspectRatio(file);
        const putRes = await fetch(signData.signedUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': resolvedMimeType,
            'x-upsert': 'false',
            'cache-control': 'max-age=31536000',
          },
          body: file,
        });
        if (!putRes.ok) {
          setError('Gagal mengirim foto ke penyimpanan cloud Supabase. Coba ulangi beberapa saat lagi.');
          return;
        }
        setDraft((d) => ({
          ...d,
          imageUrl: signData.publicUrl,
          aspectRatio,
        }));
        return;
      }

      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Foto belum berhasil diunggah.');
        return;
      }
      setDraft((d) => ({
        ...d,
        imageUrl: data.imageUrl,
        aspectRatio: data.aspectRatio,
      }));
    } catch {
      setError('Gagal mengunggah berkas foto ke server.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft.imageUrl) {
      setError('Unggah foto terlebih dahulu sebelum menyimpan karya.');
      return;
    }

    setSaving(true);
    setError('');
    const payload = {
      roomId: effectiveRoomId,
      title: draft.title.trim(),
      year: draft.year.trim(),
      location: draft.location.trim(),
      plaqueTeaser: draft.plaqueTeaser.trim(),
      story: draft.story.trim(),
      behindTheShot: draft.behindTheShot.trim(),
      cameraMeta:
        draft.camera.trim() || draft.lens.trim() || draft.settings.trim()
          ? {
              camera: draft.camera.trim() || undefined,
              lens: draft.lens.trim() || undefined,
              settings: draft.settings.trim() || undefined,
            }
          : undefined,
      imageUrl: draft.imageUrl,
      aspectRatio: draft.aspectRatio,
      frameStyle: draft.frameStyle,
      displayScale: draft.displayScale,
      wallPlacement: draft.wallPlacement,
    };

    try {
      const isCreate = selectedArtworkId === 'new' || !selectedArtwork;
      const url = isCreate ? '/api/artworks' : `/api/artworks/${selectedArtwork.id}`;
      const method = isCreate ? 'POST' : 'PATCH';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan karya.');
        setSaving(false);
        return;
      }
      const saved: Artwork = data.artwork;
      setSelectedArtworkId(saved.id);
      setDraft(artworkToDraft(saved));
      await onDataChanged(
        isCreate
          ? `Karya "${saved.title}" berhasil dipasang ke ruangan.`
          : `Perubahan pada "${saved.title}" sudah disimpan.`,
      );
    } catch {
      setError('Gagal terhubung ke server saat menyimpan karya.');
    } finally {
      setSaving(false);
    }
  }

  async function handleReorder(index: number, direction: -1 | 1) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= roomArtworks.length) return;
    const reordered = [...roomArtworks];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    setError('');
    try {
      const res = await fetch('/api/artworks/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: effectiveRoomId,
          ids: reordered.map((a) => a.id),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Gagal mengubah urutan karya.');
        return;
      }
      await onDataChanged(`Urutan karya "${moved.title}" diperbarui.`);
    } catch {
      setError('Gagal menghubungi server saat mengubah urutan.');
    }
  }

  async function handleDelete(art: Artwork) {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/artworks/${art.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menghapus karya.');
        setSaving(false);
        return;
      }
      setConfirmDeleteId(null);
      const remaining = roomArtworks.filter((a) => a.id !== art.id);
      if (remaining[0]) {
        selectArtwork(remaining[0]);
      } else {
        startNewArtwork();
      }
      await onDataChanged(`Karya "${art.title}" telah diturunkan dari ruangan.`);
    } catch {
      setError('Gagal menghubungi server saat menghapus karya.');
    } finally {
      setSaving(false);
    }
  }

  if (!currentRoom) {
    return (
      <div className="rounded-[2px] border border-[#8c8375] bg-white p-8 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#181614]">
          Buat Ruangan Terlebih Dahulu
        </h2>
        <p className="mt-2 text-sm text-[#524b42]">
          Belum ada ruangan pameran yang tersedia. Pindah ke tab Ruangan &amp; Suasana untuk membuat ruangan pertama.
        </p>
      </div>
    );
  }

  const atRoomCapacity = roomArtworks.length >= MAX_ARTWORKS_PER_ROOM;

  return (
    <div className="space-y-5">
      {/* Room Selector Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-[2px] border border-[#8c8375] bg-[#eae3d5] p-4 sm:p-5">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="studio-room-select" className="block text-xs font-semibold text-[#7b5410]">
            Pilih Ruangan Pameran
          </label>
          <select
            id="studio-room-select"
            value={effectiveRoomId}
            onChange={(e) => handleRoomSwitch(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full max-w-md rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm font-medium text-[#181614]"
          >
            {rooms.map((room, idx) => (
              <option key={room.id} value={room.id}>
                R.{String(idx + 1).padStart(2, '0')} · {room.title} (
                {artworks.filter((a) => a.roomId === room.id).length} karya)
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="tabular-nums rounded-[6px] border border-[#8c8375] bg-[#f5f1e8] px-3 py-2 text-xs font-semibold text-[#181614]">
            {roomArtworks.length} / {MAX_ARTWORKS_PER_ROOM} karya
          </span>
          <Link
            href={`/?room=${currentRoom.slug}`}
            className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#7b5410] bg-[#f5f1e8] px-4 py-2 text-xs font-semibold text-[#7b5410] hover:bg-[#7b5410] hover:text-[#f5f1e8]"
          >
            Lihat Ruangan di Museum 3D
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(280px,0.82fr)_minmax(0,1.38fr)]">
        {/* Left: Artwork List in Selected Room */}
        <section
          aria-label="Daftar karya di ruangan terpilih"
          className="min-w-0 rounded-[2px] border border-[#8c8375] bg-[#eae3d5] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#8c8375]/45 pb-4">
            <h2 className="font-display text-xl font-semibold text-[#181614]">
              Pajangan Dinding
            </h2>
            <button
              type="button"
              onClick={startNewArtwork}
              disabled={atRoomCapacity}
              className="inline-flex min-h-[44px] items-center rounded-[6px] bg-[#181614] px-3.5 py-2 text-xs font-semibold text-[#f5f1e8] hover:bg-[#322d27] disabled:opacity-50"
            >
              Tambah Karya
            </button>
          </div>

          {atRoomCapacity && (
            <p className="mt-3 rounded-[6px] border border-[#8c8375] bg-[#f5f1e8] px-3 py-2 text-xs text-[#524b42]">
              Ruangan ini sudah mencapai batas {MAX_ARTWORKS_PER_ROOM} karya. Ganti salah satu karya atau buat ruangan baru.
            </p>
          )}

          {roomArtworks.length === 0 ? (
            <div className="mt-4 rounded-[6px] border border-dashed border-[#8c8375] bg-[#f5f1e8] p-5 text-center">
              <p className="text-sm font-medium text-[#181614]">
                Ruangan ini masih kosong.
              </p>
              <p className="mt-1 text-xs text-[#524b42]">
                Unggah foto pertama melalui formulir di samping untuk langsung menggantungnya di dinding 3D.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {roomArtworks.map((art, index) => {
                const isSelected = selectedArtworkId === art.id;
                return (
                  <li
                    key={art.id}
                    className={`rounded-[6px] border transition-colors ${
                      isSelected
                        ? 'border-[#7b5410] bg-[#f5f1e8]'
                        : 'border-[#8c8375]/60 bg-[#f5f1e8]/65 hover:border-[#181614]'
                    }`}
                  >
                    <div className="flex items-center gap-3 p-2.5">
                      <button
                        type="button"
                        onClick={() => selectArtwork(art)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={art.imageUrl}
                          alt={art.title}
                          width={56}
                          height={56}
                          className="h-14 w-14 shrink-0 rounded-[2px] border border-[#8c8375]/60 object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="tabular-nums font-semibold text-[#7b5410]">
                              #{index + 1}
                            </span>
                            {art.isSample && (
                              <span className="rounded-[2px] border border-[#8c8375] bg-[#eae3d5] px-1.5 py-0.5 font-medium text-[#524b42]">
                                Contoh Pameran
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate font-display text-sm font-semibold text-[#181614]">
                            {art.title}
                          </p>
                          <p className="truncate text-xs text-[#524b42]">
                            {art.year} · {art.displayScale}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => handleReorder(index, -1)}
                          disabled={index === 0}
                          aria-label={`Pindahkan ${art.title} ke atas`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#8c8375] bg-[#eae3d5] text-[#181614] hover:border-[#7b5410] disabled:opacity-35"
                        >
                          <ArrowUpIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReorder(index, 1)}
                          disabled={index === roomArtworks.length - 1}
                          aria-label={`Pindahkan ${art.title} ke bawah`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#8c8375] bg-[#eae3d5] text-[#181614] hover:border-[#7b5410] disabled:opacity-35"
                        >
                          <ArrowDownIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right: Upload, Frame Curation & Story Plaque Editor */}
        <section
          aria-label="Editor foto dan plakat cerita karya"
          className="min-w-0 rounded-[2px] border border-[#8c8375] bg-white p-5 sm:p-7"
        >
          <div className="border-b border-[#8c8375]/40 pb-4">
            <p className="text-xs font-semibold text-[#7b5410]">
              {selectedArtwork ? 'Sunting Karya & Plakat Cerita' : 'Pasang Karya Baru'}
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[#181614]">
              {selectedArtwork ? selectedArtwork.title : `Karya Baru di ${currentRoom.title}`}
            </h2>
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-5">
            {error && (
              <p
                role="alert"
                className="rounded-[6px] border border-[#a32620] bg-[#f5f1e8] px-4 py-3 text-sm font-medium text-[#a32620]"
              >
                {error}
              </p>
            )}

            {/* Photo Upload Dropzone & Preview */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`rounded-[6px] border-2 border-dashed p-4 transition-colors ${
                dragActive
                  ? 'border-[#7b5410] bg-[#eae3d5]'
                  : 'border-[#8c8375] bg-[#f5f1e8]'
              }`}
            >
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                {draft.imageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={draft.imageUrl}
                    alt={draft.title || 'Pratinjau foto karya'}
                    width={160}
                    height={120}
                    style={{ aspectRatio: `${draft.aspectRatio}` }}
                    className="max-h-36 w-auto max-w-[180px] rounded-[2px] border border-[#8c8375] bg-[#141311] object-contain"
                  />
                ) : (
                  <div className="flex h-28 w-36 items-center justify-center rounded-[2px] border border-[#8c8375] bg-[#eae3d5] text-xs text-[#524b42]">
                    Belum ada foto
                  </div>
                )}

                <div className="flex-1">
                  <p className="text-sm font-semibold text-[#181614]">
                    {draft.imageUrl ? 'Ganti Foto Karya' : 'Unggah Foto Jepretan'}
                  </p>
                  <p className="mt-1 text-xs text-[#524b42]">
                    Seret berkas foto ke kotak ini atau pilih dari komputer. Format JPEG, PNG, WebP, atau AVIF (maksimal 10 MB). Rasio bingkai 3D menyesuaikan foto secara otomatis.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <input
                      ref={fileInputRef}
                      id="artwork-file-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                    <label
                      htmlFor="artwork-file-input"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[#181614] bg-white px-4 py-2 text-xs font-semibold text-[#181614] hover:bg-[#181614] hover:text-[#f5f1e8]"
                    >
                      <UploadIcon className="h-4 w-4" />
                      <span>{uploading ? 'Mengunggah foto...' : 'Pilih Berkas Foto'}</span>
                    </label>
                    {draft.imageUrl && (
                      <span className="tabular-nums text-xs text-[#524b42]">
                        Rasio terukur: {draft.aspectRatio.toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Wall Curation Controls */}
            <div className="grid grid-cols-1 gap-4 rounded-[6px] border border-[#8c8375]/45 bg-[#f5f1e8] p-4 sm:grid-cols-2">
              <div>
                <label htmlFor="art-scale" className="block text-xs font-semibold text-[#181614]">
                  Skala Pajangan di Dinding 3D
                </label>
                <select
                  id="art-scale"
                  value={draft.displayScale}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      displayScale: e.target.value as DisplayScale,
                    }))
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-sm text-[#181614]"
                >
                  {SCALE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="art-placement" className="block text-xs font-semibold text-[#181614]">
                  Posisi Dinding
                </label>
                <select
                  id="art-placement"
                  value={draft.wallPlacement}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      wallPlacement: e.target.value as WallPlacement,
                    }))
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-sm text-[#181614]"
                >
                  {PLACEMENT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0 sm:col-span-2">
                <label htmlFor="art-frame" className="block text-xs font-semibold text-[#181614]">
                  Gaya Bingkai 3D
                </label>
                <select
                  id="art-frame"
                  value={draft.frameStyle}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      frameStyle: e.target.value as FrameStyle,
                    }))
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-sm text-[#181614]"
                >
                  {FRAME_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-[#524b42]">
                  {FRAME_OPTIONS.find((f) => f.id === draft.frameStyle)?.desc}
                </p>
              </div>
            </div>

            {/* Title, Year & Location */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="art-title" className="block text-sm font-semibold text-[#181614]">
                  Judul Karya
                </label>
                <input
                  id="art-title"
                  type="text"
                  required
                  value={draft.title}
                  onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  placeholder="Misalnya: Kabut Pagi di Lembah Dieng"
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614]"
                />
              </div>

              <div>
                <label htmlFor="art-year" className="block text-sm font-semibold text-[#181614]">
                  Tahun / Waktu
                </label>
                <input
                  id="art-year"
                  type="text"
                  required
                  value={draft.year}
                  onChange={(e) => setDraft((d) => ({ ...d, year: e.target.value }))}
                  placeholder="2026"
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="art-location" className="block text-sm font-semibold text-[#181614]">
                Lokasi Pemotretan
              </label>
              <input
                id="art-location"
                type="text"
                required
                value={draft.location}
                onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value }))}
                placeholder="Misalnya: Bandung, Jawa Barat"
                className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614]"
              />
            </div>

            <div>
              <label htmlFor="art-teaser" className="block text-sm font-semibold text-[#181614]">
                Kalimat Pembuka Plakat (tampil saat pengunjung melintas)
              </label>
              <input
                id="art-teaser"
                type="text"
                required
                value={draft.plaqueTeaser}
                onChange={(e) => setDraft((d) => ({ ...d, plaqueTeaser: e.target.value }))}
                placeholder="Satu kalimat singkat yang memancing rasa ingin tahu pengunjung."
                className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614]"
              />
            </div>

            <div>
              <label htmlFor="art-story" className="block text-sm font-semibold text-[#181614]">
                Cerita atau Sejarah di Balik Foto
              </label>
              <textarea
                id="art-story"
                rows={4}
                required
                value={draft.story}
                onChange={(e) => setDraft((d) => ({ ...d, story: e.target.value }))}
                placeholder="Ceritakan konteks momen, perasaan, dan sejarah di balik jepretan ini..."
                className="mt-1.5 w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2.5 text-sm text-[#181614]"
              />
            </div>

            <div>
              <label htmlFor="art-behind" className="block text-sm font-semibold text-[#181614]">
                Catatan Balik Layar (Opsional, dapat dibuka pengunjung di plakat)
              </label>
              <textarea
                id="art-behind"
                rows={2}
                value={draft.behindTheShot}
                onChange={(e) => setDraft((d) => ({ ...d, behindTheShot: e.target.value }))}
                placeholder="Cerita kecil soal teknik, kesabaran menunggu cahaya, atau kejadian unik saat memotret..."
                className="mt-1.5 w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2.5 text-sm text-[#181614]"
              />
            </div>

            {/* Optional EXIF Camera Info */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="art-camera" className="block text-xs font-semibold text-[#524b42]">
                  Kamera (Opsional)
                </label>
                <input
                  id="art-camera"
                  type="text"
                  value={draft.camera}
                  onChange={(e) => setDraft((d) => ({ ...d, camera: e.target.value }))}
                  placeholder="Misalnya: Fujifilm X-T5"
                  className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-xs text-[#181614]"
                />
              </div>
              <div>
                <label htmlFor="art-lens" className="block text-xs font-semibold text-[#524b42]">
                  Lensa (Opsional)
                </label>
                <input
                  id="art-lens"
                  type="text"
                  value={draft.lens}
                  onChange={(e) => setDraft((d) => ({ ...d, lens: e.target.value }))}
                  placeholder="Misalnya: 35mm f/1.4"
                  className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-xs text-[#181614]"
                />
              </div>
              <div>
                <label htmlFor="art-settings" className="block text-xs font-semibold text-[#524b42]">
                  Eksposur (Opsional)
                </label>
                <input
                  id="art-settings"
                  type="text"
                  value={draft.settings}
                  onChange={(e) => setDraft((d) => ({ ...d, settings: e.target.value }))}
                  placeholder="f/2.0, 1/250s, ISO 200"
                  className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-xs text-[#181614]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#8c8375]/40 pt-5">
              <button
                type="submit"
                disabled={saving || uploading}
                className="inline-flex min-h-[46px] items-center rounded-[6px] bg-[#181614] px-5 py-2.5 text-sm font-semibold text-[#f5f1e8] hover:bg-[#322d27] disabled:opacity-60"
              >
                {saving
                  ? 'Menyimpan...'
                  : selectedArtwork
                    ? 'Simpan Perubahan Karya'
                    : 'Pasang Karya ke Ruangan'}
              </button>

              {selectedArtwork && (
                <div>
                  {confirmDeleteId === selectedArtwork.id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[#a32620]">
                        Turunkan karya ini?
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(selectedArtwork)}
                        disabled={saving}
                        className="min-h-[44px] rounded-[6px] bg-[#a32620] px-3.5 py-2 text-xs font-semibold text-[#f5f1e8]"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[44px] rounded-[6px] border border-[#8c8375] px-3 py-2 text-xs font-medium text-[#181614]"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedArtwork.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#a32620]/60 px-3.5 py-2 text-xs font-semibold text-[#a32620] hover:bg-[#a32620] hover:text-[#f5f1e8]"
                    >
                      <TrashIcon className="h-4 w-4" />
                      <span>Hapus Karya</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

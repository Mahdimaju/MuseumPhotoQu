'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ROOM_PRESET_LIST, getRoomPreset } from '@/lib/museum/presets';
import {
  MAX_ROOMS,
  type Artwork,
  type Room,
  type RoomPresetId,
} from '@/lib/museum/types';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  TrashIcon,
} from '@/components/icons/MuseumIcons';

interface RoomStudioPanelProps {
  rooms: Room[];
  artworks: Artwork[];
  onDataChanged: (notice: string) => Promise<void>;
  onOpenRoomArtworks: (roomId: string) => void;
}

interface RoomDraft {
  title: string;
  eraOrSubtitle: string;
  curatorialIntro: string;
  preset: RoomPresetId;
  wallColorOverride: string;
  lightColorOverride: string;
  published: boolean;
}

function emptyDraft(): RoomDraft {
  return {
    title: '',
    eraOrSubtitle: 'Koleksi Pameran',
    curatorialIntro: '',
    preset: 'warm-atrium',
    wallColorOverride: '',
    lightColorOverride: '',
    published: true,
  };
}

function roomToDraft(room: Room): RoomDraft {
  return {
    title: room.title,
    eraOrSubtitle: room.eraOrSubtitle,
    curatorialIntro: room.curatorialIntro,
    preset: room.preset,
    wallColorOverride: room.wallColorOverride ?? '',
    lightColorOverride: room.lightColorOverride ?? '',
    published: room.published,
  };
}

export function RoomStudioPanel({
  rooms,
  artworks,
  onDataChanged,
  onOpenRoomArtworks,
}: RoomStudioPanelProps) {
  const [selectedId, setSelectedId] = useState<string | 'new'>(
    rooms[0]?.id ?? 'new',
  );
  const [draft, setDraft] = useState<RoomDraft>(() =>
    rooms[0] ? roomToDraft(rooms[0]) : emptyDraft(),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selectedRoom =
    selectedId === 'new' ? null : rooms.find((r) => r.id === selectedId) ?? null;

  function selectRoom(room: Room) {
    setSelectedId(room.id);
    setDraft(roomToDraft(room));
    setError('');
    setConfirmDeleteId(null);
  }

  function startNewRoom() {
    setSelectedId('new');
    setDraft(emptyDraft());
    setError('');
    setConfirmDeleteId(null);
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError('');

    const payload = {
      title: draft.title.trim(),
      eraOrSubtitle: draft.eraOrSubtitle.trim(),
      curatorialIntro: draft.curatorialIntro.trim(),
      preset: draft.preset,
      wallColorOverride: draft.wallColorOverride.trim(),
      lightColorOverride: draft.lightColorOverride.trim(),
      published: draft.published,
    };

    try {
      const isCreate = selectedId === 'new' || !selectedRoom;
      const url = isCreate ? '/api/rooms' : `/api/rooms/${selectedRoom.id}`;
      const method = isCreate ? 'POST' : 'PATCH';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan ruangan.');
        setSaving(false);
        return;
      }

      const savedRoom: Room = data.room;
      setSelectedId(savedRoom.id);
      setDraft(roomToDraft(savedRoom));
      await onDataChanged(
        isCreate
          ? `Ruangan "${savedRoom.title}" berhasil dibuat.`
          : `Perubahan pada "${savedRoom.title}" sudah disimpan.`,
      );
    } catch {
      setError('Gagal menghubungi server lokal saat menyimpan ruangan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleReorder(index: number, direction: -1 | 1) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= rooms.length) return;
    const reordered = [...rooms];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    setError('');
    try {
      const res = await fetch('/api/rooms/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: reordered.map((r) => r.id) }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Gagal mengubah urutan ruangan.');
        return;
      }
      await onDataChanged(`Urutan ruangan "${moved.title}" diperbarui.`);
    } catch {
      setError('Gagal menghubungi server saat mengubah urutan.');
    }
  }

  async function handleDelete(room: Room) {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/rooms/${room.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menghapus ruangan.');
        setSaving(false);
        return;
      }
      setConfirmDeleteId(null);
      const remaining = rooms.filter((r) => r.id !== room.id);
      if (remaining[0]) {
        selectRoom(remaining[0]);
      } else {
        startNewRoom();
      }
      await onDataChanged(`Ruangan "${room.title}" dan isinya telah dihapus.`);
    } catch {
      setError('Gagal menghubungi server saat menghapus ruangan.');
    } finally {
      setSaving(false);
    }
  }

  const activePreset = getRoomPreset(draft.preset);
  const atCapacity = rooms.length >= MAX_ROOMS;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.35fr)]">
      {/* Left: Ordered Room Directory */}
      <section
        aria-label="Daftar ruangan pameran"
        className="rounded-[2px] border border-[#8c8375] bg-[#eae3d5] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#8c8375]/45 pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#181614]">
              Urutan Ruangan Tur
            </h2>
            <p className="tabular-nums mt-0.5 text-xs text-[#524b42]">
              {rooms.length} / {MAX_ROOMS} ruangan terpakai
            </p>
          </div>
          <button
            type="button"
            onClick={startNewRoom}
            disabled={atCapacity}
            className="inline-flex min-h-[44px] items-center rounded-[6px] bg-[#181614] px-3.5 py-2 text-xs font-semibold text-[#f5f1e8] hover:bg-[#322d27] disabled:opacity-50"
          >
            Tambah Ruangan
          </button>
        </div>

        {atCapacity && (
          <p className="mt-3 rounded-[6px] border border-[#8c8375] bg-[#f5f1e8] px-3 py-2 text-xs text-[#524b42]">
            Batas maksimal {MAX_ROOMS} ruangan tercapai agar tur 3D dan peta denah tetap ringan dan proporsional.
          </p>
        )}

        {rooms.length === 0 ? (
          <div className="mt-4 rounded-[6px] border border-dashed border-[#8c8375] bg-[#f5f1e8] p-5 text-center">
            <p className="text-sm font-medium text-[#181614]">Belum ada ruangan.</p>
            <p className="mt-1 text-xs text-[#524b42]">
              Isi formulir di samping untuk membangun ruangan pameran pertama.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {rooms.map((room, index) => {
              const preset = getRoomPreset(room.preset);
              const artCount = artworks.filter((a) => a.roomId === room.id).length;
              const isSelected = selectedId === room.id;

              return (
                <li
                  key={room.id}
                  className={`rounded-[6px] border transition-colors ${
                    isSelected
                      ? 'border-[#7b5410] bg-[#f5f1e8]'
                      : 'border-[#8c8375]/60 bg-[#f5f1e8]/65 hover:border-[#181614]'
                  }`}
                >
                  <div className="flex items-stretch justify-between gap-2 p-3">
                    <button
                      type="button"
                      onClick={() => selectRoom(room)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className="inline-block h-3 w-3 shrink-0 rounded-[2px] border border-[#181614]/30"
                          style={{ backgroundColor: room.wallColorOverride || preset.wallColor }}
                          aria-hidden="true"
                        />
                        <span className="tabular-nums font-semibold text-[#7b5410]">
                          R.{String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[#524b42]">
                          {room.published ? 'Tayang' : 'Draf'} · {artCount} karya
                        </span>
                      </div>
                      <p className="mt-1 truncate font-display text-base font-semibold text-[#181614]">
                        {room.title}
                      </p>
                      <p className="truncate text-xs text-[#524b42]">{preset.name}</p>
                    </button>

                    <div className="flex shrink-0 flex-col justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleReorder(index, -1)}
                        disabled={index === 0}
                        aria-label={`Pindahkan ${room.title} ke atas`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#8c8375] bg-[#eae3d5] text-[#181614] hover:border-[#7b5410] disabled:opacity-35"
                      >
                        <ArrowUpIcon className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorder(index, 1)}
                        disabled={index === rooms.length - 1}
                        aria-label={`Pindahkan ${room.title} ke bawah`}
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

      {/* Right: Room Architecture & Atmosphere Editor */}
      <section
        aria-label="Editor arsitektur dan suasana ruangan"
        className="rounded-[2px] border border-[#8c8375] bg-white p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#8c8375]/40 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#7b5410]">
              {selectedRoom ? 'Sunting Ruangan' : 'Ruangan Pameran Baru'}
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[#181614]">
              {selectedRoom ? selectedRoom.title : 'Rancang Suasana Ruangan Baru'}
            </h2>
          </div>

          {selectedRoom && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenRoomArtworks(selectedRoom.id)}
                className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#8c8375] bg-[#f5f1e8] px-3.5 py-2 text-xs font-semibold text-[#181614] hover:border-[#7b5410] hover:text-[#7b5410]"
              >
                Kelola Karya Ruangan Ini
              </button>
              <Link
                href={`/?room=${selectedRoom.slug}`}
                className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#7b5410] bg-[#f5f1e8] px-3.5 py-2 text-xs font-semibold text-[#7b5410] hover:bg-[#7b5410] hover:text-[#f5f1e8]"
              >
                Lihat di Museum 3D
              </Link>
            </div>
          )}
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="room-title" className="block text-sm font-semibold text-[#181614]">
                Judul Ruangan
              </label>
              <input
                id="room-title"
                type="text"
                required
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="Misalnya: Ruang Laut & Ombak"
                className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614]"
              />
            </div>

            <div>
              <label htmlFor="room-era" className="block text-sm font-semibold text-[#181614]">
                Subjudul atau Sayap Pameran
              </label>
              <input
                id="room-era"
                type="text"
                value={draft.eraOrSubtitle}
                onChange={(e) => setDraft((d) => ({ ...d, eraOrSubtitle: e.target.value }))}
                placeholder="Misalnya: Sayap Timur, 2025"
                className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="room-intro" className="block text-sm font-semibold text-[#181614]">
              Narasi Pengantar Ruangan
            </label>
            <textarea
              id="room-intro"
              rows={3}
              required
              value={draft.curatorialIntro}
              onChange={(e) => setDraft((d) => ({ ...d, curatorialIntro: e.target.value }))}
              placeholder="Ceritakan suasana dan kisah besar yang menyatukan foto-foto di ruangan ini..."
              className="mt-1.5 w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2.5 text-sm text-[#181614]"
            />
          </div>

          {/* 5 Architectural Room Preset Picker */}
          <fieldset>
            <legend className="text-sm font-semibold text-[#181614]">
              Preset Arsitektur &amp; Tata Letak Ruang 3D
            </legend>
            <p className="mt-0.5 text-xs text-[#524b42]">
              Setiap preset mengubah bentuk langit-langit, pola gantung karya, pencahayaan, dan laju kamera di museum 3D.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ROOM_PRESET_LIST.map((preset) => {
                const chosen = draft.preset === preset.id;
                return (
                  <label
                    key={preset.id}
                    className={`flex items-start gap-3 rounded-[6px] border p-3.5 transition-colors ${
                      chosen
                        ? 'border-[#7b5410] bg-[#f5f1e8]'
                        : 'border-[#8c8375]/65 bg-white hover:border-[#181614]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="room-preset"
                      value={preset.id}
                      checked={chosen}
                      onChange={() => setDraft((d) => ({ ...d, preset: preset.id }))}
                      className="mt-1 h-4 w-4 accent-[#7b5410]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-3.5 w-3.5 rounded-[2px] border border-[#181614]/30"
                          style={{ backgroundColor: preset.wallColor }}
                          aria-hidden="true"
                        />
                        <span
                          className="inline-block h-3.5 w-3.5 rounded-[2px] border border-[#181614]/30"
                          style={{ backgroundColor: preset.spotColor }}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-semibold text-[#181614]">
                          {preset.name}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#524b42]">
                        {preset.tagline}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* Optional Wall & Light Color Override */}
          <div className="grid grid-cols-1 gap-4 rounded-[6px] border border-[#8c8375]/45 bg-[#f5f1e8] p-4 sm:grid-cols-2">
            <div>
              <label htmlFor="room-wall-color" className="block text-xs font-semibold text-[#181614]">
                Warna Dinding Kustom (Opsional)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="room-wall-color"
                  type="color"
                  value={draft.wallColorOverride || activePreset.wallColor}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, wallColorOverride: e.target.value }))
                  }
                  className="h-11 w-14 rounded border border-[#8c8375] bg-white p-1"
                />
                <span className="tabular-nums text-xs text-[#524b42]">
                  {draft.wallColorOverride || `Bawaan (${activePreset.wallColor})`}
                </span>
                {draft.wallColorOverride && (
                  <button
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, wallColorOverride: '' }))}
                    className="ml-auto text-xs font-semibold text-[#7b5410] underline"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="room-light-color" className="block text-xs font-semibold text-[#181614]">
                Warna Cahaya Sorot Kustom (Opsional)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="room-light-color"
                  type="color"
                  value={draft.lightColorOverride || activePreset.spotColor}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, lightColorOverride: e.target.value }))
                  }
                  className="h-11 w-14 rounded border border-[#8c8375] bg-white p-1"
                />
                <span className="tabular-nums text-xs text-[#524b42]">
                  {draft.lightColorOverride || `Bawaan (${activePreset.spotColor})`}
                </span>
                {draft.lightColorOverride && (
                  <button
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, lightColorOverride: '' }))}
                    className="ml-auto text-xs font-semibold text-[#7b5410] underline"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          <label className="flex min-h-[44px] items-center gap-3 text-sm font-medium text-[#181614]">
            <input
              type="checkbox"
              checked={draft.published}
              onChange={(e) => setDraft((d) => ({ ...d, published: e.target.checked }))}
              className="h-4 w-4 accent-[#7b5410]"
            />
            <span>Publikasikan ruangan ini di museum pengunjung</span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#8c8375]/40 pt-5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[46px] items-center rounded-[6px] bg-[#181614] px-5 py-2.5 text-sm font-semibold text-[#f5f1e8] hover:bg-[#322d27] disabled:opacity-60"
            >
              {saving
                ? 'Menyimpan...'
                : selectedRoom
                  ? 'Simpan Perubahan Ruangan'
                  : 'Buat Ruangan Pameran'}
            </button>

            {selectedRoom && (
              <div>
                {confirmDeleteId === selectedRoom.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#a32620]">
                      Hapus beserta semua karyanya?
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(selectedRoom)}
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
                    onClick={() => setConfirmDeleteId(selectedRoom.id)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#a32620]/60 px-3.5 py-2 text-xs font-semibold text-[#a32620] hover:bg-[#a32620] hover:text-[#f5f1e8]"
                  >
                    <TrashIcon className="h-4 w-4" />
                    <span>Hapus Ruangan</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { getRoomPreset } from '@/lib/museum/presets';
import type { Artwork, ExhibitionPayload } from '@/lib/museum/types';
import { CuratorDeskSection } from './CuratorDeskSection';

interface ExhibitionReader2DProps {
  exhibition: ExhibitionPayload;
  fallbackReason?: 'webgl' | 'reduced-motion' | null;
  onSelectArtwork: (artwork: Artwork) => void;
  onSwitchTo3D: () => void;
}

export function ExhibitionReader2D({
  exhibition,
  fallbackReason,
  onSelectArtwork,
  onSwitchTo3D,
}: ExhibitionReader2DProps) {
  const { settings, rooms } = exhibition;
  const heroArtwork = rooms[0]?.artworks[0] ?? null;

  return (
    <main id="main-content" tabIndex={-1} className="min-h-dvh bg-[#141311] pt-16 text-[#f5f1e8]">
      {/* Opening Curatorial Hero */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        {fallbackReason && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-4 py-3 text-xs text-[#c9c2b5] sm:text-sm">
            <p>
              {fallbackReason === 'webgl'
                ? 'Perangkat ini sedang tidak menjalankan WebGL 3D, jadi pameran ditampilkan dalam Mode Baca 2D.'
                : 'Mode Baca 2D diaktifkan otomatis mengikuti preferensi pengurangan animasi perangkat kamu.'}
            </p>
            {fallbackReason === 'reduced-motion' && (
              <button
                type="button"
                onClick={onSwitchTo3D}
                className="min-h-[44px] rounded-[6px] border border-[#d4a853] px-3.5 py-2 text-xs font-semibold text-[#d4a853] hover:bg-[#d4a853] hover:text-[#141311]"
              >
                Tetap Buka Mode 3D
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div>
            <div className="flex items-center gap-3 text-xs font-semibold text-[#d4a853]">
              <span className="archival-rule" aria-hidden="true" />
              <span className="tabular-nums">
                Katalog Pameran · {rooms.length} Ruangan
              </span>
            </div>
            <h1 className="mt-4 font-display text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.12] font-medium text-[#f5f1e8]">
              {settings.foyerHeadline}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#c9c2b5]">
              {settings.foyerSubtitle}
            </p>

            {/* Quick room anchors */}
            {rooms.length > 0 && (
              <nav aria-label="Daftar ruangan pameran" className="mt-6 flex flex-wrap gap-2">
                {rooms.map((room, idx) => (
                  <a
                    key={room.id}
                    href={`#room-${room.slug}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[#7b7468]/75 bg-[#1e1c19] px-3.5 py-2 text-xs font-medium text-[#f5f1e8] hover:border-[#d4a853] hover:text-[#d4a853] sm:text-sm"
                  >
                    <span className="tabular-nums text-[#d4a853]">
                      R.{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>{room.title}</span>
                  </a>
                ))}
                <a
                  href="#meja-kurator"
                  className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#d4a853] bg-[#d4a853] px-4 py-2 text-xs font-semibold text-[#141311] hover:bg-[#e1b968] sm:text-sm"
                >
                  Hubungi Fotografer
                </a>
              </nav>
            )}
          </div>

          {heroArtwork && (
            <div className="overflow-hidden rounded-[2px] border border-[#7b7468]/60 bg-[#1e1c19] p-3">
              {/* Hero image with fetchPriority="high" and explicit dimensions (Antislop R-40) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={heroArtwork.imageUrl}
                alt={`${heroArtwork.title}, ${heroArtwork.location}`}
                width={Math.round(900 * heroArtwork.aspectRatio)}
                height={900}
                fetchPriority="high"
                style={{ aspectRatio: `${heroArtwork.aspectRatio}` }}
                className="max-h-[420px] w-full object-cover"
              />
              <p className="mt-2.5 flex items-center justify-between text-xs text-[#c9c2b5]">
                <span>{heroArtwork.title}</span>
                <span className="tabular-nums">{heroArtwork.year}</span>
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Empty Museum State */}
      {rooms.length === 0 ? (
        <section className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
          <div className="rounded-[6px] border border-[#7b7468] bg-[#1e1c19] p-8">
            <h2 className="font-display text-2xl font-medium text-[#f5f1e8]">
              Belum Ada Ruangan yang Dipublikasikan
            </h2>
            <p className="mt-2 text-sm text-[#c9c2b5]">
              Buka Panel Kurator untuk menambahkan atau mempublikasikan ruangan pameran pertama kamu.
            </p>
            <Link
              href="/curator"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-[6px] bg-[#d4a853] px-5 py-2.5 text-sm font-semibold text-[#141311] hover:bg-[#e1b968]"
            >
              Buka Panel Kurator
            </Link>
          </div>
        </section>
      ) : (
        <div className="space-y-16 pb-16 sm:space-y-24">
          {rooms.map((room, roomIdx) => {
            const preset = getRoomPreset(room.preset);
            const wallAccent = room.wallColorOverride || preset.wallColor;
            const lightAccent = room.lightColorOverride || preset.spotColor;
            const roomCode = `R.${String(roomIdx + 1).padStart(2, '0')}`;

            return (
              <section
                key={room.id}
                id={`room-${room.slug}`}
                aria-labelledby={`heading-${room.id}`}
                className="scroll-mt-20 border-t border-[#7b7468]/40 pt-12 sm:pt-16"
              >
                <div className="mx-auto max-w-6xl px-4 sm:px-6">
                  {/* Bespoke Room Header Banner */}
                  <div className="grid grid-cols-1 gap-6 border-b border-[#7b7468]/35 pb-8 lg:grid-cols-[minmax(0,0.45fr)_minmax(0,0.55fr)]">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-block h-3.5 w-3.5 rounded-[2px] border border-[#f5f1e8]/40"
                          style={{ backgroundColor: wallAccent }}
                          aria-hidden="true"
                        />
                        <span
                          className="inline-block h-3.5 w-3.5 rounded-[2px] border border-[#f5f1e8]/40"
                          style={{ backgroundColor: lightAccent }}
                          aria-hidden="true"
                        />
                        <span className="tabular-nums text-xs font-semibold text-[#d4a853]">
                          {roomCode} · {preset.name}
                        </span>
                      </div>
                      <h2
                        id={`heading-${room.id}`}
                        className="mt-2 font-display text-[clamp(1.75rem,3.5vw,2.65rem)] font-medium text-[#f5f1e8]"
                      >
                        {room.title}
                      </h2>
                      <p className="mt-1 text-sm text-[#c9c2b5]">{room.eraOrSubtitle}</p>
                    </div>
                    <p className="self-end text-sm leading-relaxed text-[#c9c2b5] sm:text-base">
                      {room.curatorialIntro}
                    </p>
                  </div>

                  {/* Varied Editorial Artwork Composition (not uniform grid) */}
                  {room.artworks.length === 0 ? (
                    <p className="mt-8 rounded-[6px] border border-[#7b7468]/50 bg-[#1e1c19] p-6 text-sm text-[#c9c2b5]">
                      Ruangan ini belum memiliki karya yang dipasang. Tambahkan foto melalui Panel Kurator.
                    </p>
                  ) : (
                    <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-12">
                      {room.artworks.map((artwork, artIdx) => {
                        const artCode = `K.${String(roomIdx + 1).padStart(2, '0')}-${String(artIdx + 1).padStart(2, '0')}`;
                        const spanClass =
                          artwork.displayScale === 'centerpiece'
                            ? 'md:col-span-8'
                            : artwork.displayScale === 'intimate'
                              ? 'md:col-span-4'
                              : 'md:col-span-6';

                        return (
                          <article key={artwork.id} className={`${spanClass} flex flex-col`}>
                            <button
                              type="button"
                              onClick={() => onSelectArtwork(artwork)}
                              className="group flex h-full flex-col overflow-hidden rounded-[2px] border border-[#7b7468]/55 bg-[#1e1c19] p-3.5 text-left transition-colors hover:border-[#d4a853]"
                            >
                              <div className="w-full overflow-hidden bg-[#141311]">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={artwork.imageUrl}
                                  alt={`${artwork.title}, ${artwork.location} (${artwork.year})`}
                                  width={Math.round(800 * artwork.aspectRatio)}
                                  height={800}
                                  loading={roomIdx === 0 && artIdx === 0 ? 'eager' : 'lazy'}
                                  style={{ aspectRatio: `${artwork.aspectRatio}` }}
                                  className="max-h-[460px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                                />
                              </div>

                              <div className="mt-4 flex flex-1 flex-col justify-between">
                                <div>
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="tabular-nums font-semibold text-[#d4a853]">
                                      {artCode}
                                    </span>
                                    <span className="text-[#c9c2b5]">
                                      {artwork.year} · {artwork.location}
                                    </span>
                                  </div>
                                  <h3 className="mt-1.5 font-display text-xl font-medium text-[#f5f1e8] group-hover:text-[#d4a853]">
                                    {artwork.title}
                                  </h3>
                                  <p className="mt-1.5 text-sm leading-relaxed text-[#c9c2b5]">
                                    {artwork.plaqueTeaser}
                                  </p>
                                </div>
                                <span className="mt-4 inline-block text-xs font-semibold text-[#d4a853] underline underline-offset-4">
                                  Baca cerita lengkap
                                </span>
                              </div>
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <CuratorDeskSection settings={settings} variant="embedded" />

      <footer className="border-t border-[#7b7468]/35 bg-[#141311] px-4 py-8 text-xs text-[#c9c2b5] sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <p>
            <span className="font-display text-sm text-[#f5f1e8]">{settings.museumName}</span>{' '}
            · {settings.photographerName}
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onSwitchTo3D}
              className="min-h-[44px] text-xs font-medium text-[#d4a853] underline underline-offset-4"
            >
              Masuk Mode Museum 3D
            </button>
            <Link
              href="/curator"
              className="inline-flex min-h-[44px] items-center text-xs font-medium text-[#f5f1e8] underline underline-offset-4"
            >
              Panel Kurator
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

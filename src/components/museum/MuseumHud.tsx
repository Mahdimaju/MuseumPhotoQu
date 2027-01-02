'use client';

import Link from 'next/link';
import type { Artwork, PublicMuseumSettings } from '@/lib/museum/types';
import type {
  ArtworkPlacement3D,
  MuseumWorldLayout,
  RoomLayout3D,
} from '@/lib/three/museum-layout';
import {
  ArrowNextIcon,
  ArrowPrevIcon,
  Cube3DIcon,
  FloorPlanIcon,
  PauseIcon,
  PlayIcon,
  ReaderModeIcon,
} from '@/components/icons/MuseumIcons';

interface MuseumHudProps {
  settings: PublicMuseumSettings;
  layout: MuseumWorldLayout;
  progress: number;
  activeRoom: RoomLayout3D | null;
  activeArtworkPlacement: ArtworkPlacement3D | null;
  atFoyer: boolean;
  atCuratorDesk: boolean;
  mode: '3d' | '2d';
  ambientPaused: boolean;
  onStartTour: () => void;
  onStepStop: (direction: 1 | -1) => void;
  onOpenFloorPlan: () => void;
  onToggleMode: () => void;
  onToggleAmbient: () => void;
  onInspectArtwork: (artwork: Artwork) => void;
}

export function MuseumHud({
  settings,
  layout,
  progress,
  activeRoom,
  activeArtworkPlacement,
  atFoyer,
  atCuratorDesk,
  mode,
  ambientPaused,
  onStartTour,
  onStepStop,
  onOpenFloorPlan,
  onToggleMode,
  onToggleAmbient,
  onInspectArtwork,
}: MuseumHudProps) {
  const roomCount = layout.rooms.length;
  const locationLabel = atFoyer
    ? 'Foyer Utama'
    : atCuratorDesk
      ? 'Meja Kurator & Kontak'
      : activeRoom
        ? `${activeRoom.catalogCode} · ${activeRoom.room.title}`
        : 'Lorong Transisi';

  return (
    <>
      {/* Top Museum Bar (solid high-contrast obsidian scrim over 3D world) */}
      <header className="fixed inset-x-0 top-0 z-30 border-b border-[#7b7468]/45 bg-[#141311]/95 text-[#f5f1e8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-2.5">
          {/* Brand Wordmark + Live Location */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={() => onStepStop(-1)}
              className="group flex min-h-[44px] min-w-0 max-w-full items-center gap-2.5 text-left sm:shrink-0"
              aria-label={`${settings.museumName}, kembali ke awal pameran`}
            >
              <span
                className="hidden h-5 w-[2px] shrink-0 bg-[#d4a853] sm:inline-block"
                aria-hidden="true"
              />
              <span className="truncate font-display text-base font-semibold tracking-tight text-[#f5f1e8] sm:text-xl">
                {settings.museumName}
              </span>
            </button>

            <div className="hidden h-4 w-px shrink-0 bg-[#7b7468]/60 lg:block" aria-hidden="true" />
            <div className="hidden min-w-0 lg:block">
              <p className="truncate text-xs font-medium text-[#c9c2b5]">
                {locationLabel}
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <nav
            aria-label="Navigasi museum"
            className="flex shrink-0 items-center gap-1.5 sm:gap-2"
          >
            {mode === '3d' && (
              <>
                {/* On mobile (< sm), Denah lives in the bottom thumb bar so the top bar stays uncluttered */}
                <button
                  type="button"
                  onClick={onOpenFloorPlan}
                  className="hidden min-h-[44px] items-center gap-2 whitespace-nowrap rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-3 py-2 text-xs font-medium text-[#f5f1e8] transition-colors hover:border-[#d4a853] hover:text-[#d4a853] active:bg-[#2a2723] sm:inline-flex sm:text-sm"
                >
                  <FloorPlanIcon className="h-4 w-4" />
                  <span>Denah</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAmbient}
                  aria-pressed={ambientPaused}
                  aria-label={ambientPaused ? 'Lanjutkan gerak partikel ambien' : 'Jeda gerak partikel ambien'}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#7b7468]/80 bg-[#1e1c19] px-2.5 py-2 text-xs font-medium text-[#c9c2b5] transition-colors hover:border-[#f5f1e8] hover:text-[#f5f1e8] active:bg-[#2a2723] sm:px-3"
                >
                  {ambientPaused ? <PlayIcon className="h-3.5 w-3.5" /> : <PauseIcon className="h-3.5 w-3.5" />}
                  <span className="hidden lg:inline">
                    {ambientPaused ? 'Putar Ambien' : 'Jeda Ambien'}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onToggleMode}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-2.5 py-2 text-xs font-medium text-[#f5f1e8] transition-colors hover:border-[#d4a853] hover:text-[#d4a853] active:bg-[#2a2723] sm:gap-2 sm:px-3 sm:text-sm"
            >
              {mode === '3d' ? (
                <>
                  <ReaderModeIcon className="h-4 w-4" />
                  <span className="hidden sm:inline">Mode Baca 2D</span>
                  <span className="sm:hidden">2D</span>
                </>
              ) : (
                <>
                  <Cube3DIcon className="h-4 w-4" />
                  <span className="hidden sm:inline">Kembali ke 3D</span>
                  <span className="sm:hidden">3D</span>
                </>
              )}
            </button>

            <Link
              href="/curator"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-[6px] border border-[#7b7468]/70 px-2.5 py-2 text-xs font-medium text-[#c9c2b5] transition-colors hover:border-[#f5f1e8] hover:text-[#f5f1e8] active:bg-[#1e1c19] sm:px-3 sm:text-sm"
            >
              Kurator
            </Link>
          </nav>
        </div>

        {/* Continuous tour progress hairline */}
        {mode === '3d' && (
          <div className="h-[2px] w-full bg-[#2a2621]" aria-hidden="true">
            <div
              className="h-full bg-[#d4a853] transition-[width] duration-150"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        )}
      </header>

      {/* Foyer Opening Exhibition Statement (shown at t ~ 0 in 3D mode) */}
      {mode === '3d' && atFoyer && (
        <section
          aria-label="Pembukaan pameran museum"
          className="pointer-events-none fixed inset-x-0 bottom-20 z-20 mx-auto max-w-3xl px-4 sm:bottom-12 sm:px-6"
        >
          <div className="pointer-events-auto max-h-[calc(100dvh-9.5rem)] overflow-y-auto rounded-[2px] border border-[#7b7468]/65 bg-[#141311]/94 p-5 shadow-2xl sm:p-8">
            <div className="mb-3 flex items-center gap-3 text-xs font-medium text-[#d4a853]">
              <span className="archival-rule" aria-hidden="true" />
              <span className="tabular-nums">
                {roomCount > 0
                  ? `${roomCount} Ruangan Pameran · ${layout.totalArtworks} Karya`
                  : 'Pameran Sedang Disiapkan'}
              </span>
            </div>
            <h1 className="font-display text-[clamp(1.65rem,3.6vw,2.75rem)] leading-[1.15] font-medium text-[#f5f1e8]">
              {settings.foyerHeadline}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#c9c2b5] sm:text-base">
              {settings.foyerSubtitle}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartTour}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-[#d4a853] px-5 py-2.5 text-sm font-semibold text-[#141311] transition-colors hover:bg-[#e1b968] active:bg-[#c1953f]"
              >
                Mulai Tur Museum
              </button>
              <button
                type="button"
                onClick={onOpenFloorPlan}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-4 py-2.5 text-sm font-medium text-[#f5f1e8] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
              >
                <FloorPlanIcon className="h-4 w-4" />
                Lihat Denah Ruangan
              </button>
              <p className="text-xs text-[#c9c2b5]">
                Gulir layar atau tekan panah bawah untuk melangkah masuk.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Room Entrance Intro Card (shown inside room when not focusing a specific artwork) */}
      {mode === '3d' && !atFoyer && !atCuratorDesk && activeRoom && !activeArtworkPlacement && (
        <aside
          aria-live="polite"
          className="pointer-events-none fixed bottom-20 left-4 right-4 z-20 max-w-md sm:bottom-8 sm:left-6 sm:right-auto"
        >
          <div className="pointer-events-auto rounded-[2px] border border-[#7b7468]/65 bg-[#141311]/92 px-5 py-4 text-[#f5f1e8]">
            <p className="tabular-nums text-xs font-medium text-[#d4a853]">
              {activeRoom.catalogCode} · {activeRoom.preset.name}
            </p>
            <h2 className="mt-1 font-display text-xl font-medium text-[#f5f1e8]">
              {activeRoom.room.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#c9c2b5] sm:text-sm">
              {activeRoom.room.curatorialIntro}
            </p>
          </div>
        </aside>
      )}

      {/* Floating Archival Mini Plaque when dwelling in front of an artwork */}
      {mode === '3d' && activeArtworkPlacement && !atCuratorDesk && (
        <aside
          aria-live="polite"
          className="pointer-events-none fixed bottom-20 left-4 right-4 z-20 max-w-lg sm:bottom-8 sm:left-6 sm:right-auto"
        >
          <div className="pointer-events-auto rounded-[2px] border border-[#d4a853]/70 bg-[#141311]/95 p-4 text-[#f5f1e8] shadow-xl sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs text-[#d4a853]">
              <span className="tabular-nums font-semibold">
                {activeArtworkPlacement.catalogCode}
              </span>
              <span className="text-[#c9c2b5]">
                {activeArtworkPlacement.artwork.year} · {activeArtworkPlacement.artwork.location}
              </span>
            </div>
            <h2 className="mt-1.5 font-display text-xl font-medium text-[#f5f1e8] sm:text-2xl">
              {activeArtworkPlacement.artwork.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#c9c2b5]">
              {activeArtworkPlacement.artwork.plaqueTeaser}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onInspectArtwork(activeArtworkPlacement.artwork)}
                className="inline-flex min-h-[44px] items-center rounded-[6px] bg-[#d4a853] px-4 py-2 text-sm font-semibold text-[#141311] transition-colors hover:bg-[#e1b968] active:bg-[#c1953f]"
              >
                Baca Cerita &amp; Perbesar
              </button>
              <button
                type="button"
                onClick={() => onStepStop(1)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-3.5 py-2 text-sm font-medium text-[#f5f1e8] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
              >
                <span>Karya Berikutnya</span>
                <ArrowNextIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Desktop Right-Bottom Stepper Controls */}
      {mode === '3d' && !atFoyer && (
        <div className="fixed bottom-8 right-6 z-20 hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => onStepStop(-1)}
            aria-label="Langkah sebelumnya"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#7b7468] bg-[#141311]/92 text-[#f5f1e8] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
          >
            <ArrowPrevIcon className="h-4 w-4" />
          </button>
          <span className="tabular-nums rounded-[6px] border border-[#7b7468]/60 bg-[#141311]/92 px-3 py-2.5 text-xs font-medium text-[#c9c2b5]">
            {Math.round(progress * 100)}%
          </span>
          <button
            type="button"
            onClick={() => onStepStop(1)}
            aria-label="Langkah berikutnya"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#7b7468] bg-[#141311]/92 text-[#f5f1e8] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
          >
            <ArrowNextIcon className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (>= 44x44px targets + safe-area inset) */}
      {mode === '3d' && (
        <nav
          aria-label="Kontrol tur ponsel"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[#7b7468]/50 bg-[#141311]/96 px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:hidden"
        >
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onStepStop(-1)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-2 text-xs font-medium text-[#f5f1e8] active:bg-[#2a2723]"
            >
              <ArrowPrevIcon className="h-4 w-4" />
              <span>Mundur</span>
            </button>
            <button
              type="button"
              onClick={onOpenFloorPlan}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[6px] border border-[#d4a853]/75 bg-[#1e1c19] px-2 text-xs font-medium text-[#d4a853] active:bg-[#2a2723]"
            >
              <FloorPlanIcon className="h-4 w-4" />
              <span>Denah</span>
            </button>
            <button
              type="button"
              onClick={() => onStepStop(1)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-2 text-xs font-medium text-[#f5f1e8] active:bg-[#2a2723]"
            >
              <span>Maju</span>
              <ArrowNextIcon className="h-4 w-4" />
            </button>
          </div>
        </nav>
      )}
    </>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import type { Artwork, Room } from '@/lib/museum/types';
import {
  ArrowNextIcon,
  ArrowPrevIcon,
  CloseIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '@/components/icons/MuseumIcons';

interface ArtworkInspectorModalProps {
  artwork: Artwork | null;
  room: Room | null;
  catalogCode: string;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function ArtworkInspectorModal({
  artwork,
  room,
  catalogCode,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
}: ArtworkInspectorModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [zoomedId, setZoomedId] = useState<string | null>(null);
  const [behindShotId, setBehindShotId] = useState<string | null>(null);

  const zoomed = Boolean(artwork && zoomedId === artwork.id);
  const showBehindTheShot = Boolean(artwork && behindShotId === artwork.id);

  // Focus trap + Escape + Left/Right navigation
  useEffect(() => {
    if (!artwork) return;
    const prevActive = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const getFocusables = () =>
      dialog?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
    getFocusables()?.[0]?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowLeft' && hasPrev) {
        e.preventDefault();
        onPrev();
        return;
      }
      if (e.key === 'ArrowRight' && hasNext) {
        e.preventDefault();
        onNext();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = getFocusables();
        if (!focusables || focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      prevActive?.focus();
    };
  }, [artwork, hasPrev, hasNext, onPrev, onNext, onClose]);

  if (!artwork) return null;

  const hasCameraMeta = Boolean(
    artwork.cameraMeta?.camera ||
      artwork.cameraMeta?.lens ||
      artwork.cameraMeta?.settings,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141311]/90 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inspector-artwork-title"
        className="grid max-h-[92dvh] w-full max-w-6xl grid-cols-1 overflow-y-auto rounded-[2px] border border-[#7b7468] bg-[#141311] shadow-2xl lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.9fr)] lg:overflow-hidden"
      >
        {/* Left: High-Resolution Photograph Viewer */}
        <div className="relative flex min-h-[300px] min-w-0 flex-col justify-between overflow-hidden bg-[#0e0d0c] p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="tabular-nums text-xs font-semibold text-[#d4a853]">
              {catalogCode}
              {room ? ` · ${room.title}` : ''}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setZoomedId((prev) => (prev === artwork.id ? null : artwork.id))
                }
                aria-pressed={zoomed}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-3 text-xs font-medium text-[#f5f1e8] hover:border-[#d4a853] hover:text-[#d4a853]"
              >
                {zoomed ? (
                  <>
                    <ZoomOutIcon className="h-4 w-4" />
                    <span>Perkecil</span>
                  </>
                ) : (
                  <>
                    <ZoomInIcon className="h-4 w-4" />
                    <span>Perbesar Detail</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup tampilan karya"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#7b7468] bg-[#1e1c19] text-[#f5f1e8] hover:border-[#d4a853] hover:text-[#d4a853] lg:hidden"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Photo stage */}
          <div className="my-3 flex h-[44dvh] min-h-[220px] flex-1 items-center justify-center overflow-auto rounded-[2px] bg-[#0a0908] p-2 lg:h-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={artwork.imageUrl}
              alt={`${artwork.title}, ${artwork.location} (${artwork.year})`}
              width={Math.round(1000 * artwork.aspectRatio)}
              height={1000}
              style={{
                aspectRatio: `${artwork.aspectRatio}`,
              }}
              className={
                zoomed
                  ? 'h-auto w-[155%] max-w-none rounded-[2px] border border-[#7b7468]/45 object-contain transition-all duration-300'
                  : 'max-h-full w-auto max-w-full rounded-[2px] border border-[#7b7468]/45 object-contain transition-all duration-300'
              }
            />
          </div>

          {/* Prev / Next Artwork Controls */}
          <div className="flex items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-3.5 text-xs font-medium text-[#f5f1e8] hover:border-[#d4a853] hover:text-[#d4a853] disabled:opacity-40 sm:text-sm"
            >
              <ArrowPrevIcon className="h-4 w-4" />
              <span>Karya Sebelumnya</span>
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!hasNext}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-3.5 text-xs font-medium text-[#f5f1e8] hover:border-[#d4a853] hover:text-[#d4a853] disabled:opacity-40 sm:text-sm"
            >
              <span>Karya Berikutnya</span>
              <ArrowNextIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Right: Tactile Archival Parchment Story Plaque */}
        <div className="theme-parchment flex min-w-0 flex-col bg-[#f5f1e8] p-6 text-[#181614] sm:p-8 lg:max-h-[92dvh] lg:overflow-y-auto">
          <div className="flex items-start justify-between gap-3 border-b border-[#8c8375]/45 pb-4">
            <div>
              <p className="tabular-nums text-xs font-semibold text-[#7b5410]">
                Plakat Arsip {catalogCode}
              </p>
              <h2
                id="inspector-artwork-title"
                className="mt-1.5 font-display text-2xl leading-snug font-semibold text-[#181614] sm:text-3xl"
              >
                {artwork.title}
              </h2>
              <p className="mt-1.5 text-sm text-[#524b42]">
                {artwork.year} · {artwork.location}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup plakat cerita"
              className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#8c8375] bg-[#eae3d5] text-[#181614] hover:border-[#7b5410] hover:text-[#7b5410] lg:inline-flex"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          {artwork.isSample && (
            <p className="mt-4 rounded-[2px] border border-[#8c8375]/70 bg-[#eae3d5] px-3 py-2 text-xs text-[#524b42]">
              Slot Contoh Pameran: foto dan teks awal ini dapat langsung kamu ganti dengan hasil jepretan aslimu melalui Panel Kurator.
            </p>
          )}

          {/* Main Curatorial Story */}
          <div className="mt-5 space-y-3.5">
            <h3 className="text-xs font-semibold tracking-wide text-[#7b5410] uppercase">
              Cerita di Balik Jepretan
            </h3>
            {artwork.story.split('\n').map((paragraph, idx) =>
              paragraph.trim().length > 0 ? (
                <p
                  key={idx}
                  className="text-sm leading-relaxed text-[#181614] sm:text-[15px]"
                >
                  {paragraph}
                </p>
              ) : null,
            )}
          </div>

          {/* Interactive Behind-the-Shot Discovery Note */}
          {artwork.behindTheShot && (
            <div className="mt-6 border-t border-[#8c8375]/40 pt-4">
              <button
                type="button"
                onClick={() =>
                  setBehindShotId((prev) => (prev === artwork.id ? null : artwork.id))
                }
                aria-expanded={showBehindTheShot}
                className="flex min-h-[44px] w-full items-center justify-between rounded-[6px] border border-[#8c8375] bg-[#eae3d5] px-4 py-2 text-left text-sm font-semibold text-[#181614] transition-colors hover:border-[#7b5410] hover:text-[#7b5410]"
              >
                <span>
                  {showBehindTheShot
                    ? 'Tutup Catatan Balik Layar'
                    : 'Buka Catatan Balik Layar'}
                </span>
                <span aria-hidden="true">{showBehindTheShot ? '−' : '+'}</span>
              </button>
              {showBehindTheShot && (
                <p className="mt-3 rounded-[2px] border-l-2 border-[#7b5410] bg-[#eae3d5]/65 px-4 py-3 text-sm leading-relaxed text-[#181614]">
                  {artwork.behindTheShot}
                </p>
              )}
            </div>
          )}

          {/* Optional Technical Camera Specs */}
          {hasCameraMeta && (
            <dl className="mt-6 grid grid-cols-1 gap-2.5 border-t border-[#8c8375]/40 pt-5 text-xs sm:grid-cols-3">
              {artwork.cameraMeta?.camera && (
                <div className="rounded-[2px] bg-[#eae3d5] p-3">
                  <dt className="font-medium text-[#524b42]">Kamera</dt>
                  <dd className="mt-0.5 font-semibold text-[#181614]">
                    {artwork.cameraMeta.camera}
                  </dd>
                </div>
              )}
              {artwork.cameraMeta?.lens && (
                <div className="rounded-[2px] bg-[#eae3d5] p-3">
                  <dt className="font-medium text-[#524b42]">Lensa</dt>
                  <dd className="mt-0.5 font-semibold text-[#181614]">
                    {artwork.cameraMeta.lens}
                  </dd>
                </div>
              )}
              {artwork.cameraMeta?.settings && (
                <div className="rounded-[2px] bg-[#eae3d5] p-3">
                  <dt className="font-medium text-[#524b42]">Eksposur</dt>
                  <dd className="tabular-nums mt-0.5 font-semibold text-[#181614]">
                    {artwork.cameraMeta.settings}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </div>
    </div>
  );
}

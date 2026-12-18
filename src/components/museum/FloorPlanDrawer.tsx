'use client';

import { useEffect, useRef } from 'react';
import type { MuseumWorldLayout } from '@/lib/three/museum-layout';
import { CloseIcon } from '@/components/icons/MuseumIcons';

interface FloorPlanDrawerProps {
  open: boolean;
  layout: MuseumWorldLayout;
  progress: number;
  activeRoomId: string | null;
  onJumpToProgress: (t: number) => void;
  onClose: () => void;
}

export function FloorPlanDrawer({
  open,
  layout,
  progress,
  activeRoomId,
  onJumpToProgress,
  onClose,
}: FloorPlanDrawerProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevActive = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const focusables = dialog?.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusables?.[0]?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && focusables && focusables.length > 0) {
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
  }, [open, onClose]);

  if (!open) return null;

  // Interpolate visitor dot position along SVG floorplan rail
  const pts = layout.floorPlanRailPoints;
  let visitorX = pts[0]?.x ?? 40;
  let visitorY = pts[0]?.y ?? 125;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (progress >= a.t && progress <= b.t) {
      const span = Math.max(1e-5, b.t - a.t);
      const frac = (progress - a.t) / span;
      visitorX = a.x + (b.x - a.x) * frac;
      visitorY = a.y + (b.y - a.y) * frac;
      break;
    }
    if (progress > b.t) {
      visitorX = b.x;
      visitorY = b.y;
    }
  }

  const railPolyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#141311]/80 p-0 sm:items-center sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="floorplan-title"
        className="max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-t-[6px] border border-[#7b7468] bg-[#141311] p-5 text-[#f5f1e8] shadow-2xl sm:rounded-[6px] sm:p-7"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#7b7468]/45 pb-4">
          <div>
            <p className="text-xs font-medium text-[#d4a853]">Navigasi Spasial</p>
            <h2 id="floorplan-title" className="mt-1 font-display text-2xl font-medium">
              Denah Ruangan Museum
            </h2>
            <p className="mt-1 text-sm text-[#c9c2b5]">
              Pilih ruangan mana saja untuk langsung meluncur ke ambang pintunya.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup denah museum"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#7b7468] bg-[#1e1c19] text-[#f5f1e8] hover:border-[#d4a853] hover:text-[#d4a853]"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Architectural SVG Floor Plan */}
        <div className="mt-5 rounded-[2px] border border-[#7b7468]/50 bg-[#1e1c19] p-3 sm:p-4">
          <svg
            viewBox="0 0 880 250"
            className="h-auto w-full"
            role="img"
            aria-label="Denah arsitektur jalur ruangan MuseumPhotoQu"
          >
            {/* Rail guide path */}
            <polyline
              points={railPolyline}
              fill="none"
              stroke="#7b7468"
              strokeWidth="2"
              strokeDasharray="5 5"
            />

            {/* Room chambers */}
            {layout.floorPlanNodes.map((node) => {
              const isCurrent =
                (node.kind === 'room' && node.id === activeRoomId) ||
                (node.kind === 'foyer' && progress < (layout.rooms[0]?.tStart ?? 0.5) * 0.55) ||
                (node.kind === 'curator-desk' && progress >= 0.96);

              return (
                <g
                  key={node.id}
                  className="cursor-pointer"
                  onClick={() => {
                    onJumpToProgress(node.tStart);
                    onClose();
                  }}
                >
                  {node.isRotunda ? (
                    <circle
                      cx={node.x + node.width / 2}
                      cy={node.y + node.height / 2}
                      r={Math.min(node.width, node.height) / 2}
                      fill={isCurrent ? '#2b251c' : '#161412'}
                      stroke={isCurrent ? '#d4a853' : '#7b7468'}
                      strokeWidth={isCurrent ? 2.5 : 1.5}
                    />
                  ) : (
                    <rect
                      x={node.x}
                      y={node.y}
                      width={node.width}
                      height={node.height}
                      rx="2"
                      fill={isCurrent ? '#2b251c' : '#161412'}
                      stroke={isCurrent ? '#d4a853' : '#7b7468'}
                      strokeWidth={isCurrent ? 2.5 : 1.5}
                    />
                  )}
                  <text
                    x={node.x + node.width / 2}
                    y={node.y + node.height / 2 + 4}
                    textAnchor="middle"
                    fill={isCurrent ? '#d4a853' : '#f5f1e8'}
                    fontSize="11"
                    fontWeight="600"
                  >
                    {node.catalogCode}
                  </text>
                </g>
              );
            })}

            {/* Live visitor marker */}
            <circle
              cx={visitorX}
              cy={visitorY}
              r="7"
              fill="#d4a853"
              stroke="#141311"
              strokeWidth="2.5"
            />
          </svg>
        </div>

        {/* Accessible room jump buttons */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {layout.floorPlanNodes.map((node) => {
            const isCurrent =
              (node.kind === 'room' && node.id === activeRoomId) ||
              (node.kind === 'foyer' && progress < (layout.rooms[0]?.tStart ?? 0.5) * 0.55) ||
              (node.kind === 'curator-desk' && progress >= 0.96);

            return (
              <button
                key={`btn-${node.id}`}
                type="button"
                onClick={() => {
                  onJumpToProgress(node.tStart);
                  onClose();
                }}
                className={`flex min-h-[56px] flex-col items-start justify-center rounded-[6px] border px-4 py-2.5 text-left transition-colors ${
                  isCurrent
                    ? 'border-[#d4a853] bg-[#2a241a] text-[#f5f1e8]'
                    : 'border-[#7b7468]/65 bg-[#1e1c19] text-[#f5f1e8] hover:border-[#d4a853]'
                }`}
              >
                <span className="tabular-nums text-xs font-semibold text-[#d4a853]">
                  {node.catalogCode}
                  {node.presetName ? ` · ${node.presetName}` : ''}
                </span>
                <span className="mt-0.5 text-sm font-medium text-[#f5f1e8]">
                  {node.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

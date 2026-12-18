'use client';

import dynamic from 'next/dynamic';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { Artwork, ExhibitionPayload, Room } from '@/lib/museum/types';
import { buildMuseumLayout } from '@/lib/three/museum-layout';
import {
  findNextStopProgress,
  resolveInitialProgressForRoomSlug,
  sampleCameraRail,
  type CameraRailSample,
} from '@/lib/three/scroll-rail';
import { ArtworkInspectorModal } from './ArtworkInspectorModal';
import { CuratorDeskSection } from './CuratorDeskSection';
import { ExhibitionReader2D } from './ExhibitionReader2D';
import { FloorPlanDrawer } from './FloorPlanDrawer';
import { MuseumHud } from './MuseumHud';

const MuseumCanvas = dynamic(
  () => import('./MuseumCanvas').then((m) => m.MuseumCanvas),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-0 flex flex-col items-center justify-center bg-[#141311] px-6 text-center text-[#f5f1e8]"
      >
        <p className="font-display text-2xl font-medium">Menyiapkan Ruang Museum 3D...</p>
        <p className="mt-2 text-sm text-[#c9c2b5]">
          Menyalakan pencahayaan galeri dan menata bingkai pameran.
        </p>
      </div>
    ),
  },
);

let cachedWebGLSupport: boolean | null = null;

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') return true;
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  try {
    const canvas = document.createElement('canvas');
    const ctx =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    cachedWebGLSupport = Boolean(ctx);
    return cachedWebGLSupport;
  } catch {
    cachedWebGLSupport = false;
    return false;
  }
}

const noopSubscribe = () => () => {};

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface MuseumExperienceProps {
  exhibition: ExhibitionPayload;
  initialRoomSlug: string | null;
}

export function MuseumExperience({
  exhibition,
  initialRoomSlug,
}: MuseumExperienceProps) {
  const layout = useMemo(
    () => buildMuseumLayout(exhibition.rooms),
    [exhibition.rooms],
  );

  const initialProgress = useMemo(
    () => resolveInitialProgressForRoomSlug(layout, initialRoomSlug),
    [layout, initialRoomSlug],
  );

  const progressRef = useRef<number>(initialProgress);
  const targetProgressRef = useRef<number>(initialProgress);

  const webglSupported = useSyncExternalStore(
    noopSubscribe,
    detectWebGLSupport,
    () => true,
  );
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );

  const [modeOverride, setModeOverride] = useState<'3d' | '2d' | null>(null);
  const [webglLost, setWebglLost] = useState(false);
  const [ambientPausedOverride, setAmbientPausedOverride] = useState<boolean | null>(
    null,
  );
  const [floorPlanOpen, setFloorPlanOpen] = useState(false);
  const [inspectedArtwork, setInspectedArtwork] = useState<Artwork | null>(null);

  const [railSample, setRailSample] = useState<CameraRailSample>(() =>
    sampleCameraRail(layout, initialProgress),
  );

  const hasWebGL = webglSupported && !webglLost;
  const fallbackReason: 'webgl' | 'reduced-motion' | null = !hasWebGL
    ? 'webgl'
    : modeOverride === null && reducedMotion
      ? 'reduced-motion'
      : null;
  const mode: '3d' | '2d' = !hasWebGL
    ? '2d'
    : modeOverride ?? (reducedMotion ? '2d' : '3d');
  const ambientPaused = ambientPausedOverride ?? reducedMotion;

  // Flatten ordered artworks for Prev/Next in the Inspector Modal
  const flatArtworks = useMemo(() => {
    const list: Array<{ artwork: Artwork; room: Room; catalogCode: string; stopT: number }> = [];
    for (const rl of layout.rooms) {
      for (const placement of rl.artworks) {
        list.push({
          artwork: placement.artwork,
          room: rl.room,
          catalogCode: placement.catalogCode,
          stopT: placement.stopT,
        });
      }
    }
    return list;
  }, [layout.rooms]);

  const inspectedIndex = useMemo(() => {
    if (!inspectedArtwork) return -1;
    return flatArtworks.findIndex((item) => item.artwork.id === inspectedArtwork.id);
  }, [flatArtworks, inspectedArtwork]);

  const jumpToProgress = useCallback((nextT: number) => {
    const clamped = Math.max(0, Math.min(1, nextT));
    targetProgressRef.current = clamped;
  }, []);

  const handleStartTour = useCallback(() => {
    const firstRoomStart = layout.rooms[0]?.tStart ?? 1;
    jumpToProgress(firstRoomStart);
  }, [jumpToProgress, layout.rooms]);

  const handleStepStop = useCallback(
    (direction: 1 | -1) => {
      const next = findNextStopProgress(
        layout,
        targetProgressRef.current,
        direction,
      );
      jumpToProgress(next);
    },
    [jumpToProgress, layout],
  );

  const handleSelectArtwork = useCallback(
    (artwork: Artwork) => {
      setInspectedArtwork(artwork);
      const match = flatArtworks.find((item) => item.artwork.id === artwork.id);
      if (match && mode === '3d') {
        jumpToProgress(match.stopT);
      }
    },
    [flatArtworks, jumpToProgress, mode],
  );

  // Wheel, touch swipe, and keyboard controls for the 3D Museum Rail
  useEffect(() => {
    if (mode !== '3d') return;
    const isOverlayBlockingScroll =
      floorPlanOpen || Boolean(inspectedArtwork) || railSample.atCuratorDesk;

    const handleWheel = (e: WheelEvent) => {
      if (isOverlayBlockingScroll) {
        // Allow scrolling up at the very top of Curator Desk to smoothly re-enter the last room
        if (railSample.atCuratorDesk && !floorPlanOpen && !inspectedArtwork && e.deltaY < -28) {
          const lastStop = layout.stops[Math.max(0, layout.stops.length - 2)];
          if (lastStop) {
            jumpToProgress(lastStop.t);
          }
        }
        return;
      }
      e.preventDefault();
      const speed = 0.00028;
      const delta = Math.max(-140, Math.min(140, e.deltaY));
      jumpToProgress(targetProgressRef.current + delta * speed);
    };

    let touchStartY = 0;
    const handleTouchStart = (e: TouchEvent) => {
      if (isOverlayBlockingScroll || e.touches.length !== 1) return;
      touchStartY = e.touches[0].clientY;
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (isOverlayBlockingScroll || e.touches.length !== 1) return;
      const currentY = e.touches[0].clientY;
      const dy = touchStartY - currentY;
      touchStartY = currentY;
      jumpToProgress(targetProgressRef.current + dy * 0.00055);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping || inspectedArtwork || floorPlanOpen) return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        handleStepStop(1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handleStepStop(-1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        jumpToProgress(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        jumpToProgress(1);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setFloorPlanOpen(true);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    mode,
    floorPlanOpen,
    inspectedArtwork,
    railSample.atCuratorDesk,
    layout.stops,
    jumpToProgress,
    handleStepStop,
  ]);

  const activeRoomLayout =
    railSample.activeRoomIndex >= 0
      ? layout.rooms[railSample.activeRoomIndex] ?? null
      : null;

  const inspectedEntry =
    inspectedIndex >= 0 ? flatArtworks[inspectedIndex] : null;

  const handleReturnFromCuratorDesk = useCallback(() => {
    const prevStop = layout.stops[Math.max(0, layout.stops.length - 2)];
    jumpToProgress(prevStop ? prevStop.t : 0);
  }, [jumpToProgress, layout.stops]);

  return (
    <div className="min-h-dvh bg-[#141311]">
      <MuseumHud
        settings={exhibition.settings}
        layout={layout}
        progress={railSample.progress}
        activeRoom={activeRoomLayout}
        activeArtworkPlacement={railSample.activeArtworkPlacement}
        atFoyer={railSample.atFoyer}
        atCuratorDesk={railSample.atCuratorDesk}
        mode={mode}
        ambientPaused={ambientPaused}
        onStartTour={handleStartTour}
        onStepStop={handleStepStop}
        onOpenFloorPlan={() => setFloorPlanOpen(true)}
        onToggleMode={() => {
          if (mode === '3d') {
            setModeOverride('2d');
          } else {
            setWebglLost(false);
            setModeOverride('3d');
          }
        }}
        onToggleAmbient={() => setAmbientPausedOverride(!ambientPaused)}
        onInspectArtwork={handleSelectArtwork}
      />

      {mode === '3d' ? (
        <main id="main-content" tabIndex={-1} className="relative h-dvh w-full overflow-hidden">
          <MuseumCanvas
            layout={layout}
            settings={exhibition.settings}
            progressRef={progressRef}
            targetProgressRef={targetProgressRef}
            activeRoomIndex={railSample.activeRoomIndex}
            activeArtworkId={railSample.activeArtworkId}
            inspectedArtworkId={inspectedArtwork?.id ?? null}
            ambientColor={railSample.ambientColor}
            ambientIntensity={railSample.ambientIntensity}
            fogColor={railSample.fogColor}
            dustColor={railSample.dustColor}
            ambientPaused={ambientPaused}
            reducedMotion={reducedMotion}
            onSelectArtwork={handleSelectArtwork}
            onRailSample={setRailSample}
            onWebGLUnavailable={() => {
              setWebglLost(true);
              setModeOverride('2d');
            }}
          />

          {railSample.atCuratorDesk && (
            <CuratorDeskSection
              settings={exhibition.settings}
              variant="overlay"
              onReturnToTour={handleReturnFromCuratorDesk}
            />
          )}
        </main>
      ) : (
        <ExhibitionReader2D
          exhibition={exhibition}
          fallbackReason={fallbackReason}
          onSelectArtwork={handleSelectArtwork}
          onSwitchTo3D={() => {
            setWebglLost(false);
            if (webglSupported) {
              setModeOverride('3d');
            }
          }}
        />
      )}

      <FloorPlanDrawer
        open={floorPlanOpen}
        layout={layout}
        progress={railSample.progress}
        activeRoomId={railSample.activeRoomId}
        onJumpToProgress={(t) => {
          jumpToProgress(t);
          if (mode === '2d' && hasWebGL) setModeOverride('3d');
        }}
        onClose={() => setFloorPlanOpen(false)}
      />

      <ArtworkInspectorModal
        artwork={inspectedEntry?.artwork ?? null}
        room={inspectedEntry?.room ?? null}
        catalogCode={inspectedEntry?.catalogCode ?? ''}
        hasPrev={inspectedIndex > 0}
        hasNext={inspectedIndex >= 0 && inspectedIndex < flatArtworks.length - 1}
        onPrev={() => {
          if (inspectedIndex > 0) {
            handleSelectArtwork(flatArtworks[inspectedIndex - 1].artwork);
          }
        }}
        onNext={() => {
          if (inspectedIndex >= 0 && inspectedIndex < flatArtworks.length - 1) {
            handleSelectArtwork(flatArtworks[inspectedIndex + 1].artwork);
          }
        }}
        onClose={() => setInspectedArtwork(null)}
      />
    </div>
  );
}

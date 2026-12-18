'use client';

import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Artwork, PublicMuseumSettings } from '@/lib/museum/types';
import type { MuseumWorldLayout } from '@/lib/three/museum-layout';
import type { CameraRailSample } from '@/lib/three/scroll-rail';
import { CameraRailRig } from './CameraRailRig';
import {
  CuratorSanctuary,
  FoyerHall,
  RoomChamber,
  TransitionBridge,
} from './RoomChamber';

interface AmbientDustProps {
  layout: MuseumWorldLayout;
  dustColor: string;
  paused: boolean;
}

function AmbientDust({ layout, dustColor, paused }: AmbientDustProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry, spriteTex } = useMemo(() => {
    const count = 220;
    const positions = new Float32Array(count * 3);
    const minZ = layout.deskCenter[2] - 4;
    const maxZ = layout.foyerCenter[2] + 6;
    const spanZ = Math.max(20, maxZ - minZ);

    // Deterministic pseudo-random distribution so hydration/re-renders stay stable
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 18;
      positions[i * 3 + 1] = 0.6 + rand() * 5.8;
      positions[i * 3 + 2] = maxZ - rand() * spanZ;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    let tex: THREE.CanvasTexture | null = null;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.5, 'rgba(255,255,255,0.4)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 32, 32);
        tex = new THREE.CanvasTexture(canvas);
      }
    }

    return { geometry: geo, spriteTex: tex };
  }, [layout.deskCenter, layout.foyerCenter]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      spriteTex?.dispose();
    };
  }, [geometry, spriteTex]);

  useFrame((state, delta) => {
    if (paused || !pointsRef.current) return;
    const dt = Math.min(delta, 0.05);
    pointsRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.35) * 0.14;
    pointsRef.current.rotation.y += dt * 0.008;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        color={dustColor}
        map={spriteTex ?? undefined}
        size={0.11}
        transparent
        opacity={0.46}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

export interface MuseumCanvasProps {
  layout: MuseumWorldLayout;
  settings: PublicMuseumSettings;
  progressRef: MutableRefObject<number>;
  targetProgressRef: MutableRefObject<number>;
  activeRoomIndex: number;
  activeArtworkId: string | null;
  inspectedArtworkId: string | null;
  ambientColor: string;
  ambientIntensity: number;
  fogColor: string;
  dustColor: string;
  ambientPaused: boolean;
  reducedMotion: boolean;
  onSelectArtwork: (artwork: Artwork) => void;
  onRailSample: (sample: CameraRailSample) => void;
  onWebGLUnavailable: () => void;
}

export function MuseumCanvas({
  layout,
  settings,
  progressRef,
  targetProgressRef,
  activeRoomIndex,
  activeArtworkId,
  inspectedArtworkId,
  ambientColor,
  ambientIntensity,
  fogColor,
  dustColor,
  ambientPaused,
  reducedMotion,
  onSelectArtwork,
  onRailSample,
  onWebGLUnavailable,
}: MuseumCanvasProps) {
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  return (
    <div className="fixed inset-0 h-dvh w-full bg-[#141311]">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ fov: 50, near: 0.1, far: 95, position: [0, 2.35, 6.2] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          canvasElRef.current = canvas;
          const handleLost = (event: Event) => {
            if (!mountedRef.current || !canvas.isConnected) {
              return;
            }
            event.preventDefault();
            onWebGLUnavailable();
          };
          canvas.addEventListener('webglcontextlost', handleLost, false);
        }}
      >
        <color attach="background" args={[fogColor]} />
        <fog attach="fog" args={[fogColor, 14, 52]} />

        <ambientLight color={ambientColor} intensity={ambientIntensity} />
        <hemisphereLight args={[ambientColor, '#141311', 0.45]} />

        <CameraRailRig
          layout={layout}
          progressRef={progressRef}
          targetProgressRef={targetProgressRef}
          inspectedArtworkId={inspectedArtworkId}
          reducedMotion={reducedMotion}
          onRailSample={onRailSample}
        />

        <AmbientDust
          layout={layout}
          dustColor={dustColor}
          paused={ambientPaused || reducedMotion}
        />

        <FoyerHall center={layout.foyerCenter} settings={settings} />

        {/* Transition bridge from Foyer to Room 1 */}
        {layout.rooms.length > 0 && (
          <TransitionBridge
            from={[layout.foyerCenter[0], 0, -6.5]}
            to={layout.rooms[0].entryPortal}
          />
        )}

        {/* All published rooms & inter-room bridges */}
        {layout.rooms.map((roomLayout, idx) => (
          <group key={roomLayout.room.id}>
            <RoomChamber
              roomLayout={roomLayout}
              activeRoomIndex={activeRoomIndex}
              activeArtworkId={activeArtworkId}
              onSelectArtwork={onSelectArtwork}
            />
            {idx < layout.rooms.length - 1 && (
              <TransitionBridge
                from={roomLayout.exitPortal}
                to={layout.rooms[idx + 1].entryPortal}
              />
            )}
          </group>
        ))}

        {/* Bridge from last room to Curator Desk Sanctuary */}
        {layout.rooms.length > 0 && (
          <TransitionBridge
            from={layout.rooms[layout.rooms.length - 1].exitPortal}
            to={[layout.deskCenter[0], 0, layout.deskCenter[2] + 5.5]}
          />
        )}

        <CuratorSanctuary center={layout.deskCenter} settings={settings} />
      </Canvas>
    </div>
  );
}

'use client';

import { useEffect, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { MuseumWorldLayout } from '@/lib/three/museum-layout';
import { sampleCameraRail, type CameraRailSample } from '@/lib/three/scroll-rail';

interface CameraRailRigProps {
  layout: MuseumWorldLayout;
  progressRef: MutableRefObject<number>;
  targetProgressRef: MutableRefObject<number>;
  inspectedArtworkId: string | null;
  reducedMotion: boolean;
  onRailSample: (sample: CameraRailSample) => void;
}

export function CameraRailRig({
  layout,
  progressRef,
  targetProgressRef,
  inspectedArtworkId,
  reducedMotion,
  onRailSample,
}: CameraRailRigProps) {
  const pointerRef = useRef({ x: 0, y: 0 });
  const smoothPointerRef = useRef({ x: 0, y: 0 });
  const lookAtVecRef = useRef(new THREE.Vector3(0, 2.4, -5));
  const desiredPosRef = useRef(new THREE.Vector3(0, 2.35, 6.2));
  const desiredLookRef = useRef(new THREE.Vector3(0, 2.4, -5));
  const lastReportRef = useRef({
    roomId: '' as string | null,
    artId: '' as string | null,
    atFoyer: true,
    atDesk: false,
    progressBucket: -1,
  });

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointerRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerRef.current.y = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const damp = reducedMotion ? 18 : 6.2;

    // Smoothly approach target progress
    const diff = targetProgressRef.current - progressRef.current;
    if (Math.abs(diff) < 0.00005) {
      progressRef.current = targetProgressRef.current;
    } else {
      progressRef.current += diff * Math.min(1, dt * damp);
    }

    const sample = sampleCameraRail(layout, progressRef.current);

    // Check if an artwork is actively inspected -> zoom softly toward it
    let targetPos = sample.position;
    let targetLook = sample.lookAt;
    if (inspectedArtworkId) {
      for (const rl of layout.rooms) {
        const found = rl.artworks.find((a) => a.artwork.id === inspectedArtworkId);
        if (found) {
          // Step slightly closer to the inspected artwork
          targetPos = [
            found.cameraPos[0] * 0.72 + found.lookAt[0] * 0.28,
            found.lookAt[1],
            found.cameraPos[2] * 0.72 + found.lookAt[2] * 0.28,
          ];
          targetLook = found.lookAt;
          break;
        }
      }
    }

    // Subtle mouse look parallax when not inspecting & motion allowed
    const parallaxStrength = inspectedArtworkId || reducedMotion ? 0 : 1;
    smoothPointerRef.current.x = THREE.MathUtils.lerp(
      smoothPointerRef.current.x,
      pointerRef.current.x * parallaxStrength,
      dt * 4,
    );
    smoothPointerRef.current.y = THREE.MathUtils.lerp(
      smoothPointerRef.current.y,
      pointerRef.current.y * parallaxStrength,
      dt * 4,
    );

    desiredPosRef.current.set(
      targetPos[0] + smoothPointerRef.current.x * 0.16,
      targetPos[1] - smoothPointerRef.current.y * 0.08,
      targetPos[2],
    );
    desiredLookRef.current.set(
      targetLook[0] + smoothPointerRef.current.x * 0.42,
      targetLook[1] - smoothPointerRef.current.y * 0.24,
      targetLook[2],
    );

    state.camera.position.lerp(
      desiredPosRef.current,
      Math.min(1, dt * (reducedMotion ? 16 : 7.5)),
    );
    lookAtVecRef.current.lerp(
      desiredLookRef.current,
      Math.min(1, dt * (reducedMotion ? 16 : 7.5)),
    );
    state.camera.lookAt(lookAtVecRef.current);

    // Smooth background & fog atmosphere crossfade
    const fogTarget = new THREE.Color(sample.fogColor);
    if (state.scene.background instanceof THREE.Color) {
      state.scene.background.lerp(fogTarget, dt * 3.5);
    }
    if (state.scene.fog instanceof THREE.Fog) {
      state.scene.fog.color.lerp(fogTarget, dt * 3.5);
    }

    // Notify React HUD only when discrete state or 0.5% progress bucket changes
    const bucket = Math.round(sample.progress * 200);
    const last = lastReportRef.current;
    if (
      last.roomId !== sample.activeRoomId ||
      last.artId !== sample.activeArtworkId ||
      last.atFoyer !== sample.atFoyer ||
      last.atDesk !== sample.atCuratorDesk ||
      last.progressBucket !== bucket
    ) {
      last.roomId = sample.activeRoomId;
      last.artId = sample.activeArtworkId;
      last.atFoyer = sample.atFoyer;
      last.atDesk = sample.atCuratorDesk;
      last.progressBucket = bucket;
      onRailSample(sample);
    }
  });

  return null;
}

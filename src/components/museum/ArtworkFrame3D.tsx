'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { Artwork, FrameStyle } from '@/lib/museum/types';
import type { ArtworkPlacement3D } from '@/lib/three/museum-layout';

interface ArtworkFrame3DProps {
  placement: ArtworkPlacement3D;
  lightColor: string;
  isActive: boolean;
  shouldLoadTexture: boolean;
  onSelect: (artwork: Artwork) => void;
}

interface FrameStyleConfig {
  borderThickness: number;
  frameDepth: number;
  matPadding: number;
  frameColor: string;
  frameRoughness: number;
  frameMetalness: number;
  matColor: string;
  hasMat: boolean;
  standoff: number;
}

const FRAME_CONFIGS: Record<FrameStyle, FrameStyleConfig> = {
  'brass-classic': {
    borderThickness: 0.11,
    frameDepth: 0.11,
    matPadding: 0.14,
    frameColor: '#b98f3f',
    frameRoughness: 0.34,
    frameMetalness: 0.78,
    matColor: '#efe7d6',
    hasMat: true,
    standoff: 0.04,
  },
  'dark-gallery': {
    borderThickness: 0.08,
    frameDepth: 0.12,
    matPadding: 0.1,
    frameColor: '#171614',
    frameRoughness: 0.7,
    frameMetalness: 0.18,
    matColor: '#e8e2d5',
    hasMat: true,
    standoff: 0.04,
  },
  'warm-oak': {
    borderThickness: 0.095,
    frameDepth: 0.1,
    matPadding: 0.12,
    frameColor: '#7b5838',
    frameRoughness: 0.65,
    frameMetalness: 0.08,
    matColor: '#f3ede0',
    hasMat: true,
    standoff: 0.04,
  },
  'frameless-float': {
    borderThickness: 0.02,
    frameDepth: 0.035,
    matPadding: 0,
    frameColor: '#23211e',
    frameRoughness: 0.4,
    frameMetalness: 0.5,
    matColor: '#141311',
    hasMat: false,
    standoff: 0.11,
  },
};

export function ArtworkFrame3D({
  placement,
  lightColor,
  isActive,
  shouldLoadTexture,
  onSelect,
}: ArtworkFrame3DProps) {
  const { artwork, position, rotationY, width, height } = placement;
  const cfg = FRAME_CONFIGS[artwork.frameStyle] ?? FRAME_CONFIGS['brass-classic'];

  const [hovered, setHovered] = useState(false);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const lampLightRef = useRef<THREE.PointLight>(null);
  const lampBarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const groupRef = useRef<THREE.Group>(null);

  // Progressive distance-aware texture loading with proper GPU disposal
  useEffect(() => {
    if (!shouldLoadTexture) {
      return;
    }

    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    let loadedTex: THREE.Texture | null = null;

    loader.load(
      artwork.imageUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        loadedTex = tex;
        setTexture((prev) => {
          if (prev && prev !== tex) prev.dispose();
          return tex;
        });
      },
      undefined,
      () => {
        if (!cancelled) {
          setTexture(null);
        }
      },
    );

    return () => {
      cancelled = true;
      if (loadedTex) {
        loadedTex.dispose();
      }
    };
  }, [artwork.imageUrl, shouldLoadTexture]);

  const activeTexture = shouldLoadTexture ? texture : null;

  useEffect(() => {
    return () => {
      if (hovered && typeof document !== 'undefined') {
        document.body.style.cursor = 'auto';
      }
    };
  }, [hovered]);

  const outerW = width + cfg.matPadding * 2 + cfg.borderThickness * 2;
  const outerH = height + cfg.matPadding * 2 + cfg.borderThickness * 2;
  const matW = width + cfg.matPadding * 2;
  const matH = height + cfg.matPadding * 2;

  const plaqueCanvasTex = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#f3eee3';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#b9934c';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = '#7b5410';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(placement.catalogCode, 18, 34);
    ctx.fillStyle = '#181614';
    ctx.font = '600 19px Georgia, serif';
    const shortTitle =
      artwork.title.length > 22 ? `${artwork.title.slice(0, 21)}...` : artwork.title;
    ctx.fillText(shortTitle, 18, 68, 220);
    ctx.fillStyle = '#524b42';
    ctx.font = '400 15px sans-serif';
    ctx.fillText(artwork.year, 18, 98, 220);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [artwork.title, artwork.year, placement.catalogCode]);

  useEffect(() => {
    return () => {
      plaqueCanvasTex?.dispose();
    };
  }, [plaqueCanvasTex]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetIntensity = isActive ? 3.8 : hovered ? 3.2 : 1.1;
    if (lampLightRef.current) {
      lampLightRef.current.intensity = THREE.MathUtils.lerp(
        lampLightRef.current.intensity,
        targetIntensity,
        dt * 5,
      );
    }
    if (lampBarMatRef.current) {
      const targetEmissive = isActive || hovered ? 1.45 : 0.45;
      lampBarMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        lampBarMatRef.current.emissiveIntensity,
        targetEmissive,
        dt * 5,
      );
    }
    if (groupRef.current) {
      const targetScale = hovered ? 1.018 : isActive ? 1.008 : 1;
      const next = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, dt * 6);
      groupRef.current.scale.set(next, next, 1);
    }
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    if (typeof document !== 'undefined') {
      document.body.style.cursor = 'pointer';
    }
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(false);
    if (typeof document !== 'undefined') {
      document.body.style.cursor = 'auto';
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(artwork);
  };

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Overhead museum picture lamp */}
      <group position={[0, outerH / 2 + 0.24, 0.28]}>
        <mesh position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.28, 8]} />
          <meshStandardMaterial color="#8f7239" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh>
          <boxGeometry args={[Math.min(1.15, width * 0.65), 0.045, 0.08]} />
          <meshStandardMaterial color="#2a241d" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.024, 0]}>
          <boxGeometry args={[Math.min(1.06, width * 0.6), 0.01, 0.05]} />
          <meshStandardMaterial
            ref={lampBarMatRef}
            color={lightColor}
            emissive={lightColor}
            emissiveIntensity={0.45}
            toneMapped={false}
          />
        </mesh>
        {shouldLoadTexture && (
          <pointLight
            ref={lampLightRef}
            position={[0, -0.18, 0.42]}
            color={lightColor}
            intensity={1.1}
            distance={5.2}
            decay={1.8}
          />
        )}
      </group>

      {/* Interactive frame & print assembly */}
      <group
        ref={groupRef}
        position={[0, 0, cfg.standoff]}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        {/* Soft backing wall shadow plate */}
        <mesh position={[0, -0.02, -cfg.standoff + 0.008]}>
          <planeGeometry args={[outerW + 0.14, outerH + 0.14]} />
          <meshBasicMaterial color="#0b0a09" transparent opacity={0.36} />
        </mesh>

        {/* Main frame body */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[outerW, outerH, cfg.frameDepth]} />
          <meshStandardMaterial
            color={cfg.frameColor}
            roughness={cfg.frameRoughness}
            metalness={cfg.frameMetalness}
          />
        </mesh>

        {/* Inner brass fillet for dark-gallery frames */}
        {artwork.frameStyle === 'dark-gallery' && (
          <mesh position={[0, 0, cfg.frameDepth / 2 + 0.002]}>
            <planeGeometry args={[matW + 0.035, matH + 0.035]} />
            <meshStandardMaterial color="#c49a48" metalness={0.8} roughness={0.32} />
          </mesh>
        )}

        {/* Archival mat / passe-partout */}
        {cfg.hasMat && (
          <mesh position={[0, 0, cfg.frameDepth / 2 + 0.005]}>
            <planeGeometry args={[matW, matH]} />
            <meshStandardMaterial color={cfg.matColor} roughness={0.92} metalness={0.02} />
          </mesh>
        )}

        {/* Artwork photograph print */}
        <mesh position={[0, 0, cfg.frameDepth / 2 + 0.011]}>
          <planeGeometry args={[width, height]} />
          {activeTexture ? (
            <meshStandardMaterial
              key="textured"
              map={activeTexture}
              roughness={0.48}
              metalness={0.03}
              emissive="#ffffff"
              emissiveMap={activeTexture}
              emissiveIntensity={isActive || hovered ? 0.24 : 0.12}
            />
          ) : (
            <meshStandardMaterial key="placeholder" color="#2a2621" roughness={0.85} />
          )}
        </mesh>
      </group>

      {/* Small physical wall plaque next to lower-right corner */}
      {plaqueCanvasTex && (
        <mesh
          position={[outerW / 2 + 0.28, -outerH / 2 + 0.24, 0.025]}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onClick={handleClick}
        >
          <boxGeometry args={[0.38, 0.19, 0.02]} />
          <meshStandardMaterial map={plaqueCanvasTex} roughness={0.78} metalness={0.05} />
        </mesh>
      )}
    </group>
  );
}

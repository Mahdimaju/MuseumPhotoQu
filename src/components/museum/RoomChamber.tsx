'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Artwork, PublicMuseumSettings } from '@/lib/museum/types';
import type { RoomLayout3D, Vec3Tuple } from '@/lib/three/museum-layout';
import { ArtworkFrame3D } from './ArtworkFrame3D';

function createSignageTexture(
  eyebrow: string,
  title: string,
  subtitle: string,
  accentColor: string,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#141311';
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle architectural brass double border
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.strokeStyle = 'rgba(245, 241, 232, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, 976, 208);

  ctx.textAlign = 'center';
  ctx.fillStyle = accentColor;
  ctx.font = '600 26px sans-serif';
  ctx.fillText(eyebrow, 512, 74);

  ctx.fillStyle = '#f5f1e8';
  ctx.font = '600 54px Georgia, serif';
  const clampedTitle = title.length > 34 ? `${title.slice(0, 33)}...` : title;
  ctx.fillText(clampedTitle, 512, 146);

  ctx.fillStyle = '#c9c2b5';
  ctx.font = '400 26px sans-serif';
  const clampedSub = subtitle.length > 54 ? `${subtitle.slice(0, 53)}...` : subtitle;
  ctx.fillText(clampedSub, 512, 202);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

interface PortalArchProps {
  position: Vec3Tuple;
  width: number;
  height: number;
  wallColor: string;
  trimColor: string;
  accentColor: string;
  eyebrow: string;
  title: string;
  subtitle: string;
}

function PortalArch({
  position,
  width,
  height,
  wallColor,
  trimColor,
  accentColor,
  eyebrow,
  title,
  subtitle,
}: PortalArchProps) {
  const signTex = useMemo(
    () => createSignageTexture(eyebrow, title, subtitle, accentColor),
    [eyebrow, title, subtitle, accentColor],
  );

  useEffect(() => {
    return () => {
      signTex?.dispose();
    };
  }, [signTex]);

  const openingW = Math.min(5.2, width * 0.56);
  const openingH = Math.min(4.6, height - 1.3);
  const sideW = Math.max(1.2, (width - openingW) / 2);
  const headerH = Math.max(1.2, height - openingH);

  return (
    <group position={position}>
      {/* Left & right jamb walls */}
      <mesh position={[-(openingW / 2 + sideW / 2), height / 2, 0]} receiveShadow>
        <boxGeometry args={[sideW, height, 0.55]} />
        <meshStandardMaterial color={wallColor} roughness={0.86} />
      </mesh>
      <mesh position={[openingW / 2 + sideW / 2, height / 2, 0]} receiveShadow>
        <boxGeometry args={[sideW, height, 0.55]} />
        <meshStandardMaterial color={wallColor} roughness={0.86} />
      </mesh>

      {/* Top lintel wall */}
      <mesh position={[0, openingH + headerH / 2, 0]} receiveShadow>
        <boxGeometry args={[openingW + 0.1, headerH, 0.55]} />
        <meshStandardMaterial color={wallColor} roughness={0.86} />
      </mesh>

      {/* Sculpted brass/trim door frame columns & lintel */}
      <mesh position={[-openingW / 2, openingH / 2, 0.28]}>
        <boxGeometry args={[0.16, openingH, 0.14]} />
        <meshStandardMaterial color={trimColor} metalness={0.62} roughness={0.38} />
      </mesh>
      <mesh position={[openingW / 2, openingH / 2, 0.28]}>
        <boxGeometry args={[0.16, openingH, 0.14]} />
        <meshStandardMaterial color={trimColor} metalness={0.62} roughness={0.38} />
      </mesh>
      <mesh position={[0, openingH, 0.28]}>
        <boxGeometry args={[openingW + 0.32, 0.16, 0.18]} />
        <meshStandardMaterial color={trimColor} metalness={0.62} roughness={0.38} />
      </mesh>

      {/* Engraved portal signage */}
      {signTex && (
        <mesh position={[0, openingH + Math.min(0.88, headerH * 0.52), 0.34]}>
          <boxGeometry args={[Math.min(4.6, openingW * 0.92), 1.12, 0.06]} />
          <meshStandardMaterial map={signTex} roughness={0.6} metalness={0.1} />
        </mesh>
      )}
    </group>
  );
}

interface TransitionBridgeProps {
  from: Vec3Tuple;
  to: Vec3Tuple;
}

export function TransitionBridge({ from, to }: TransitionBridgeProps) {
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const len = Math.hypot(dx, dz) + 1.2;
  const midX = (from[0] + to[0]) / 2;
  const midZ = (from[2] + to[2]) / 2;
  const angle = Math.atan2(dx, dz);

  return (
    <group position={[midX, 0, midZ]} rotation={[0, angle, 0]}>
      {/* Transition walkway floor */}
      <mesh position={[0, -0.02, 0]} receiveShadow>
        <boxGeometry args={[5.4, 0.04, len]} />
        <meshStandardMaterial color="#1a1815" roughness={0.82} />
      </mesh>
      {/* Subtle inlaid brass guide line along floor */}
      <mesh position={[0, 0.008, 0]}>
        <boxGeometry args={[0.09, 0.01, len - 0.6]} />
        <meshStandardMaterial
          color="#d4a853"
          emissive="#d4a853"
          emissiveIntensity={0.32}
          metalness={0.75}
          roughness={0.35}
        />
      </mesh>
      {/* Low gallery curb rails */}
      <mesh position={[-2.65, 0.25, 0]}>
        <boxGeometry args={[0.14, 0.5, len]} />
        <meshStandardMaterial color="#2b2722" roughness={0.85} />
      </mesh>
      <mesh position={[2.65, 0.25, 0]}>
        <boxGeometry args={[0.14, 0.5, len]} />
        <meshStandardMaterial color="#2b2722" roughness={0.85} />
      </mesh>
    </group>
  );
}

interface FoyerHallProps {
  center: Vec3Tuple;
  settings: PublicMuseumSettings;
}

export function FoyerHall({ center, settings }: FoyerHallProps) {
  const signTex = useMemo(
    () =>
      createSignageTexture(
        'MUSEUM FOTOGRAFI',
        settings.museumName,
        'Gulir perlahan untuk memasuki sayap pameran',
        '#d4a853',
      ),
    [settings.museumName],
  );

  useEffect(() => {
    return () => {
      signTex?.dispose();
    };
  }, [signTex]);

  return (
    <group position={center}>
      {/* Stone foyer floor */}
      <mesh position={[0, 0, -2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 18]} />
        <meshStandardMaterial color="#1d1a16" roughness={0.72} metalness={0.08} />
      </mesh>
      {/* Inlaid brass carpet runner */}
      <mesh position={[0, 0.008, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.1, 16]} />
        <meshStandardMaterial color="#2c241b" roughness={0.9} />
      </mesh>
      <mesh position={[-1.06, 0.012, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.05, 16]} />
        <meshStandardMaterial color="#d4a853" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[1.06, 0.012, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.05, 16]} />
        <meshStandardMaterial color="#d4a853" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* Grand foyer colonnade columns */}
      {[-4.2, 4.2].map((cx) =>
        [-6.5, -2.5, 1.5].map((cz) => (
          <group key={`col-${cx}-${cz}`} position={[cx, 0, cz]}>
            <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.32, 0.38, 7.2, 16]} />
              <meshStandardMaterial color="#2b2621" roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.25, 0]}>
              <boxGeometry args={[0.92, 0.5, 0.92]} />
              <meshStandardMaterial color="#3c352d" roughness={0.7} />
            </mesh>
            <mesh position={[0, 7.1, 0]}>
              <boxGeometry args={[0.95, 0.32, 0.95]} />
              <meshStandardMaterial color="#b98f3f" metalness={0.7} roughness={0.35} />
            </mesh>
          </group>
        )),
      )}

      {/* High ceiling beam */}
      <mesh position={[0, 7.4, -2]}>
        <boxGeometry args={[12.5, 0.3, 15]} />
        <meshStandardMaterial color="#181512" roughness={0.9} />
      </mesh>

      {/* Overhead foyer signage */}
      {signTex && (
        <mesh position={[0, 5.1, -6.2]}>
          <boxGeometry args={[5.8, 1.45, 0.08]} />
          <meshStandardMaterial map={signTex} roughness={0.55} />
        </mesh>
      )}
      <pointLight position={[0, 5.8, -1.5]} color="#ffe2b0" intensity={14} distance={18} decay={1.6} />
    </group>
  );
}

interface CuratorSanctuaryProps {
  center: Vec3Tuple;
  settings: PublicMuseumSettings;
}

export function CuratorSanctuary({ center, settings }: CuratorSanctuaryProps) {
  const signTex = useMemo(
    () =>
      createSignageTexture(
        'AKHIR TUR PAMERAN',
        'Meja Kurator & Kolaborasi',
        settings.photographerName,
        '#d4a853',
      ),
    [settings.photographerName],
  );

  useEffect(() => {
    return () => {
      signTex?.dispose();
    };
  }, [signTex]);

  return (
    <group position={center}>
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[8.2, 32]} />
        <meshStandardMaterial color="#1b1815" roughness={0.75} />
      </mesh>
      {/* Warm brass floor ring */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.4, 4.52, 48]} />
        <meshStandardMaterial color="#d4a853" metalness={0.8} roughness={0.35} />
      </mesh>
      {/* Back curator memorial wall */}
      <mesh position={[0, 3.3, -4.4]}>
        <boxGeometry args={[10.5, 6.6, 0.4]} />
        <meshStandardMaterial color="#231f1b" roughness={0.85} />
      </mesh>
      {signTex && (
        <mesh position={[0, 4.1, -4.16]}>
          <boxGeometry args={[5.4, 1.35, 0.08]} />
          <meshStandardMaterial map={signTex} roughness={0.55} />
        </mesh>
      )}
      {/* Sculpted curator desk pedestal */}
      <mesh position={[0, 0.55, -1.5]}>
        <boxGeometry args={[3.2, 1.1, 1.1]} />
        <meshStandardMaterial color="#3b2c20" roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.13, -1.5]}>
        <boxGeometry args={[3.35, 0.06, 1.22]} />
        <meshStandardMaterial color="#b98f3f" metalness={0.72} roughness={0.32} />
      </mesh>
      <pointLight position={[0, 5.2, -1.2]} color="#ffdfb0" intensity={15} distance={16} decay={1.7} />
    </group>
  );
}

interface RoomChamberProps {
  roomLayout: RoomLayout3D;
  activeRoomIndex: number;
  activeArtworkId: string | null;
  onSelectArtwork: (artwork: Artwork) => void;
}

export function RoomChamber({
  roomLayout,
  activeRoomIndex,
  activeArtworkId,
  onSelectArtwork,
}: RoomChamberProps) {
  const {
    room,
    index,
    catalogCode,
    preset,
    wallColor,
    lightColor,
    center,
    width,
    height,
    length,
    entryPortal,
    hasCentralMonolith,
    monolithCenter,
    monolithSize,
    isRotunda,
    rotundaRadius,
    artworks,
  } = roomLayout;

  const isNearActive =
    activeRoomIndex === -1 ? index === 0 : Math.abs(index - activeRoomIndex) <= 1;

  const ribCount = Math.max(4, Math.floor(length / 4.2));

  return (
    <group>
      {/* Room Entrance Archway Portal */}
      <PortalArch
        position={entryPortal}
        width={isRotunda ? 9.5 : width}
        height={height}
        wallColor={wallColor}
        trimColor={preset.trimColor}
        accentColor={lightColor}
        eyebrow={`${catalogCode} · ${preset.name.toUpperCase()}`}
        title={room.title}
        subtitle={room.eraOrSubtitle}
      />

      {/* Room Architectural Shell */}
      {isRotunda && rotundaRadius ? (
        <group position={center}>
          {/* Octagonal floor & ceiling */}
          <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[rotundaRadius + 0.6, 8]} />
            <meshStandardMaterial color={preset.floorColor} roughness={0.74} />
          </mesh>
          <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[rotundaRadius + 0.6, 8]} />
            <meshStandardMaterial color={preset.ceilingColor} roughness={0.88} />
          </mesh>
          {/* Open-back/entry octagonal perimeter wall cylinder */}
          <mesh position={[0, height / 2, 0]} receiveShadow>
            <cylinderGeometry
              args={[rotundaRadius, rotundaRadius, height, 8, 1, true, Math.PI * 0.14, Math.PI * 1.72]}
            />
            <meshStandardMaterial
              color={wallColor}
              roughness={0.86}
              side={THREE.BackSide}
            />
          </mesh>
          {/* Central glowing chronicle pedestal & brass oculus ring */}
          <mesh position={[0, 0.75, 0]}>
            <cylinderGeometry args={[1.15, 1.35, 1.5, 16]} />
            <meshStandardMaterial color="#2b241d" roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.54, 0]}>
            <cylinderGeometry args={[1.22, 1.22, 0.08, 16]} />
            <meshStandardMaterial color={preset.trimColor} metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, height - 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.6, 0.12, 12, 32]} />
            <meshStandardMaterial
              color={preset.trimColor}
              emissive={lightColor}
              emissiveIntensity={0.45}
              metalness={0.7}
              roughness={0.35}
            />
          </mesh>
          {isNearActive && (
            <pointLight
              position={[0, height - 0.8, 0]}
              color={lightColor}
              intensity={18}
              distance={rotundaRadius * 2.4}
              decay={1.5}
            />
          )}
        </group>
      ) : (
        <group position={center}>
          {/* Floor */}
          <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[width, length]} />
            <meshStandardMaterial
              color={preset.floorColor}
              roughness={preset.architectureKind === 'ribbed-corridor' ? 0.35 : 0.78}
              metalness={preset.architectureKind === 'ribbed-corridor' ? 0.22 : 0.04}
            />
          </mesh>

          {/* Ceiling */}
          <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[width, length]} />
            <meshStandardMaterial color={preset.ceilingColor} roughness={0.9} />
          </mesh>

          {/* Left & Right Gallery Walls */}
          <mesh position={[-width / 2, height / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
            <planeGeometry args={[length, height]} />
            <meshStandardMaterial color={wallColor} roughness={0.86} />
          </mesh>
          <mesh position={[width / 2, height / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
            <planeGeometry args={[length, height]} />
            <meshStandardMaterial color={wallColor} roughness={0.86} />
          </mesh>

          {/* Preset-specific architectural details */}
          {preset.architectureKind === 'vaulted-atrium' && (
            <group>
              {/* Skylight louvers & sun-shaft ceiling slats */}
              {Array.from({ length: ribCount }, (_, i) => {
                const zOff = -length / 2 + ((i + 0.5) / ribCount) * length;
                return (
                  <group key={`atrium-rib-${i}`} position={[0, 0, zOff]}>
                    <mesh position={[0, height - 0.16, 0]}>
                      <boxGeometry args={[width - 0.4, 0.24, 0.28]} />
                      <meshStandardMaterial color={preset.trimColor} roughness={0.62} />
                    </mesh>
                    {/* Subtle skylight glow panel */}
                    <mesh position={[0, height - 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
                      <planeGeometry args={[width * 0.42, 1.4]} />
                      <meshBasicMaterial color="#fff3dc" transparent opacity={0.28} />
                    </mesh>
                    {/* Wall stone pilasters */}
                    <mesh position={[-width / 2 + 0.12, height / 2, 0]}>
                      <boxGeometry args={[0.24, height, 0.34]} />
                      <meshStandardMaterial color={preset.ceilingColor} roughness={0.85} />
                    </mesh>
                    <mesh position={[width / 2 - 0.12, height / 2, 0]}>
                      <boxGeometry args={[0.24, height, 0.34]} />
                      <meshStandardMaterial color={preset.ceilingColor} roughness={0.85} />
                    </mesh>
                  </group>
                );
              })}
            </group>
          )}

          {preset.architectureKind === 'ribbed-corridor' && (
            <group>
              {/* Dark industrial ribs & overhead track light bars */}
              {Array.from({ length: ribCount }, (_, i) => {
                const zOff = -length / 2 + ((i + 0.5) / ribCount) * length;
                return (
                  <group key={`noir-rib-${i}`} position={[0, 0, zOff]}>
                    <mesh position={[0, height - 0.18, 0]}>
                      <boxGeometry args={[width, 0.34, 0.36]} />
                      <meshStandardMaterial color="#101217" roughness={0.75} metalness={0.35} />
                    </mesh>
                    <mesh position={[-width / 2 + 0.16, height / 2, 0]}>
                      <boxGeometry args={[0.32, height, 0.36]} />
                      <meshStandardMaterial color="#14171d" roughness={0.75} metalness={0.3} />
                    </mesh>
                    <mesh position={[width / 2 - 0.16, height / 2, 0]}>
                      <boxGeometry args={[0.32, height, 0.36]} />
                      <meshStandardMaterial color="#14171d" roughness={0.75} metalness={0.3} />
                    </mesh>
                  </group>
                );
              })}
              {/* Overhead lighting tracks */}
              <mesh position={[-width * 0.22, height - 0.45, 0]}>
                <boxGeometry args={[0.08, 0.08, length - 1.5]} />
                <meshStandardMaterial color="#3c424d" metalness={0.7} roughness={0.35} />
              </mesh>
              <mesh position={[width * 0.22, height - 0.45, 0]}>
                <boxGeometry args={[0.08, 0.08, length - 1.5]} />
                <meshStandardMaterial color="#3c424d" metalness={0.7} roughness={0.35} />
              </mesh>
            </group>
          )}

          {preset.architectureKind === 'wainscot-salon' && (
            <group>
              {/* Molded lower wainscoting + continuous brass picture rail */}
              {[-1, 1].map((side) => (
                <group key={`salon-side-${side}`}>
                  <mesh position={[side * (width / 2 - 0.05), 0.55, 0]}>
                    <boxGeometry args={[0.1, 1.1, length]} />
                    <meshStandardMaterial color="#241918" roughness={0.75} />
                  </mesh>
                  <mesh position={[side * (width / 2 - 0.08), 1.12, 0]}>
                    <boxGeometry args={[0.12, 0.07, length]} />
                    <meshStandardMaterial color={preset.trimColor} metalness={0.72} roughness={0.34} />
                  </mesh>
                  <mesh position={[side * (width / 2 - 0.06), height - 0.85, 0]}>
                    <boxGeometry args={[0.06, 0.06, length]} />
                    <meshStandardMaterial color={preset.trimColor} metalness={0.78} roughness={0.3} />
                  </mesh>
                </group>
              ))}
            </group>
          )}

          {preset.architectureKind === 'monolith-gallery' && (
            <group>
              {/* Recessed architectural ceiling light cove */}
              <mesh position={[0, height - 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <planeGeometry args={[width * 0.52, length - 3]} />
                <meshBasicMaterial color="#f6f2e9" transparent opacity={0.22} />
              </mesh>
              {/* Floor concrete expansion lines */}
              {Array.from({ length: ribCount }, (_, i) => {
                const zOff = -length / 2 + ((i + 0.5) / ribCount) * length;
                return (
                  <mesh key={`brut-line-${i}`} position={[0, 0.008, zOff]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[width - 0.6, 0.04]} />
                    <meshBasicMaterial color="#46443f" />
                  </mesh>
                );
              })}
            </group>
          )}

          {/* Chamber fill light (active only for nearby rooms for smooth FPS) */}
          {isNearActive && (
            <>
              <pointLight
                position={[0, height - 1.1, length * 0.22]}
                color={lightColor}
                intensity={preset.spotIntensity * 5.2}
                distance={length * 0.95}
                decay={1.65}
              />
              <pointLight
                position={[0, height - 1.1, -length * 0.22]}
                color={lightColor}
                intensity={preset.spotIntensity * 4.8}
                distance={length * 0.95}
                decay={1.65}
              />
            </>
          )}
        </group>
      )}

      {/* Freestanding Central Monolith Partition for Brutalist Concrete preset */}
      {hasCentralMonolith && monolithCenter && monolithSize && (
        <group position={monolithCenter}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={monolithSize} />
            <meshStandardMaterial color={wallColor} roughness={0.82} />
          </mesh>
          {/* Recessed dark plinth reveal at base of monolith */}
          <mesh position={[0, -monolithSize[1] / 2 + 0.08, 0]}>
            <boxGeometry args={[monolithSize[0] - 0.18, 0.16, monolithSize[2] - 0.14]} />
            <meshStandardMaterial color="#3c3a36" roughness={0.9} />
          </mesh>
        </group>
      )}

      {/* Mounted Artworks */}
      {artworks.map((placement) => (
        <ArtworkFrame3D
          key={placement.artwork.id}
          placement={placement}
          lightColor={lightColor}
          isActive={activeArtworkId === placement.artwork.id}
          shouldLoadTexture={isNearActive}
          onSelect={onSelectArtwork}
        />
      ))}
    </group>
  );
}

'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Artwork, PublicMuseumSettings } from '@/lib/museum/types';
import {
  CORRIDOR_CEILING_HEIGHT,
  CORRIDOR_OPENING_WIDTH,
  PORTAL_DOOR_HEIGHT,
  type CorridorLayout3D,
  type RoomLayout3D,
  type Vec3Tuple,
} from '@/lib/three/museum-layout';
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

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.strokeStyle = 'rgba(245, 241, 232, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, 976, 208);

  ctx.textAlign = 'center';
  ctx.fillStyle = accentColor;
  ctx.font = '600 26px sans-serif';
  ctx.fillText(eyebrow, 512, 74, 940);

  ctx.fillStyle = '#f5f1e8';
  ctx.font = '600 54px Georgia, serif';
  const clampedTitle = title.length > 34 ? `${title.slice(0, 33)}...` : title;
  ctx.fillText(clampedTitle, 512, 146, 940);

  ctx.fillStyle = '#c9c2b5';
  ctx.font = '400 26px sans-serif';
  const clampedSub = subtitle.length > 54 ? `${subtitle.slice(0, 53)}...` : subtitle;
  ctx.fillText(clampedSub, 512, 202, 940);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWayfindingPlaqueTexture(
  code: string,
  title: string,
  subtitle: string,
  accentColor: string,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#181613';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.fillStyle = accentColor;
  ctx.font = '600 20px sans-serif';
  ctx.fillText(`MENUJU SAYAP ${code}`, 34, 62, 444);

  ctx.fillStyle = '#f5f1e8';
  ctx.font = '600 34px Georgia, serif';
  const safeTitle = title.length > 26 ? `${title.slice(0, 25)}...` : title;
  ctx.fillText(safeTitle, 34, 126, 444);

  ctx.fillStyle = '#c9c2b5';
  ctx.font = '400 20px sans-serif';
  const safeSub = subtitle.length > 38 ? `${subtitle.slice(0, 37)}...` : subtitle;
  ctx.fillText(safeSub, 34, 178, 444);

  ctx.fillStyle = accentColor;
  ctx.fillRect(34, 202, 86, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Create a planar quad BufferGeometry between four 3D points (p0, p1, p2, p3)
 * with accurate normals for lighting and clean UV mapping.
 */
function buildQuadGeometry(
  p0: Vec3Tuple,
  p1: Vec3Tuple,
  p2: Vec3Tuple,
  p3: Vec3Tuple,
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array([
    ...p0,
    ...p1,
    ...p2,
    ...p0,
    ...p2,
    ...p3,
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

interface PortalWallProps {
  position: Vec3Tuple;
  width: number;
  height: number;
  wallColor: string;
  trimColor: string;
  accentColor: string;
  kind: 'entry' | 'exit';
  eyebrow?: string;
  title?: string;
  subtitle?: string;
}

/**
 * Full-width, full-height enclosing architectural portal wall that seals either the entry
 * or exit end of a room cleanly against the enclosed TransitionCorridor.
 */
function PortalWall({
  position,
  width,
  height,
  wallColor,
  trimColor,
  accentColor,
  kind,
  eyebrow,
  title,
  subtitle,
}: PortalWallProps) {
  const signTex = useMemo(() => {
    if (kind !== 'entry' || !title) return null;
    return createSignageTexture(
      eyebrow ?? 'RUANG PAMERAN',
      title,
      subtitle ?? '',
      accentColor,
    );
  }, [kind, eyebrow, title, subtitle, accentColor]);

  useEffect(() => {
    return () => {
      signTex?.dispose();
    };
  }, [signTex]);

  const openingW = CORRIDOR_OPENING_WIDTH;
  const openingH = kind === 'entry' ? PORTAL_DOOR_HEIGHT : CORRIDOR_CEILING_HEIGHT;
  const sideW = Math.max(0.8, (width - openingW) / 2);
  const headerH = Math.max(0.4, height - openingH);
  const trimZ = kind === 'entry' ? 0.28 : -0.28;

  return (
    <group position={position}>
      {/* Left & right full-height enclosing walls */}
      <mesh position={[-(openingW / 2 + sideW / 2), height / 2, 0]} receiveShadow>
        <boxGeometry args={[sideW + 0.16, height + 0.08, 0.56]} />
        <meshStandardMaterial color={wallColor} roughness={0.86} />
      </mesh>
      <mesh position={[openingW / 2 + sideW / 2, height / 2, 0]} receiveShadow>
        <boxGeometry args={[sideW + 0.16, height + 0.08, 0.56]} />
        <meshStandardMaterial color={wallColor} roughness={0.86} />
      </mesh>

      {/* Upper header wall above opening */}
      <mesh position={[0, openingH + headerH / 2, 0]} receiveShadow>
        <boxGeometry args={[openingW + 0.2, headerH + 0.08, 0.56]} />
        <meshStandardMaterial color={wallColor} roughness={0.86} />
      </mesh>

      {/* Sculpted doorway pilasters & lintel trim (visible on both sides of the portal) */}
      {[-0.28, 0.28].map((zSide) => (
        <group key={`trim-${zSide}`}>
          <mesh position={[-openingW / 2, openingH / 2, zSide]}>
            <boxGeometry args={[0.18, openingH, 0.12]} />
            <meshStandardMaterial color={trimColor} metalness={0.62} roughness={0.38} />
          </mesh>
          <mesh position={[openingW / 2, openingH / 2, zSide]}>
            <boxGeometry args={[0.18, openingH, 0.12]} />
            <meshStandardMaterial color={trimColor} metalness={0.62} roughness={0.38} />
          </mesh>
          <mesh position={[0, openingH, zSide]}>
            <boxGeometry args={[openingW + 0.36, 0.18, 0.16]} />
            <meshStandardMaterial color={trimColor} metalness={0.62} roughness={0.38} />
          </mesh>
        </group>
      ))}

      {/* Lower baseboard molding across the left/right jamb faces */}
      <mesh position={[-(openingW / 2 + sideW / 2), 0.12, -trimZ]}>
        <boxGeometry args={[sideW, 0.24, 0.08]} />
        <meshStandardMaterial color={trimColor} roughness={0.55} metalness={0.35} />
      </mesh>
      <mesh position={[openingW / 2 + sideW / 2, 0.12, -trimZ]}>
        <boxGeometry args={[sideW, 0.24, 0.08]} />
        <meshStandardMaterial color={trimColor} roughness={0.55} metalness={0.35} />
      </mesh>

      {/* Illuminated entry room signage mounted neatly inside corridor height (y = 4.98m < 5.65m ceiling) */}
      {signTex && (
        <mesh position={[0, PORTAL_DOOR_HEIGHT + 0.62, 0.33]}>
          <boxGeometry args={[4.5, 1.06, 0.07]} />
          <meshStandardMaterial
            map={signTex}
            emissive="#ffffff"
            emissiveMap={signTex}
            emissiveIntensity={0.25}
            roughness={0.5}
          />
        </mesh>
      )}
    </group>
  );
}

interface TransitionCorridorProps {
  corridor: CorridorLayout3D;
  isNearActive: boolean;
}

/**
 * Watertight, architecturally enclosed museum colonnade corridor connecting two chambers.
 * Uses exact 4-corner planar quads so even offset/angled transitions seal 100% flush
 * against both entry and exit portal jambs with zero visible void.
 */
export function TransitionCorridor({
  corridor,
  isNearActive,
}: TransitionCorridorProps) {
  const { from, to, nextCode, nextLabel, nextSubtitle, wallColor, trimColor, lightColor } =
    corridor;

  const wayfindingTex = useMemo(
    () => createWayfindingPlaqueTexture(nextCode, nextLabel, nextSubtitle, lightColor),
    [nextCode, nextLabel, nextSubtitle, lightColor],
  );

  useEffect(() => {
    return () => {
      wayfindingTex?.dispose();
    };
  }, [wayfindingTex]);

  const geometrySet = useMemo(() => {
    const halfW = CORRIDOR_OPENING_WIDTH / 2;
    const h = CORRIDOR_CEILING_HEIGHT;
    const dz = to[2] - from[2]; // negative
    const dx = to[0] - from[0];
    const safeDz = Math.abs(dz) > 0.1 ? dz : -1;

    // Extend 0.32m into both portal walls so corners overlap solidly with zero hairline cracks
    const ext = 0.32;
    const slopeXPerZ = dx / safeDz;
    const z1 = from[2] + ext;
    const x1 = from[0] + ext * slopeXPerZ;
    const z2 = to[2] - ext;
    const x2 = to[0] - ext * slopeXPerZ;

    const fl1: Vec3Tuple = [x1 - halfW, 0, z1];
    const fr1: Vec3Tuple = [x1 + halfW, 0, z1];
    const fl2: Vec3Tuple = [x2 - halfW, 0, z2];
    const fr2: Vec3Tuple = [x2 + halfW, 0, z2];

    const cl1: Vec3Tuple = [x1 - halfW, h, z1];
    const cr1: Vec3Tuple = [x1 + halfW, h, z1];
    const cl2: Vec3Tuple = [x2 - halfW, h, z2];
    const cr2: Vec3Tuple = [x2 + halfW, h, z2];

    // Inner wainscot dado band (0..1.18m) & brass chair-rail (1.18..1.25m)
    const dadoH = 1.18;
    const railH = 1.25;
    const inset = 0.04;

    const floorGeo = buildQuadGeometry(fl1, fr1, fr2, fl2);
    const ceilingGeo = buildQuadGeometry(cl1, cr2, cr1, cl2);
    const leftWallGeo = buildQuadGeometry(fl1, fl2, cl2, cl1);
    const rightWallGeo = buildQuadGeometry(fr1, cr1, cr2, fr2);

    const leftDadoGeo = buildQuadGeometry(
      [x1 - halfW + inset, 0, z1],
      [x2 - halfW + inset, 0, z2],
      [x2 - halfW + inset, dadoH, z2],
      [x1 - halfW + inset, dadoH, z1],
    );
    const rightDadoGeo = buildQuadGeometry(
      [x1 + halfW - inset, 0, z1],
      [x1 + halfW - inset, dadoH, z1],
      [x2 + halfW - inset, dadoH, z2],
      [x2 + halfW - inset, 0, z2],
    );

    const leftRailGeo = buildQuadGeometry(
      [x1 - halfW + inset + 0.02, dadoH, z1],
      [x2 - halfW + inset + 0.02, dadoH, z2],
      [x2 - halfW + inset + 0.02, railH, z2],
      [x1 - halfW + inset + 0.02, railH, z1],
    );
    const rightRailGeo = buildQuadGeometry(
      [x1 + halfW - inset - 0.02, dadoH, z1],
      [x1 + halfW - inset - 0.02, railH, z1],
      [x2 + halfW - inset - 0.02, railH, z2],
      [x2 + halfW - inset - 0.02, dadoH, z2],
    );

    // Centered stone carpet runner & twin inlaid brass lines
    const runW = 1.05;
    const runnerGeo = buildQuadGeometry(
      [x1 - runW, 0.01, z1],
      [x1 + runW, 0.01, z1],
      [x2 + runW, 0.01, z2],
      [x2 - runW, 0.01, z2],
    );
    const leftBrassLine = buildQuadGeometry(
      [x1 - runW - 0.05, 0.015, z1],
      [x1 - runW, 0.015, z1],
      [x2 - runW, 0.015, z2],
      [x2 - runW - 0.05, 0.015, z2],
    );
    const rightBrassLine = buildQuadGeometry(
      [x1 + runW, 0.015, z1],
      [x1 + runW + 0.05, 0.015, z1],
      [x2 + runW + 0.05, 0.015, z2],
      [x2 + runW, 0.015, z2],
    );

    // Wall yaw angle so wall-mounted wayfinding plaque sits flush along the angled left wall
    const wallAngle = Math.atan2(dx, dz); // relative to -Z corridor progression

    return {
      floorGeo,
      ceilingGeo,
      leftWallGeo,
      rightWallGeo,
      leftDadoGeo,
      rightDadoGeo,
      leftRailGeo,
      rightRailGeo,
      runnerGeo,
      leftBrassLine,
      rightBrassLine,
      wallAngle,
    };
  }, [from, to]);

  useEffect(() => {
    return () => {
      geometrySet.floorGeo.dispose();
      geometrySet.ceilingGeo.dispose();
      geometrySet.leftWallGeo.dispose();
      geometrySet.rightWallGeo.dispose();
      geometrySet.leftDadoGeo.dispose();
      geometrySet.rightDadoGeo.dispose();
      geometrySet.leftRailGeo.dispose();
      geometrySet.rightRailGeo.dispose();
      geometrySet.runnerGeo.dispose();
      geometrySet.leftBrassLine.dispose();
      geometrySet.rightBrassLine.dispose();
    };
  }, [geometrySet]);

  const halfW = CORRIDOR_OPENING_WIDTH / 2;
  const h = CORRIDOR_CEILING_HEIGHT;
  const ribFractions = [0.22, 0.5, 0.78];
  // Mount wayfinding plaque cleanly centered inside the open wall bay between rib 1 (0.22) and rib 2 (0.50)
  const plaqueFrac = 0.36;
  const plaqueX = from[0] + (to[0] - from[0]) * plaqueFrac;
  const plaqueZ = from[2] + (to[2] - from[2]) * plaqueFrac;

  return (
    <group>
      {/* Watertight floor, ceiling, and side walls */}
      <mesh geometry={geometrySet.floorGeo} receiveShadow>
        <meshStandardMaterial color="#1a1714" roughness={0.74} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometrySet.ceilingGeo}>
        <meshStandardMaterial color="#191613" roughness={0.88} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometrySet.leftWallGeo} receiveShadow>
        <meshStandardMaterial color={wallColor} roughness={0.84} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometrySet.rightWallGeo} receiveShadow>
        <meshStandardMaterial color={wallColor} roughness={0.84} side={THREE.DoubleSide} />
      </mesh>

      {/* Architectural wainscoting dado & gleaming brass chair-rail along both corridor walls */}
      <mesh geometry={geometrySet.leftDadoGeo}>
        <meshStandardMaterial color="#161411" roughness={0.78} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometrySet.rightDadoGeo}>
        <meshStandardMaterial color="#161411" roughness={0.78} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometrySet.leftRailGeo}>
        <meshStandardMaterial
          color={trimColor}
          metalness={0.75}
          roughness={0.34}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometrySet.rightRailGeo}>
        <meshStandardMaterial
          color={trimColor}
          metalness={0.75}
          roughness={0.34}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Inlaid stone carpet runner & double brass floor inlay lines */}
      <mesh geometry={geometrySet.runnerGeo} receiveShadow>
        <meshStandardMaterial color="#27211a" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometrySet.leftBrassLine}>
        <meshStandardMaterial
          color="#d4a853"
          emissive="#d4a853"
          emissiveIntensity={0.22}
          metalness={0.8}
          roughness={0.32}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometrySet.rightBrassLine}>
        <meshStandardMaterial
          color="#d4a853"
          emissive="#d4a853"
          emissiveIntensity={0.22}
          metalness={0.8}
          roughness={0.32}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Repeating colonnade arch ribs, overhead coffered ceiling beams & brass wall sconces */}
      {ribFractions.map((frac, idx) => {
        const cx = from[0] + (to[0] - from[0]) * frac;
        const cz = from[2] + (to[2] - from[2]) * frac;
        const isMiddle = idx === 1;

        return (
          <group key={`rib-${idx}`} position={[cx, 0, cz]}>
            {/* Left & right vertical pilasters */}
            <mesh position={[-halfW + 0.14, h / 2, 0]}>
              <boxGeometry args={[0.28, h, 0.34]} />
              <meshStandardMaterial color="#2e2923" roughness={0.76} />
            </mesh>
            <mesh position={[halfW - 0.14, h / 2, 0]}>
              <boxGeometry args={[0.28, h, 0.34]} />
              <meshStandardMaterial color="#2e2923" roughness={0.76} />
            </mesh>

            {/* Pilaster brass capitals */}
            <mesh position={[-halfW + 0.16, h - 0.36, 0]}>
              <boxGeometry args={[0.34, 0.14, 0.4]} />
              <meshStandardMaterial color={trimColor} metalness={0.72} roughness={0.34} />
            </mesh>
            <mesh position={[halfW - 0.16, h - 0.36, 0]}>
              <boxGeometry args={[0.34, 0.14, 0.4]} />
              <meshStandardMaterial color={trimColor} metalness={0.72} roughness={0.34} />
            </mesh>

            {/* Overhead ceiling cross-beam + warm cove light bar */}
            <mesh position={[0, h - 0.16, 0]}>
              <boxGeometry args={[CORRIDOR_OPENING_WIDTH, 0.32, 0.36]} />
              <meshStandardMaterial color="#24201b" roughness={0.82} />
            </mesh>
            <mesh position={[0, h - 0.33, 0]}>
              <boxGeometry args={[2.2, 0.03, 0.1]} />
              <meshStandardMaterial
                color={lightColor}
                emissive={lightColor}
                emissiveIntensity={0.85}
                toneMapped={false}
              />
            </mesh>

            {/* Warm architectural brass wall sconces on left & right pilasters */}
            {[-1, 1].map((side) => (
              <group
                key={`sconce-${side}`}
                position={[side * (halfW - 0.32), 2.75, 0]}
              >
                <mesh>
                  <boxGeometry args={[0.08, 0.46, 0.16]} />
                  <meshStandardMaterial color={trimColor} metalness={0.78} roughness={0.3} />
                </mesh>
                <mesh position={[-side * 0.06, 0.04, 0]}>
                  <cylinderGeometry args={[0.055, 0.045, 0.32, 10]} />
                  <meshStandardMaterial
                    color={lightColor}
                    emissive={lightColor}
                    emissiveIntensity={1.25}
                    toneMapped={false}
                  />
                </mesh>
              </group>
            ))}

            {/* Real warm corridor illumination on middle bay when visitor is nearby */}
            {isMiddle && isNearActive && (
              <pointLight
                position={[0, 4.45, 0]}
                color={lightColor}
                intensity={11}
                distance={13}
                decay={1.65}
              />
            )}
          </group>
        );
      })}

      {/* Framed museum wayfinding plaque mounted cleanly in the open bay between pilasters */}
      {wayfindingTex && (
        <group
          position={[plaqueX + halfW - 0.1, 2.35, plaqueZ]}
          rotation={[0, -Math.PI / 2 - Math.atan2(to[0] - from[0], from[2] - to[2]), 0]}
        >
          <mesh>
            <boxGeometry args={[1.56, 0.8, 0.05]} />
            <meshStandardMaterial color={trimColor} metalness={0.72} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.032]}>
            <planeGeometry args={[1.44, 0.7]} />
            <meshStandardMaterial
              map={wayfindingTex}
              emissive="#ffffff"
              emissiveMap={wayfindingTex}
              emissiveIntensity={0.22}
              roughness={0.6}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}

interface FoyerHallProps {
  center: Vec3Tuple;
  exitPortal: Vec3Tuple;
  settings: PublicMuseumSettings;
}

export function FoyerHall({ center, exitPortal, settings }: FoyerHallProps) {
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

  const width = 12.6;
  const height = 7.4;
  const zBack = 9.5;
  const zFront = exitPortal[2]; // -6.5
  const length = zBack - zFront; // 16.0
  const midZ = (zBack + zFront) / 2; // 1.5

  return (
    <group>
      {/* Stone foyer floor & ceiling */}
      <mesh position={[center[0], 0, midZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color="#1d1a16" roughness={0.72} metalness={0.08} />
      </mesh>
      <mesh position={[center[0], height, midZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color="#181512" roughness={0.9} />
      </mesh>

      {/* Fully enclosed Left, Right, and Rear Foyer walls */}
      <mesh position={[-width / 2, height / 2, midZ]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[length, height]} />
        <meshStandardMaterial color="#25211c" roughness={0.84} />
      </mesh>
      <mesh position={[width / 2, height / 2, midZ]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[length, height]} />
        <meshStandardMaterial color="#25211c" roughness={0.84} />
      </mesh>
      <mesh position={[0, height / 2, zBack]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial color="#201c18" roughness={0.86} />
      </mesh>

      {/* Foyer brass chair rail & wainscoting along left & right walls */}
      {[-1, 1].map((side) => (
        <group key={`foyer-wall-${side}`}>
          <mesh position={[side * (width / 2 - 0.05), 0.6, midZ]}>
            <boxGeometry args={[0.1, 1.2, length]} />
            <meshStandardMaterial color="#191613" roughness={0.78} />
          </mesh>
          <mesh position={[side * (width / 2 - 0.08), 1.24, midZ]}>
            <boxGeometry args={[0.12, 0.07, length]} />
            <meshStandardMaterial color="#b98f3f" metalness={0.76} roughness={0.34} />
          </mesh>
        </group>
      ))}

      {/* Inlaid brass carpet runner */}
      <mesh position={[0, 0.008, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.1, length - 0.4]} />
        <meshStandardMaterial color="#2c241b" roughness={0.9} />
      </mesh>
      <mesh position={[-1.06, 0.012, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.05, length - 0.4]} />
        <meshStandardMaterial color="#d4a853" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[1.06, 0.012, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.05, length - 0.4]} />
        <meshStandardMaterial color="#d4a853" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* Grand foyer colonnade columns + ceiling coffer beams */}
      {[-3.2, 0.8, 4.8].map((cz) => (
        <group key={`foyer-bay-${cz}`} position={[0, 0, cz]}>
          <mesh position={[0, height - 0.2, 0]}>
            <boxGeometry args={[width, 0.36, 0.4]} />
            <meshStandardMaterial color="#2c2620" roughness={0.8} />
          </mesh>
          {[-4.3, 4.3].map((cx) => (
            <group key={`col-${cx}-${cz}`} position={[cx, 0, 0]}>
              <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.32, 0.38, height, 16]} />
                <meshStandardMaterial color="#2f2923" roughness={0.76} />
              </mesh>
              <mesh position={[0, 0.25, 0]}>
                <boxGeometry args={[0.92, 0.5, 0.92]} />
                <meshStandardMaterial color="#3c352d" roughness={0.7} />
              </mesh>
              <mesh position={[0, height - 0.3, 0]}>
                <boxGeometry args={[0.96, 0.32, 0.96]} />
                <meshStandardMaterial color="#b98f3f" metalness={0.7} roughness={0.35} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Front Foyer Exit Portal wall sealing cleanly into Corridor 1 */}
      <PortalWall
        position={exitPortal}
        width={width}
        height={height}
        wallColor="#25211c"
        trimColor="#b98f3f"
        accentColor="#d4a853"
        kind="exit"
      />

      {/* Overhead foyer title banner mounted inside the grand foyer arch */}
      {signTex && (
        <mesh position={[0, 6.25, zFront + 0.34]}>
          <boxGeometry args={[5.4, 1.32, 0.08]} />
          <meshStandardMaterial
            map={signTex}
            emissive="#ffffff"
            emissiveMap={signTex}
            emissiveIntensity={0.22}
            roughness={0.55}
          />
        </mesh>
      )}
      <pointLight position={[0, 5.8, 1.0]} color="#ffe2b0" intensity={18} distance={20} decay={1.6} />
      <pointLight position={[0, 4.8, -4.5]} color="#ffe2b0" intensity={12} distance={14} decay={1.6} />
    </group>
  );
}

interface CuratorSanctuaryProps {
  center: Vec3Tuple;
  entryPortal: Vec3Tuple;
  settings: PublicMuseumSettings;
}

export function CuratorSanctuary({
  center,
  entryPortal,
  settings,
}: CuratorSanctuaryProps) {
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

  const radius = 7.4;
  const apothem = radius * Math.cos(Math.PI / 8);
  const facetW = 2 * radius * Math.sin(Math.PI / 8) + 0.25;
  const height = 6.8;

  // 7 enclosed octagonal facets (skip facet 0 which is the +Z incoming portal wall)
  const solidFacetIndices = [1, 2, 3, 4, 5, 6, 7];

  return (
    <group>
      {/* Entry Portal sealing flush with final incoming corridor */}
      <PortalWall
        position={entryPortal}
        width={facetW + 1.2}
        height={height}
        wallColor="#231f1b"
        trimColor="#c49a48"
        accentColor="#d4a853"
        kind="entry"
        eyebrow="AKHIR TUR PAMERAN"
        title="Meja Kurator & Kolaborasi"
        subtitle={settings.photographerName}
      />

      <group position={center}>
        {/* Octagonal floor & ceiling */}
        <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 8]} receiveShadow>
          <circleGeometry args={[radius + 0.3, 8]} />
          <meshStandardMaterial color="#1b1815" roughness={0.75} />
        </mesh>
        <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]}>
          <circleGeometry args={[radius + 0.3, 8]} />
          <meshStandardMaterial color="#181512" roughness={0.88} />
        </mesh>

        {/* 7 enclosed octagonal perimeter walls */}
        {solidFacetIndices.map((idx) => {
          const theta = (idx * Math.PI) / 4; // 0 = +Z, PI = -Z
          const wx = Math.sin(theta) * apothem;
          const wz = Math.cos(theta) * apothem;
          return (
            <group key={`desk-wall-${idx}`} position={[wx, 0, wz]} rotation={[0, theta + Math.PI, 0]}>
              <mesh position={[0, height / 2, 0]} receiveShadow>
                <boxGeometry args={[facetW, height, 0.3]} />
                <meshStandardMaterial color="#231f1b" roughness={0.84} />
              </mesh>
              <mesh position={[0, 1.15, 0.16]}>
                <boxGeometry args={[facetW, 0.07, 0.06]} />
                <meshStandardMaterial color="#b98f3f" metalness={0.74} roughness={0.35} />
              </mesh>
            </group>
          );
        })}

        {/* Warm brass floor ring & ceiling oculus ring */}
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.9, 4.02, 48]} />
          <meshStandardMaterial color="#d4a853" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, height - 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.5, 0.1, 12, 32]} />
          <meshStandardMaterial
            color="#d4a853"
            emissive="#ffe2b0"
            emissiveIntensity={0.45}
            metalness={0.75}
            roughness={0.35}
          />
        </mesh>

        {/* Back memorial signage & sculpted curator desk */}
        {signTex && (
          <mesh position={[0, 4.0, -apothem + 0.25]}>
            <boxGeometry args={[4.8, 1.2, 0.08]} />
            <meshStandardMaterial map={signTex} roughness={0.55} />
          </mesh>
        )}
        <mesh position={[0, 0.55, -1.6]}>
          <boxGeometry args={[3.2, 1.1, 1.1]} />
          <meshStandardMaterial color="#3b2c20" roughness={0.62} />
        </mesh>
        <mesh position={[0, 1.13, -1.6]}>
          <boxGeometry args={[3.35, 0.06, 1.22]} />
          <meshStandardMaterial color="#b98f3f" metalness={0.72} roughness={0.32} />
        </mesh>
        <pointLight position={[0, 5.4, 0]} color="#ffdfb0" intensity={18} distance={18} decay={1.6} />
      </group>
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
    exitPortal,
    hasCentralMonolith,
    monolithCenter,
    monolithSize,
    isRotunda,
    rotundaRadius,
    rotundaApothem,
    leftPilasterZs,
    rightPilasterZs,
    artworks,
  } = roomLayout;

  const isNearActive =
    activeRoomIndex === -1 ? index === 0 : Math.abs(index - activeRoomIndex) <= 1;

  const ribCount = Math.max(4, Math.floor(length / 4.2));

  // Rotunda solid facets (indices 1,2,3 on right side and 5,6,7 on left side; 0 = +Z entry, 4 = -Z exit)
  const rotundaSolidFacets = [1, 2, 3, 5, 6, 7];
  const rotundaFacetWidth = rotundaRadius
    ? 2 * rotundaRadius * Math.sin(Math.PI / 8) + 0.35
    : 8.0;

  return (
    <group>
      {/* Room Entrance Portal Wall (seals incoming corridor cleanly) */}
      <PortalWall
        position={entryPortal}
        width={isRotunda ? rotundaFacetWidth + 0.8 : width}
        height={height}
        wallColor={wallColor}
        trimColor={preset.trimColor}
        accentColor={lightColor}
        kind="entry"
        eyebrow={`${catalogCode} · ${preset.name.toUpperCase()}`}
        title={room.title}
        subtitle={room.eraOrSubtitle}
      />

      {/* Room Exit Portal Wall (encloses back of room and seals outgoing corridor cleanly!) */}
      <PortalWall
        position={exitPortal}
        width={isRotunda ? rotundaFacetWidth + 0.8 : width}
        height={height}
        wallColor={wallColor}
        trimColor={preset.trimColor}
        accentColor={lightColor}
        kind="exit"
      />

      {/* Room Architectural Shell */}
      {isRotunda && rotundaRadius && rotundaApothem ? (
        <group position={center}>
          {/* Octagonal floor & ceiling aligned with flat +Z/-Z entrance & exit facets */}
          <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 8]} receiveShadow>
            <circleGeometry args={[rotundaRadius + 0.35, 8]} />
            <meshStandardMaterial color={preset.floorColor} roughness={0.74} />
          </mesh>
          <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]}>
            <circleGeometry args={[rotundaRadius + 0.35, 8]} />
            <meshStandardMaterial color={preset.ceilingColor} roughness={0.88} />
          </mesh>

          {/* 6 solid octagonal perimeter walls with wainscoting & brass picture rail */}
          {rotundaSolidFacets.map((idx) => {
            const theta = (idx * Math.PI) / 4;
            const wx = Math.sin(theta) * rotundaApothem;
            const wz = Math.cos(theta) * rotundaApothem;
            return (
              <group
                key={`rotunda-wall-${idx}`}
                position={[wx, 0, wz]}
                rotation={[0, theta + Math.PI, 0]}
              >
                <mesh position={[0, height / 2, 0]} receiveShadow>
                  <boxGeometry args={[rotundaFacetWidth, height, 0.32]} />
                  <meshStandardMaterial color={wallColor} roughness={0.85} />
                </mesh>
                <mesh position={[0, 0.55, 0.165]}>
                  <boxGeometry args={[rotundaFacetWidth, 1.1, 0.03]} />
                  <meshStandardMaterial color={preset.floorColor} roughness={0.78} />
                </mesh>
                <mesh position={[0, 1.12, 0.175]}>
                  <boxGeometry args={[rotundaFacetWidth, 0.06, 0.04]} />
                  <meshStandardMaterial color={preset.trimColor} metalness={0.74} roughness={0.34} />
                </mesh>
              </group>
            );
          })}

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
              intensity={20}
              distance={rotundaRadius * 2.5}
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
              {/* Overhead ceiling ribs & skylight louvers (always clear of artworks) */}
              {Array.from({ length: ribCount }, (_, i) => {
                const zOff = -length / 2 + ((i + 0.5) / ribCount) * length;
                return (
                  <group key={`atrium-ceiling-${i}`} position={[0, 0, zOff]}>
                    <mesh position={[0, height - 0.16, 0]}>
                      <boxGeometry args={[width - 0.4, 0.24, 0.28]} />
                      <meshStandardMaterial color={preset.trimColor} roughness={0.62} />
                    </mesh>
                    <mesh position={[0, height - 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
                      <planeGeometry args={[width * 0.42, 1.4]} />
                      <meshBasicMaterial color="#fff3dc" transparent opacity={0.28} />
                    </mesh>
                  </group>
                );
              })}
              {/* Collision-free left & right wall pilasters */}
              {leftPilasterZs.map((zOff, i) => (
                <mesh key={`atrium-pil-l-${i}`} position={[-width / 2 + 0.12, height / 2, zOff]}>
                  <boxGeometry args={[0.24, height, 0.34]} />
                  <meshStandardMaterial color={preset.ceilingColor} roughness={0.85} />
                </mesh>
              ))}
              {rightPilasterZs.map((zOff, i) => (
                <mesh key={`atrium-pil-r-${i}`} position={[width / 2 - 0.12, height / 2, zOff]}>
                  <boxGeometry args={[0.24, height, 0.34]} />
                  <meshStandardMaterial color={preset.ceilingColor} roughness={0.85} />
                </mesh>
              ))}
            </group>
          )}

          {preset.architectureKind === 'ribbed-corridor' && (
            <group>
              {/* Overhead industrial beams (always clear of artworks) */}
              {Array.from({ length: ribCount }, (_, i) => {
                const zOff = -length / 2 + ((i + 0.5) / ribCount) * length;
                return (
                  <mesh key={`noir-beam-${i}`} position={[0, height - 0.18, zOff]}>
                    <boxGeometry args={[width, 0.34, 0.36]} />
                    <meshStandardMaterial color="#101217" roughness={0.75} metalness={0.35} />
                  </mesh>
                );
              })}
              {/* Collision-free left & right industrial wall pilasters */}
              {leftPilasterZs.map((zOff, i) => (
                <mesh key={`noir-pil-l-${i}`} position={[-width / 2 + 0.14, height / 2, zOff]}>
                  <boxGeometry args={[0.28, height, 0.34]} />
                  <meshStandardMaterial color="#14171d" roughness={0.75} metalness={0.3} />
                </mesh>
              ))}
              {rightPilasterZs.map((zOff, i) => (
                <mesh key={`noir-pil-r-${i}`} position={[width / 2 - 0.14, height / 2, zOff]}>
                  <boxGeometry args={[0.28, height, 0.34]} />
                  <meshStandardMaterial color="#14171d" roughness={0.75} metalness={0.3} />
                </mesh>
              ))}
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
              {[-1, 1].map((side) => (
                <group key={`salon-side-${side}`}>
                  <mesh position={[side * (width / 2 - 0.02), 0.55, 0]}>
                    <boxGeometry args={[0.04, 1.1, length]} />
                    <meshStandardMaterial color="#241918" roughness={0.75} />
                  </mesh>
                  <mesh position={[side * (width / 2 - 0.03), 1.12, 0]}>
                    <boxGeometry args={[0.05, 0.06, length]} />
                    <meshStandardMaterial color={preset.trimColor} metalness={0.72} roughness={0.34} />
                  </mesh>
                  <mesh position={[side * (width / 2 - 0.03), height - 0.85, 0]}>
                    <boxGeometry args={[0.05, 0.06, length]} />
                    <meshStandardMaterial color={preset.trimColor} metalness={0.78} roughness={0.3} />
                  </mesh>
                </group>
              ))}
            </group>
          )}

          {preset.architectureKind === 'monolith-gallery' && (
            <group>
              <mesh position={[0, height - 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <planeGeometry args={[width * 0.52, length - 3]} />
                <meshBasicMaterial color="#f6f2e9" transparent opacity={0.22} />
              </mesh>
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

import * as THREE from 'three';
import type {
  ArtworkPlacement3D,
  MuseumWorldLayout,
  RailStop,
  RoomLayout3D,
  Vec3Tuple,
} from './museum-layout';

export interface CameraRailSample {
  progress: number;
  position: Vec3Tuple;
  lookAt: Vec3Tuple;
  activeRoomId: string | null;
  activeRoomIndex: number;
  activeArtworkId: string | null;
  activeArtworkPlacement: ArtworkPlacement3D | null;
  atFoyer: boolean;
  atCuratorDesk: boolean;
  ambientColor: string;
  fogColor: string;
  ambientIntensity: number;
  dustColor: string;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerpHexColor(aHex: string, bHex: string, t: number): string {
  const cA = new THREE.Color(aHex);
  const cB = new THREE.Color(bHex);
  cA.lerp(cB, clamp01(t));
  return `#${cA.getHexString()}`;
}

function lerpVec3(a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function catmullRomPoint(
  p0: Vec3Tuple,
  p1: Vec3Tuple,
  p2: Vec3Tuple,
  p3: Vec3Tuple,
  t: number,
): Vec3Tuple {
  const t2 = t * t;
  const t3 = t2 * t;
  const calc = (v0: number, v1: number, v2: number, v3: number) =>
    0.5 *
    (2 * v1 +
      (-v0 + v2) * t +
      (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 +
      (-v0 + 3 * v1 - 3 * v2 + v3) * t3);
  return [
    calc(p0[0], p1[0], p2[0], p3[0]),
    calc(p0[1], p1[1], p2[1], p3[1]),
    calc(p0[2], p1[2], p2[2], p3[2]),
  ];
}

/**
 * Sample camera position, lookAt target, active room, active artwork dwell zone,
 * and crossfaded lighting atmosphere for normalized scroll progress t in [0, 1].
 */
export function sampleCameraRail(
  layout: MuseumWorldLayout,
  rawProgress: number,
): CameraRailSample {
  const progress = clamp01(rawProgress);
  const stops = layout.stops;

  if (stops.length === 0) {
    return {
      progress: 0,
      position: [0, 2.35, 6.2],
      lookAt: [0, 2.5, -5.5],
      activeRoomId: null,
      activeRoomIndex: -1,
      activeArtworkId: null,
      activeArtworkPlacement: null,
      atFoyer: true,
      atCuratorDesk: false,
      ambientColor: '#fff2dc',
      fogColor: '#141311',
      ambientIntensity: 0.6,
      dustColor: '#d4a853',
    };
  }

  // Locate segment [i, i + 1] containing progress
  let segIdx = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    if (progress >= stops[i].t && progress <= stops[i + 1].t) {
      segIdx = i;
      break;
    }
    if (progress > stops[i + 1].t) {
      segIdx = i + 1;
    }
  }

  const s1: RailStop = stops[segIdx];
  const s2: RailStop = stops[Math.min(stops.length - 1, segIdx + 1)];
  const s0: RailStop = stops[Math.max(0, segIdx - 1)];
  const s3: RailStop = stops[Math.min(stops.length - 1, segIdx + 2)];

  const span = s2.t - s1.t;
  const localRaw = span > 1e-6 ? clamp01((progress - s1.t) / span) : 0;
  // Smooth dwell curve: slows gently near artwork stops so admiring feels effortless
  const localT = smoothstep(localRaw);

  const position =
    s1 === s2
      ? s1.cameraPos
      : catmullRomPoint(s0.cameraPos, s1.cameraPos, s2.cameraPos, s3.cameraPos, localT);

  const lookAt =
    s1 === s2 ? s1.lookAt : lerpVec3(s1.lookAt, s2.lookAt, localT);

  // Determine active room
  let activeRoom: RoomLayout3D | null = null;
  let activeRoomIndex = -1;
  for (let i = 0; i < layout.rooms.length; i++) {
    const r = layout.rooms[i];
    if (progress >= r.tStart - 0.015 && progress < r.tEnd) {
      activeRoom = r;
      activeRoomIndex = i;
      break;
    }
  }

  const atFoyer = progress < (layout.rooms[0]?.tStart ?? 0.5) * 0.55;
  const lastStop = stops[stops.length - 1];
  const atCuratorDesk =
    layout.rooms.length === 0
      ? progress > 0.72
      : progress >= lastStop.t - 0.032;

  if (atCuratorDesk) {
    activeRoom = null;
    activeRoomIndex = -1;
  }

  // Detect nearest artwork inside dwell window
  let activeArtworkPlacement: ArtworkPlacement3D | null = null;
  const dwellRadius = Math.min(0.032, 0.45 / Math.max(stops.length, 4));
  let bestDist = dwellRadius;
  if (activeRoom) {
    for (const art of activeRoom.artworks) {
      const dist = Math.abs(progress - art.stopT);
      if (dist < bestDist) {
        bestDist = dist;
        activeArtworkPlacement = art;
      }
    }
  }

  // Smooth atmosphere crossfade between rooms
  let ambientColor = '#ffe7c4';
  let fogColor = '#161412';
  let ambientIntensity = 0.62;
  let dustColor = '#d4a853';

  if (activeRoom) {
    const currentPreset = activeRoom.preset;
    ambientColor = currentPreset.ambientColor;
    fogColor = currentPreset.fogColor;
    ambientIntensity = currentPreset.ambientIntensity;
    dustColor = currentPreset.dustColor;

    const nextRoom = layout.rooms[activeRoomIndex + 1];
    if (nextRoom) {
      const blendStart = activeRoom.tEnd - 0.035;
      if (progress > blendStart) {
        const blendT = clamp01((progress - blendStart) / 0.035);
        ambientColor = lerpHexColor(ambientColor, nextRoom.preset.ambientColor, blendT);
        fogColor = lerpHexColor(fogColor, nextRoom.preset.fogColor, blendT);
        dustColor = lerpHexColor(dustColor, nextRoom.preset.dustColor, blendT);
        ambientIntensity =
          ambientIntensity +
          (nextRoom.preset.ambientIntensity - ambientIntensity) * blendT;
      }
    }
  } else if (!atFoyer && layout.rooms.length > 0) {
    // Transitioning into Curator Desk
    const lastPreset = layout.rooms[layout.rooms.length - 1].preset;
    fogColor = lerpHexColor(lastPreset.fogColor, '#141311', 0.8);
    ambientColor = '#ffe6c2';
    ambientIntensity = 0.58;
    dustColor = '#d4a853';
  }

  return {
    progress,
    position,
    lookAt,
    activeRoomId: activeRoom?.room.id ?? null,
    activeRoomIndex,
    activeArtworkId: activeArtworkPlacement?.artwork.id ?? null,
    activeArtworkPlacement,
    atFoyer,
    atCuratorDesk,
    ambientColor,
    fogColor,
    ambientIntensity,
    dustColor,
  };
}

export function resolveInitialProgressForRoomSlug(
  layout: MuseumWorldLayout,
  slug: string | null | undefined,
): number {
  if (!slug) return 0;
  const matched = layout.rooms.find((r) => r.room.slug === slug);
  return matched ? matched.tStart : 0;
}

export function findNextStopProgress(
  layout: MuseumWorldLayout,
  currentProgress: number,
  direction: 1 | -1,
): number {
  const stops = layout.stops;
  if (stops.length === 0) return 0;
  const eps = 0.008;
  if (direction === 1) {
    const next = stops.find((s) => s.t > currentProgress + eps);
    return next ? next.t : 1;
  }
  const prevStops = stops.filter((s) => s.t < currentProgress - eps);
  return prevStops.length > 0 ? prevStops[prevStops.length - 1].t : 0;
}

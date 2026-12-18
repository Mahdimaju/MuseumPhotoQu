import { getRoomPreset, type RoomPresetConfig } from '@/lib/museum/presets';
import type {
  Artwork,
  DisplayScale,
  ExhibitionRoom,
  Room,
  WallPlacement,
} from '@/lib/museum/types';

export type Vec3Tuple = [number, number, number];

export const CORRIDOR_OPENING_WIDTH = 5.2;
export const CORRIDOR_CEILING_HEIGHT = 5.65;
export const PORTAL_DOOR_HEIGHT = 4.35;

export interface ArtworkPlacement3D {
  artwork: Artwork;
  roomId: string;
  catalogCode: string;
  position: Vec3Tuple;
  rotationY: number;
  width: number;
  height: number;
  cameraPos: Vec3Tuple;
  lookAt: Vec3Tuple;
  stopT: number;
  wallSide: Exclude<WallPlacement, 'auto'>;
}

export interface FloorPlanNode {
  id: string;
  label: string;
  catalogCode: string;
  kind: 'foyer' | 'room' | 'curator-desk';
  slug?: string;
  presetName?: string;
  accentColor: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tStart: number;
  tEnd: number;
  isRotunda?: boolean;
}

export interface CorridorLayout3D {
  id: string;
  from: Vec3Tuple;
  to: Vec3Tuple;
  fromRoomIndex: number;
  toRoomIndex: number;
  nextLabel: string;
  nextCode: string;
  nextSubtitle: string;
  wallColor: string;
  trimColor: string;
  lightColor: string;
}

export interface RoomLayout3D {
  room: Room;
  index: number;
  catalogCode: string;
  preset: RoomPresetConfig;
  wallColor: string;
  lightColor: string;
  center: Vec3Tuple;
  width: number;
  height: number;
  length: number;
  zStart: number;
  zEnd: number;
  entryPortal: Vec3Tuple;
  exitPortal: Vec3Tuple;
  hasCentralMonolith: boolean;
  monolithCenter?: Vec3Tuple;
  monolithSize?: Vec3Tuple;
  isRotunda: boolean;
  rotundaRadius?: number;
  rotundaApothem?: number;
  leftPilasterZs: number[];
  rightPilasterZs: number[];
  artworks: ArtworkPlacement3D[];
  tStart: number;
  tEnd: number;
}

export interface RailStop {
  id: string;
  kind: 'foyer' | 'room-entry' | 'artwork' | 'corridor' | 'curator-desk';
  label: string;
  t: number;
  roomId: string | null;
  artworkId: string | null;
  cameraPos: Vec3Tuple;
  lookAt: Vec3Tuple;
}

export interface MuseumWorldLayout {
  rooms: RoomLayout3D[];
  corridors: CorridorLayout3D[];
  stops: RailStop[];
  foyerCenter: Vec3Tuple;
  foyerExitPortal: Vec3Tuple;
  deskCenter: Vec3Tuple;
  deskEntryPortal: Vec3Tuple;
  floorPlanNodes: FloorPlanNode[];
  floorPlanRailPoints: Array<{ x: number; y: number; t: number }>;
  totalArtworks: number;
}

const SCALE_MAX_SIDE: Record<DisplayScale, number> = {
  centerpiece: 3.1,
  standard: 2.35,
  intimate: 1.7,
};

export function computeArtworkDimensions(
  aspectRatio: number,
  displayScale: DisplayScale,
): { width: number; height: number } {
  const safeAspect = Math.min(2.6, Math.max(0.45, aspectRatio || 1.5));
  const maxSide = SCALE_MAX_SIDE[displayScale] ?? 2.35;
  if (safeAspect >= 1) {
    return {
      width: Number(maxSide.toFixed(3)),
      height: Number((maxSide / safeAspect).toFixed(3)),
    };
  }
  return {
    width: Number((maxSide * safeAspect).toFixed(3)),
    height: Number(maxSide.toFixed(3)),
  };
}

function resolveWallSide(
  artwork: Artwork,
  index: number,
  preset: RoomPresetConfig,
): Exclude<WallPlacement, 'auto'> {
  if (artwork.wallPlacement !== 'auto') {
    return artwork.wallPlacement;
  }
  const cycle = preset.defaultPlacementCycle;
  return cycle[index % cycle.length];
}

function getRoomBaseDimensions(
  preset: RoomPresetConfig,
  artworkCount: number,
): {
  width: number;
  height: number;
  length: number;
  rotundaRadius?: number;
  rotundaApothem?: number;
} {
  if (preset.architectureKind === 'octagonal-rotunda') {
    const radius = Math.max(
      9.4,
      Number(((Math.max(artworkCount, 3) * 3.05) / (Math.PI * 1.36)).toFixed(2)),
    );
    const apothem = Number((radius * Math.cos(Math.PI / 8)).toFixed(3));
    return {
      width: Number((apothem * 2).toFixed(2)),
      height: 7.4,
      length: Number((apothem * 2).toFixed(2)),
      rotundaRadius: radius,
      rotundaApothem: apothem,
    };
  }

  if (preset.architectureKind === 'monolith-gallery') {
    return {
      width: 13.4,
      height: 6.8,
      length: Math.max(19, 9.5 + artworkCount * 4.2),
    };
  }

  if (preset.architectureKind === 'vaulted-atrium') {
    return {
      width: 12.6,
      height: 7.8,
      length: Math.max(17, 8 + artworkCount * 4.4),
    };
  }

  if (preset.architectureKind === 'ribbed-corridor') {
    return {
      width: 9.8,
      height: 6.2,
      length: Math.max(17, 8 + artworkCount * 4.4),
    };
  }

  // wainscot-salon
  return {
    width: 11.4,
    height: 6.6,
    length: Math.max(17, 8 + artworkCount * 4.4),
  };
}

function computeClearWallPilasters(
  centerZ: number,
  length: number,
  wallArtworks: ArtworkPlacement3D[],
): number[] {
  const halfLen = length / 2;
  const pilasterHalfThickness = 0.2;
  const clearanceMargin = 0.5;
  const frameAndPlaquePad = 0.72; // covers max mat + frame border + adjacent wall plaque

  const blockedIntervals = wallArtworks.map((art) => {
    const localZ = art.position[2] - centerZ;
    const halfSpan =
      art.width / 2 + frameAndPlaquePad + clearanceMargin + pilasterHalfThickness;
    return { min: localZ - halfSpan, max: localZ + halfSpan };
  });

  const isClear = (localZ: number) =>
    localZ >= -halfLen + 0.45 &&
    localZ <= halfLen - 0.45 &&
    blockedIntervals.every((b) => localZ < b.min || localZ > b.max);

  // Build architectural candidate positions: corners, regular ceiling-rib bays, and midpoints between wall artworks
  const ribCount = Math.max(4, Math.floor(length / 4.2));
  const candidates: number[] = [-halfLen + 0.55, halfLen - 0.55];
  for (let i = 0; i < ribCount; i++) {
    candidates.push(-halfLen + ((i + 0.5) / ribCount) * length);
  }
  const sortedArts = [...wallArtworks].sort((a, b) => a.position[2] - b.position[2]);
  for (let i = 0; i < sortedArts.length - 1; i++) {
    const mid = (sortedArts[i].position[2] + sortedArts[i + 1].position[2]) / 2 - centerZ;
    candidates.push(mid);
  }

  candidates.sort((a, b) => a - b);

  const selected: number[] = [];
  for (const z of candidates) {
    if (!isClear(z)) continue;
    if (selected.some((existing) => Math.abs(existing - z) < 2.1)) continue;
    selected.push(Number(z.toFixed(3)));
  }
  return selected;
}

const ROOM_X_OFFSETS = [0, 2.3, -2.1, 2.2, -1.2, 2.0, -1.9, 1.7, -1.3, 0];
const DESK_SANCTUARY_RADIUS = 7.4;
const DESK_SANCTUARY_APOTHEM = Number(
  (DESK_SANCTUARY_RADIUS * Math.cos(Math.PI / 8)).toFixed(3),
);

export function buildMuseumLayout(rooms: ExhibitionRoom[]): MuseumWorldLayout {
  const foyerCenter: Vec3Tuple = [0, 0, 2];
  const foyerExitPortal: Vec3Tuple = [0, 0, -6.5];

  const rawStops: Array<Omit<RailStop, 't'> & { weight: number }> = [
    {
      id: 'stop-foyer',
      kind: 'foyer',
      label: 'Foyer Museum',
      roomId: null,
      artworkId: null,
      cameraPos: [0, 2.35, 6.2],
      lookAt: [0, 2.6, -6.5],
      weight: 0,
    },
  ];

  const roomLayouts: RoomLayout3D[] = [];
  let currentZ = foyerExitPortal[2];
  let totalArtworks = 0;

  rooms.forEach((exhibitionRoom, roomIdx) => {
    const preset = getRoomPreset(exhibitionRoom.preset);
    const orderedArtworks = [...exhibitionRoom.artworks].sort(
      (a, b) => a.order - b.order,
    );
    totalArtworks += orderedArtworks.length;

    const dims = getRoomBaseDimensions(preset, orderedArtworks.length);
    const roomX = ROOM_X_OFFSETS[roomIdx % ROOM_X_OFFSETS.length];
    const transitionGap = roomIdx === 0 ? 7.5 : 10.0;
    const zStart = currentZ - transitionGap;
    const zEnd = zStart - dims.length;
    const centerZ = (zStart + zEnd) / 2;

    const isRotunda = preset.architectureKind === 'octagonal-rotunda';
    const hasCentralMonolith = preset.architectureKind === 'monolith-gallery';
    const monolithCenter: Vec3Tuple | undefined = hasCentralMonolith
      ? [roomX - 0.3, 2.35, centerZ + dims.length * 0.14]
      : undefined;
    const monolithSize: Vec3Tuple | undefined = hasCentralMonolith
      ? [4.8, 4.7, 0.7]
      : undefined;

    const entryPortal: Vec3Tuple = [roomX, 0, zStart];
    const exitPortal: Vec3Tuple = [roomX, 0, zEnd];
    const catalogCode = `R.${String(roomIdx + 1).padStart(2, '0')}`;

    const entryStopIdx = rawStops.length;
    rawStops.push({
      id: `stop-room-entry-${exhibitionRoom.id}`,
      kind: 'room-entry',
      label: exhibitionRoom.title,
      roomId: exhibitionRoom.id,
      artworkId: null,
      cameraPos: [roomX, 2.35, zStart + 1.6],
      lookAt: [roomX, 2.55, zStart - 6.5],
      weight: 1.05,
    });

    const placedArtworks: ArtworkPlacement3D[] = [];
    const artworkStopIndices: number[] = [];

    if (isRotunda && dims.rotundaApothem) {
      // Mount artworks strictly on the 6 solid octagonal wall facets, never across the +Z entry or -Z exit doorways.
      // Solid facet normal angles from center:
      // +3*PI/4 (left-front), +PI/2 (left-mid), +PI/4 (left-far), -PI/4 (right-far), -PI/2 (right-mid), -3*PI/4 (right-front)
      // Order clockwise along left arc then right arc so the tour flows naturally from entrance to exit.
      const solidFacetAngles = [
        (3 * Math.PI) / 4,
        Math.PI / 2,
        Math.PI / 4,
        -Math.PI / 4,
        -Math.PI / 2,
        -(3 * Math.PI) / 4,
      ];
      const wallDist = dims.rotundaApothem - 0.24;
      const count = orderedArtworks.length;

      // Pick balanced facets when count <= 6 (e.g., for 3 artworks: left-mid, left-far, right-far)
      const chosenIndicesForSmall: Record<number, number[]> = {
        1: [1],
        2: [1, 4],
        3: [1, 2, 3],
        4: [0, 2, 3, 5],
        5: [0, 1, 2, 3, 4],
        6: [0, 1, 2, 3, 4, 5],
      };

      orderedArtworks.forEach((artwork, artIdx) => {
        const facetSlotIdx =
          count <= 6
            ? (chosenIndicesForSmall[count]?.[artIdx] ?? artIdx % 6)
            : Math.floor((artIdx * 6) / count);
        const facetAngle = solidFacetAngles[facetSlotIdx % 6];

        // If 2 artworks share a single wide facet (when count > 6), offset laterally along the facet tangent
        const sameFacetSiblings = orderedArtworks.filter((_, j) => {
          const jSlot =
            count <= 6
              ? (chosenIndicesForSmall[count]?.[j] ?? j % 6)
              : Math.floor((j * 6) / count);
          return jSlot === facetSlotIdx;
        });
        const localPosInFacet = sameFacetSiblings.findIndex((a) => a.id === artwork.id);
        const tangentOffset =
          sameFacetSiblings.length <= 1
            ? 0
            : (localPosInFacet === 0 ? -1.45 : 1.45);

        // Radial direction from rotunda center toward wall facet:
        // angle = 0 is -Z (exit), +PI/2 is -X (left), -PI/2 is +X (right), PI is +Z (entry)
        const dirX = -Math.sin(facetAngle);
        const dirZ = -Math.cos(facetAngle);
        const tanX = Math.cos(facetAngle);
        const tanZ = -Math.sin(facetAngle);

        const artX = roomX + dirX * wallDist + tanX * tangentOffset;
        const artZ = centerZ + dirZ * wallDist + tanZ * tangentOffset;
        const artY = 2.55;
        // Face cleanly inward perpendicular to the flat wall facet
        const rotY = Math.atan2(-dirX, -dirZ);
        const { width, height } = computeArtworkDimensions(
          artwork.aspectRatio,
          artwork.displayScale,
        );

        const viewDist = Math.max(3.4, Math.min(4.8, width * 1.15 + 1.45));
        const camX = artX - dirX * viewDist;
        const camZ = artZ - dirZ * viewDist;

        artworkStopIndices.push(rawStops.length);
        rawStops.push({
          id: `stop-art-${artwork.id}`,
          kind: 'artwork',
          label: artwork.title,
          roomId: exhibitionRoom.id,
          artworkId: artwork.id,
          cameraPos: [camX, 2.35, camZ],
          lookAt: [artX, artY, artZ],
          weight: 1.0,
        });

        placedArtworks.push({
          artwork,
          roomId: exhibitionRoom.id,
          catalogCode: `K.${String(roomIdx + 1).padStart(2, '0')}-${String(artIdx + 1).padStart(2, '0')}`,
          position: [artX, artY, artZ],
          rotationY: rotY,
          width,
          height,
          cameraPos: [camX, 2.35, camZ],
          lookAt: [artX, artY, artZ],
          stopT: 0,
          wallSide: resolveWallSide(artwork, artIdx, preset),
        });
      });
    } else {
      const usableLength = dims.length - 6.8;
      let monolithFrontUsed = false;

      orderedArtworks.forEach((artwork, artIdx) => {
        const side = resolveWallSide(artwork, artIdx, preset);
        const { width, height } = computeArtworkDimensions(
          artwork.aspectRatio,
          artwork.displayScale,
        );

        let artX: number;
        let artY = 2.48;
        let artZ: number;
        let rotY: number;
        let camX: number;
        let camZ: number;

        if (
          hasCentralMonolith &&
          monolithCenter &&
          monolithSize &&
          side === 'center' &&
          !monolithFrontUsed
        ) {
          monolithFrontUsed = true;
          artX = monolithCenter[0];
          artY = 2.55;
          artZ = monolithCenter[2] + monolithSize[2] / 2 + 0.08;
          rotY = 0;
          const viewDist = Math.max(3.8, width * 1.25 + 1.5);
          camX = artX + 0.55;
          camZ = artZ + viewDist;
        } else {
          const effectiveSide =
            side === 'center' ? (artIdx % 2 === 0 ? 'left' : 'right') : side;
          const frac =
            orderedArtworks.length <= 1
              ? 0.5
              : artIdx / (orderedArtworks.length - 1);
          artZ = zStart - 3.6 - frac * usableLength;
          const halfW = dims.width / 2 - 0.16;
          artX = effectiveSide === 'left' ? roomX - halfW : roomX + halfW;
          rotY = effectiveSide === 'left' ? Math.PI / 2 : -Math.PI / 2;

          if (preset.architectureKind === 'wainscot-salon') {
            artY = artIdx % 2 === 0 ? 2.58 : 2.36;
          }

          const viewDist = Math.max(
            3.35,
            Math.min(dims.width * 0.44, width * 1.15 + 1.55),
          );
          camX = effectiveSide === 'left' ? artX + viewDist : artX - viewDist;
          if (
            hasCentralMonolith &&
            monolithCenter &&
            Math.abs(artZ - monolithCenter[2]) < 3.4
          ) {
            camX = effectiveSide === 'right' ? roomX + 3.1 : roomX - 3.1;
          }
          camZ = artZ + 0.85;
        }

        artworkStopIndices.push(rawStops.length);
        rawStops.push({
          id: `stop-art-${artwork.id}`,
          kind: 'artwork',
          label: artwork.title,
          roomId: exhibitionRoom.id,
          artworkId: artwork.id,
          cameraPos: [camX, 2.35, camZ],
          lookAt: [artX, artY, artZ],
          weight: 1.0,
        });

        placedArtworks.push({
          artwork,
          roomId: exhibitionRoom.id,
          catalogCode: `K.${String(roomIdx + 1).padStart(2, '0')}-${String(artIdx + 1).padStart(2, '0')}`,
          position: [artX, artY, artZ],
          rotationY: rotY,
          width,
          height,
          cameraPos: [camX, 2.35, camZ],
          lookAt: [artX, artY, artZ],
          stopT: 0,
          wallSide: side,
        });
      });
    }

    // Center exit waypoint so camera glides cleanly through the enclosed corridor doorway without ever clipping walls
    const nextRoomX =
      roomIdx < rooms.length - 1
        ? ROOM_X_OFFSETS[(roomIdx + 1) % ROOM_X_OFFSETS.length]
        : 0;
    const corridorGapOut = 10.0;
    rawStops.push({
      id: `stop-corridor-out-${exhibitionRoom.id}`,
      kind: 'corridor',
      label: `Lorong dari ${exhibitionRoom.title}`,
      roomId: exhibitionRoom.id,
      artworkId: null,
      cameraPos: [roomX, 2.35, zEnd + 1.1],
      lookAt: [nextRoomX, 2.6, zEnd - corridorGapOut],
      weight: 0.72,
    });

    const leftWallArts = isRotunda
      ? []
      : placedArtworks.filter((a) => a.rotationY > 0.5);
    const rightWallArts = isRotunda
      ? []
      : placedArtworks.filter((a) => a.rotationY < -0.5);
    const leftPilasterZs = isRotunda
      ? []
      : computeClearWallPilasters(centerZ, dims.length, leftWallArts);
    const rightPilasterZs = isRotunda
      ? []
      : computeClearWallPilasters(centerZ, dims.length, rightWallArts);

    roomLayouts.push({
      room: exhibitionRoom,
      index: roomIdx,
      catalogCode,
      preset,
      wallColor: exhibitionRoom.wallColorOverride || preset.wallColor,
      lightColor: exhibitionRoom.lightColorOverride || preset.spotColor,
      center: [roomX, 0, centerZ],
      width: dims.width,
      height: dims.height,
      length: dims.length,
      zStart,
      zEnd,
      entryPortal,
      exitPortal,
      hasCentralMonolith,
      monolithCenter,
      monolithSize,
      isRotunda,
      rotundaRadius: dims.rotundaRadius,
      rotundaApothem: dims.rotundaApothem,
      leftPilasterZs,
      rightPilasterZs,
      artworks: placedArtworks,
      tStart: entryStopIdx,
      tEnd: rawStops.length - 1,
    });

    placedArtworks.forEach((placement, idx) => {
      placement.stopT = artworkStopIndices[idx];
    });

    currentZ = zEnd;
  });

  // Concluding Curator Desk Sanctuary (enclosed octagonal chamber)
  const finalCorridorGap = 9.5;
  const deskEntryZ = currentZ - finalCorridorGap;
  const deskZ = deskEntryZ - DESK_SANCTUARY_APOTHEM;
  const deskCenter: Vec3Tuple = [0, 0, deskZ];
  const deskEntryPortal: Vec3Tuple = [0, 0, deskEntryZ];

  rawStops.push({
    id: 'stop-curator-desk',
    kind: 'curator-desk',
    label: 'Meja Kurator & Kontak',
    roomId: null,
    artworkId: null,
    cameraPos: [0, 2.35, deskZ + 4.4],
    lookAt: [0, 2.5, deskZ - 4.2],
    weight: 1.15,
  });

  // Build explicit enclosed corridor descriptors between every pair of chambers
  const corridors: CorridorLayout3D[] = [];
  if (roomLayouts.length > 0) {
    const first = roomLayouts[0];
    corridors.push({
      id: 'corridor-foyer-to-0',
      from: foyerExitPortal,
      to: first.entryPortal,
      fromRoomIndex: -1,
      toRoomIndex: 0,
      nextLabel: first.room.title,
      nextCode: first.catalogCode,
      nextSubtitle: first.room.eraOrSubtitle,
      wallColor: '#25211c',
      trimColor: '#b98f3f',
      lightColor: '#ffe3b3',
    });

    for (let i = 0; i < roomLayouts.length - 1; i++) {
      const fromRoom = roomLayouts[i];
      const toRoom = roomLayouts[i + 1];
      corridors.push({
        id: `corridor-${fromRoom.room.id}-to-${toRoom.room.id}`,
        from: fromRoom.exitPortal,
        to: toRoom.entryPortal,
        fromRoomIndex: i,
        toRoomIndex: i + 1,
        nextLabel: toRoom.room.title,
        nextCode: toRoom.catalogCode,
        nextSubtitle: toRoom.room.eraOrSubtitle,
        wallColor: '#221f1b',
        trimColor: toRoom.preset.trimColor,
        lightColor: toRoom.lightColor,
      });
    }

    const last = roomLayouts[roomLayouts.length - 1];
    corridors.push({
      id: 'corridor-last-to-desk',
      from: last.exitPortal,
      to: deskEntryPortal,
      fromRoomIndex: roomLayouts.length - 1,
      toRoomIndex: roomLayouts.length,
      nextLabel: 'Meja Kurator & Kolaborasi',
      nextCode: 'END',
      nextSubtitle: 'Profil Fotografer & Pesan',
      wallColor: '#1f1c18',
      trimColor: '#c49a48',
      lightColor: '#ffe2b0',
    });
  } else {
    corridors.push({
      id: 'corridor-foyer-to-desk',
      from: foyerExitPortal,
      to: deskEntryPortal,
      fromRoomIndex: -1,
      toRoomIndex: 0,
      nextLabel: 'Meja Kurator & Kolaborasi',
      nextCode: 'END',
      nextSubtitle: 'Profil Fotografer & Pesan',
      wallColor: '#1f1c18',
      trimColor: '#c49a48',
      lightColor: '#ffe2b0',
    });
  }

  // Normalize cumulative progress t in [0, 1]
  let totalWeight = 0;
  const cumulativeWeights = rawStops.map((stop, idx) => {
    if (idx > 0) {
      totalWeight += stop.weight;
    }
    return totalWeight;
  });
  const safeTotal = totalWeight > 0 ? totalWeight : 1;

  const stops: RailStop[] = rawStops.map((stop, idx) => ({
    id: stop.id,
    kind: stop.kind,
    label: stop.label,
    t:
      idx === rawStops.length - 1
        ? 1
        : Number((cumulativeWeights[idx] / safeTotal).toFixed(5)),
    roomId: stop.roomId,
    artworkId: stop.artworkId,
    cameraPos: stop.cameraPos,
    lookAt: stop.lookAt,
  }));

  roomLayouts.forEach((rl, roomIdx) => {
    const startStopIdx = rl.tStart;
    const nextRoomStartIdx =
      roomIdx < roomLayouts.length - 1
        ? roomLayouts[roomIdx + 1].tStart
        : stops.length - 1;
    rl.tStart = stops[startStopIdx]?.t ?? 0;
    rl.tEnd = stops[nextRoomStartIdx]?.t ?? 1;
    rl.artworks.forEach((art) => {
      art.stopT = stops[art.stopT]?.t ?? rl.tStart;
    });
  });

  // Normalized 2D architectural floorplan coordinates
  const zMin = deskZ - DESK_SANCTUARY_APOTHEM - 2;
  const zMax = foyerCenter[2] + 8;
  const zSpan = Math.max(10, zMax - zMin);

  const xValues = [
    foyerCenter[0] - 6.3,
    foyerCenter[0] + 6.3,
    deskCenter[0] - DESK_SANCTUARY_APOTHEM,
    deskCenter[0] + DESK_SANCTUARY_APOTHEM,
    ...roomLayouts.flatMap((r) => [
      r.center[0] - r.width / 2,
      r.center[0] + r.width / 2,
    ]),
  ];
  const xMin = Math.min(...xValues) - 2;
  const xMax = Math.max(...xValues) + 2;
  const xSpan = Math.max(12, xMax - xMin);

  const svgWidth = 880;
  const svgHeight = 250;
  const padX = 36;
  const padY = 26;

  const mapZToSvgX = (z: number) =>
    padX + ((zMax - z) / zSpan) * (svgWidth - padX * 2);
  const mapXToSvgY = (x: number) =>
    padY + ((x - xMin) / xSpan) * (svgHeight - padY * 2);

  const floorPlanNodes: FloorPlanNode[] = [
    {
      id: 'node-foyer',
      label: 'Foyer',
      catalogCode: '00',
      kind: 'foyer',
      accentColor: '#d4a853',
      x: mapZToSvgX(foyerCenter[2] + 6),
      y: mapXToSvgY(-6.3),
      width: Math.max(36, (14.5 / zSpan) * (svgWidth - padX * 2)),
      height: Math.max(46, (12.6 / xSpan) * (svgHeight - padY * 2)),
      tStart: 0,
      tEnd: roomLayouts[0]?.tStart ?? 0.5,
    },
    ...roomLayouts.map((rl) => {
      const left = mapZToSvgX(rl.zStart);
      const right = mapZToSvgX(rl.zEnd);
      const top = mapXToSvgY(rl.center[0] - rl.width / 2);
      const bottom = mapXToSvgY(rl.center[0] + rl.width / 2);
      return {
        id: rl.room.id,
        label: rl.room.title,
        catalogCode: rl.catalogCode,
        kind: 'room' as const,
        slug: rl.room.slug,
        presetName: rl.preset.name,
        accentColor: rl.lightColor,
        x: Math.min(left, right),
        y: Math.min(top, bottom),
        width: Math.max(48, Math.abs(right - left)),
        height: Math.max(48, Math.abs(bottom - top)),
        tStart: rl.tStart,
        tEnd: rl.tEnd,
        isRotunda: rl.isRotunda,
      };
    }),
    {
      id: 'node-desk',
      label: 'Meja Kurator',
      catalogCode: 'END',
      kind: 'curator-desk',
      accentColor: '#d4a853',
      x: mapZToSvgX(deskEntryZ),
      y: mapXToSvgY(-DESK_SANCTUARY_APOTHEM),
      width: Math.max(42, ((DESK_SANCTUARY_APOTHEM * 2) / zSpan) * (svgWidth - padX * 2)),
      height: Math.max(46, ((DESK_SANCTUARY_APOTHEM * 2) / xSpan) * (svgHeight - padY * 2)),
      tStart: stops[stops.length - 1]?.t ?? 1,
      tEnd: 1,
      isRotunda: true,
    },
  ];

  const floorPlanRailPoints = stops.map((stop) => ({
    x: mapZToSvgX(stop.cameraPos[2]),
    y: mapXToSvgY(stop.cameraPos[0]),
    t: stop.t,
  }));

  return {
    rooms: roomLayouts,
    corridors,
    stops,
    foyerCenter,
    foyerExitPortal,
    deskCenter,
    deskEntryPortal,
    floorPlanNodes,
    floorPlanRailPoints,
    totalArtworks,
  };
}

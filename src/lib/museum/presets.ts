import type { ArchitectureKind, RoomPresetId, WallPlacement } from './types';

export interface RoomPresetConfig {
  id: RoomPresetId;
  name: string;
  tagline: string;
  architectureKind: ArchitectureKind;
  wallColor: string;
  floorColor: string;
  ceilingColor: string;
  trimColor: string;
  ambientColor: string;
  ambientIntensity: number;
  spotColor: string;
  spotIntensity: number;
  fogColor: string;
  dustColor: string;
  swatchTextColor: string;
  defaultPlacementCycle: Exclude<WallPlacement, 'auto'>[];
}

export const ROOM_PRESETS: Record<RoomPresetId, RoomPresetConfig> = {
  'warm-atrium': {
    id: 'warm-atrium',
    name: 'Atrium Cahaya Alami',
    tagline: 'Langit-langit berkisi cahaya matahari, dinding batu travertine hangat, dan debu keemasan.',
    architectureKind: 'vaulted-atrium',
    wallColor: '#cfc5b4',
    floorColor: '#8d7d69',
    ceilingColor: '#dfd7c8',
    trimColor: '#a68d66',
    ambientColor: '#fff2dc',
    ambientIntensity: 0.72,
    spotColor: '#ffe3b3',
    spotIntensity: 2.3,
    fogColor: '#26211b',
    dustColor: '#f5d292',
    swatchTextColor: '#181614',
    defaultPlacementCycle: ['left', 'right', 'left'],
  },
  'noir-industrial': {
    id: 'noir-industrial',
    name: 'Lorong Industrial Malam',
    tagline: 'Rusuk beton gelap, rel lampu sorot tungsten dramatis, dan lantai batu berkilau lembut.',
    architectureKind: 'ribbed-corridor',
    wallColor: '#1f232a',
    floorColor: '#131519',
    ceilingColor: '#14171d',
    trimColor: '#4c5360',
    ambientColor: '#8ea3c4',
    ambientIntensity: 0.42,
    spotColor: '#ffca85',
    spotIntensity: 3.1,
    fogColor: '#0e1014',
    dustColor: '#d9b583',
    swatchTextColor: '#f5f1e8',
    defaultPlacementCycle: ['right', 'left', 'right'],
  },
  'classic-salon': {
    id: 'classic-salon',
    name: 'Salon Klasik Hangat',
    tagline: 'Dinding panel umber tua, rel gantung kuningan, dan pencahayaan intim untuk kisah manusia.',
    architectureKind: 'wainscot-salon',
    wallColor: '#362725',
    floorColor: '#241a17',
    ceilingColor: '#261d1b',
    trimColor: '#b9934c',
    ambientColor: '#f8dfc2',
    ambientIntensity: 0.56,
    spotColor: '#ffdcb0',
    spotIntensity: 2.6,
    fogColor: '#1b1413',
    dustColor: '#e6c17a',
    swatchTextColor: '#f5f1e8',
    defaultPlacementCycle: ['left', 'right', 'left'],
  },
  'brutalist-concrete': {
    id: 'brutalist-concrete',
    name: 'Galeri Beton Monolit',
    tagline: 'Dinding beton sculptural dengan partisi berdiri bebas di tengah ruang sehingga langkah kamera membelok.',
    architectureKind: 'monolith-gallery',
    wallColor: '#b9b6af',
    floorColor: '#6f6c66',
    ceilingColor: '#cbc8c1',
    trimColor: '#474540',
    ambientColor: '#f4f2ec',
    ambientIntensity: 0.78,
    spotColor: '#fff4e0',
    spotIntensity: 2.2,
    fogColor: '#232220',
    dustColor: '#e8e2d5',
    swatchTextColor: '#181614',
    defaultPlacementCycle: ['center', 'right', 'left'],
  },
  'chronicle-rotunda': {
    id: 'chronicle-rotunda',
    name: 'Rotunda Kronologi',
    tagline: 'Ruangan melingkar bersegi delapan dengan tiang cahaya di pusat yang menyusun foto seperti bab sejarah.',
    architectureKind: 'octagonal-rotunda',
    wallColor: '#2d2821',
    floorColor: '#1e1a15',
    ceilingColor: '#221e19',
    trimColor: '#c99e4e',
    ambientColor: '#ffe7c4',
    ambientIntensity: 0.58,
    spotColor: '#ffd699',
    spotIntensity: 2.8,
    fogColor: '#171410',
    dustColor: '#f0ca81',
    swatchTextColor: '#f5f1e8',
    defaultPlacementCycle: ['left', 'center', 'right'],
  },
};

export const ROOM_PRESET_LIST: RoomPresetConfig[] = [
  ROOM_PRESETS['warm-atrium'],
  ROOM_PRESETS['noir-industrial'],
  ROOM_PRESETS['classic-salon'],
  ROOM_PRESETS['brutalist-concrete'],
  ROOM_PRESETS['chronicle-rotunda'],
];

export function getRoomPreset(id: RoomPresetId): RoomPresetConfig {
  return ROOM_PRESETS[id] ?? ROOM_PRESETS['warm-atrium'];
}

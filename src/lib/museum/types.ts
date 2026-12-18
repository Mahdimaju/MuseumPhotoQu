export const MAX_ROOMS = 10;
export const MAX_ARTWORKS_PER_ROOM = 12;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type RoomPresetId =
  | 'warm-atrium'
  | 'noir-industrial'
  | 'classic-salon'
  | 'brutalist-concrete'
  | 'chronicle-rotunda';

export type ArchitectureKind =
  | 'vaulted-atrium'
  | 'ribbed-corridor'
  | 'wainscot-salon'
  | 'monolith-gallery'
  | 'octagonal-rotunda';

export type FrameStyle =
  | 'brass-classic'
  | 'dark-gallery'
  | 'warm-oak'
  | 'frameless-float';

export type DisplayScale = 'centerpiece' | 'standard' | 'intimate';
export type WallPlacement = 'auto' | 'left' | 'right' | 'center';

export interface CameraMeta {
  camera?: string;
  lens?: string;
  settings?: string;
}

export interface MuseumSettings {
  museumName: string;
  foyerHeadline: string;
  foyerSubtitle: string;
  photographerName: string;
  photographerBio: string;
  contactEmail: string;
  contactWhatsapp: string;
  contactInstagram: string;
  curatorPinHash: string;
}

export type PublicMuseumSettings = Omit<MuseumSettings, 'curatorPinHash'>;

export interface Room {
  id: string;
  slug: string;
  title: string;
  eraOrSubtitle: string;
  curatorialIntro: string;
  preset: RoomPresetId;
  wallColorOverride?: string;
  lightColorOverride?: string;
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Artwork {
  id: string;
  roomId: string;
  title: string;
  year: string;
  location: string;
  plaqueTeaser: string;
  story: string;
  behindTheShot?: string;
  cameraMeta?: CameraMeta;
  imageUrl: string;
  aspectRatio: number;
  frameStyle: FrameStyle;
  displayScale: DisplayScale;
  wallPlacement: WallPlacement;
  order: number;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClientInquiry {
  id: string;
  name: string;
  email: string;
  projectType: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface MuseumDataFile {
  version: number;
  settings: MuseumSettings;
  rooms: Room[];
  artworks: Artwork[];
  inquiries: ClientInquiry[];
}

export interface ExhibitionRoom extends Room {
  artworks: Artwork[];
}

export interface ExhibitionPayload {
  settings: PublicMuseumSettings;
  rooms: ExhibitionRoom[];
}

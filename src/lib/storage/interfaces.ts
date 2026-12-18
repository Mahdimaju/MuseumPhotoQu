import type {
  Artwork,
  CameraMeta,
  ClientInquiry,
  DisplayScale,
  ExhibitionPayload,
  FrameStyle,
  MuseumDataFile,
  MuseumSettings,
  PublicMuseumSettings,
  Room,
  RoomPresetId,
  WallPlacement,
} from '@/lib/museum/types';

export interface CreateRoomInput {
  title: string;
  slug?: string;
  eraOrSubtitle: string;
  curatorialIntro: string;
  preset: RoomPresetId;
  wallColorOverride?: string;
  lightColorOverride?: string;
  published?: boolean;
}

export interface UpdateRoomInput {
  title?: string;
  slug?: string;
  eraOrSubtitle?: string;
  curatorialIntro?: string;
  preset?: RoomPresetId;
  wallColorOverride?: string;
  lightColorOverride?: string;
  published?: boolean;
}

export interface CreateArtworkInput {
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
}

export interface UpdateArtworkInput {
  roomId?: string;
  title?: string;
  year?: string;
  location?: string;
  plaqueTeaser?: string;
  story?: string;
  behindTheShot?: string;
  cameraMeta?: CameraMeta;
  imageUrl?: string;
  aspectRatio?: number;
  frameStyle?: FrameStyle;
  displayScale?: DisplayScale;
  wallPlacement?: WallPlacement;
}

export interface CreateInquiryInput {
  name: string;
  email: string;
  projectType: string;
  message: string;
}

export interface StoredImageInfo {
  imageUrl: string;
  filename: string;
  mimeType: string;
  width: number;
  height: number;
  aspectRatio: number;
}

/**
 * Cloud-ready persistence contract.
 * Swap LocalJsonRepository with a Supabase/Postgres implementation without changing API or UI code.
 */
export interface MuseumRepository {
  getExhibition(): Promise<ExhibitionPayload>;
  getAllData(): Promise<MuseumDataFile>;
  getSettings(): Promise<MuseumSettings>;
  updateSettings(input: Partial<Omit<MuseumSettings, 'curatorPinHash'>>): Promise<PublicMuseumSettings>;
  updatePinHash(newPinHash: string): Promise<void>;

  createRoom(input: CreateRoomInput): Promise<Room>;
  updateRoom(id: string, input: UpdateRoomInput): Promise<Room>;
  deleteRoom(id: string): Promise<{ deletedArtworkImageUrls: string[] }>;
  reorderRooms(orderedIds: string[]): Promise<Room[]>;

  createArtwork(input: CreateArtworkInput): Promise<Artwork>;
  updateArtwork(id: string, input: UpdateArtworkInput): Promise<{ artwork: Artwork; previousImageUrl?: string }>;
  deleteArtwork(id: string): Promise<{ deletedImageUrl?: string }>;
  reorderArtworks(roomId: string, orderedIds: string[]): Promise<Artwork[]>;

  createInquiry(input: CreateInquiryInput): Promise<ClientInquiry>;
  setInquiryRead(id: string, read: boolean): Promise<ClientInquiry>;
  deleteInquiry(id: string): Promise<void>;
}

/**
 * Cloud-ready media storage contract.
 * Swap LocalFileMediaStorage with Supabase Storage or S3 later.
 */
export interface MediaStorage {
  saveImage(buffer: Buffer, originalName?: string): Promise<StoredImageInfo>;
  readImage(filename: string): Promise<{ buffer: Buffer; contentType: string } | null>;
  deleteImage(imageUrl: string): Promise<void>;
}

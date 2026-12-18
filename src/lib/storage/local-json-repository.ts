import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createInitialMuseumData } from '@/lib/museum/seed';
import {
  MAX_ARTWORKS_PER_ROOM,
  MAX_ROOMS,
  type Artwork,
  type ClientInquiry,
  type ExhibitionPayload,
  type MuseumDataFile,
  type MuseumSettings,
  type PublicMuseumSettings,
  type Room,
} from '@/lib/museum/types';
import { slugifyRoomTitle } from '@/lib/museum/validation';
import type {
  CreateArtworkInput,
  CreateInquiryInput,
  CreateRoomInput,
  MuseumRepository,
  UpdateArtworkInput,
  UpdateRoomInput,
} from './interfaces';

export class CapacityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CapacityError';
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

function toPublicSettings(settings: MuseumSettings): PublicMuseumSettings {
  const { curatorPinHash: _hidden, ...publicSettings } = settings;
  void _hidden;
  return publicSettings;
}

export class LocalJsonRepository implements MuseumRepository {
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly filePath: string,
    private readonly getDefaultPinHash: () => string,
  ) {}

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(task, task);
    this.writeQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async ensureDataFile(): Promise<MuseumDataFile> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      return JSON.parse(raw) as MuseumDataFile;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        throw error;
      }
      const seeded = createInitialMuseumData(this.getDefaultPinHash());
      await this.writeAtomically(seeded);
      return seeded;
    }
  }

  private async writeAtomically(data: MuseumDataFile): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmpPath, this.filePath);
  }

  private async mutate<T>(fn: (data: MuseumDataFile) => T): Promise<T> {
    return this.enqueue(async () => {
      const data = await this.ensureDataFile();
      const result = fn(data);
      await this.writeAtomically(data);
      return result;
    });
  }

  async getAllData(): Promise<MuseumDataFile> {
    return this.enqueue(async () => {
      const data = await this.ensureDataFile();
      data.rooms.sort((a, b) => a.order - b.order);
      data.artworks.sort((a, b) => a.order - b.order);
      data.inquiries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return data;
    });
  }

  async getExhibition(): Promise<ExhibitionPayload> {
    const data = await this.getAllData();
    const publishedRooms = data.rooms
      .filter((room) => room.published)
      .sort((a, b) => a.order - b.order);

    return {
      settings: toPublicSettings(data.settings),
      rooms: publishedRooms.map((room) => ({
        ...room,
        artworks: data.artworks
          .filter((art) => art.roomId === room.id)
          .sort((a, b) => a.order - b.order),
      })),
    };
  }

  async getSettings(): Promise<MuseumSettings> {
    const data = await this.getAllData();
    return data.settings;
  }

  async updateSettings(
    input: Partial<Omit<MuseumSettings, 'curatorPinHash'>>,
  ): Promise<PublicMuseumSettings> {
    return this.mutate((data) => {
      data.settings = {
        ...data.settings,
        ...input,
      };
      return toPublicSettings(data.settings);
    });
  }

  async updatePinHash(newPinHash: string): Promise<void> {
    await this.mutate((data) => {
      data.settings.curatorPinHash = newPinHash;
    });
  }

  async createRoom(input: CreateRoomInput): Promise<Room> {
    return this.mutate((data) => {
      if (data.rooms.length >= MAX_ROOMS) {
        throw new CapacityError(
          `Jumlah ruangan sudah mencapai batas maksimal (${MAX_ROOMS} ruangan) agar tur dan denah tetap nyaman.`,
        );
      }
      const now = new Date().toISOString();
      const baseSlug = input.slug ? slugifyRoomTitle(input.slug) : slugifyRoomTitle(input.title);
      let uniqueSlug = baseSlug;
      let suffix = 2;
      while (data.rooms.some((r) => r.slug === uniqueSlug)) {
        uniqueSlug = `${baseSlug}-${suffix}`;
        suffix += 1;
      }

      const maxOrder = data.rooms.reduce((max, r) => Math.max(max, r.order), -1);
      const room: Room = {
        id: `room-${crypto.randomUUID().slice(0, 8)}`,
        slug: uniqueSlug,
        title: input.title,
        eraOrSubtitle: input.eraOrSubtitle,
        curatorialIntro: input.curatorialIntro,
        preset: input.preset,
        wallColorOverride: input.wallColorOverride,
        lightColorOverride: input.lightColorOverride,
        order: maxOrder + 1,
        published: input.published ?? true,
        createdAt: now,
        updatedAt: now,
      };
      data.rooms.push(room);
      return room;
    });
  }

  async updateRoom(id: string, input: UpdateRoomInput): Promise<Room> {
    return this.mutate((data) => {
      const idx = data.rooms.findIndex((r) => r.id === id);
      if (idx === -1) {
        throw new NotFoundError('Ruangan tidak ditemukan.');
      }
      const existing = data.rooms[idx];
      let nextSlug = existing.slug;
      if (input.slug !== undefined && input.slug !== existing.slug) {
        const candidate = slugifyRoomTitle(input.slug);
        if (data.rooms.some((r) => r.id !== id && r.slug === candidate)) {
          nextSlug = `${candidate}-${existing.id.slice(-4)}`;
        } else {
          nextSlug = candidate;
        }
      }

      const updated: Room = {
        ...existing,
        ...input,
        slug: nextSlug,
        updatedAt: new Date().toISOString(),
      };
      data.rooms[idx] = updated;
      return updated;
    });
  }

  async deleteRoom(id: string): Promise<{ deletedArtworkImageUrls: string[] }> {
    return this.mutate((data) => {
      const exists = data.rooms.some((r) => r.id === id);
      if (!exists) {
        throw new NotFoundError('Ruangan tidak ditemukan.');
      }
      data.rooms = data.rooms
        .filter((r) => r.id !== id)
        .sort((a, b) => a.order - b.order)
        .map((r, index) => ({ ...r, order: index }));

      const removedArtworks = data.artworks.filter((a) => a.roomId === id);
      data.artworks = data.artworks.filter((a) => a.roomId !== id);
      return {
        deletedArtworkImageUrls: removedArtworks.map((a) => a.imageUrl),
      };
    });
  }

  async reorderRooms(orderedIds: string[]): Promise<Room[]> {
    return this.mutate((data) => {
      const rank = new Map(orderedIds.map((id, i) => [id, i]));
      data.rooms.sort((a, b) => {
        const ra = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
        const rb = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
        return ra - rb || a.order - b.order;
      });
      const now = new Date().toISOString();
      data.rooms = data.rooms.map((room, index) => ({
        ...room,
        order: index,
        updatedAt: now,
      }));
      return data.rooms;
    });
  }

  async createArtwork(input: CreateArtworkInput): Promise<Artwork> {
    return this.mutate((data) => {
      const roomExists = data.rooms.some((r) => r.id === input.roomId);
      if (!roomExists) {
        throw new NotFoundError('Ruangan tujuan tidak ditemukan.');
      }
      const roomArtworks = data.artworks.filter((a) => a.roomId === input.roomId);
      if (roomArtworks.length >= MAX_ARTWORKS_PER_ROOM) {
        throw new CapacityError(
          `Ruangan ini sudah mencapai batas maksimal ${MAX_ARTWORKS_PER_ROOM} karya agar proporsi ruang tetap lega.`,
        );
      }
      const now = new Date().toISOString();
      const maxOrder = roomArtworks.reduce((max, a) => Math.max(max, a.order), -1);
      const artwork: Artwork = {
        id: `art-${crypto.randomUUID().slice(0, 8)}`,
        roomId: input.roomId,
        title: input.title,
        year: input.year,
        location: input.location,
        plaqueTeaser: input.plaqueTeaser,
        story: input.story,
        behindTheShot: input.behindTheShot,
        cameraMeta: input.cameraMeta,
        imageUrl: input.imageUrl,
        aspectRatio: input.aspectRatio,
        frameStyle: input.frameStyle,
        displayScale: input.displayScale,
        wallPlacement: input.wallPlacement,
        order: maxOrder + 1,
        isSample: input.imageUrl.startsWith('/samples/'),
        createdAt: now,
        updatedAt: now,
      };
      data.artworks.push(artwork);
      return artwork;
    });
  }

  async updateArtwork(
    id: string,
    input: UpdateArtworkInput,
  ): Promise<{ artwork: Artwork; previousImageUrl?: string }> {
    return this.mutate((data) => {
      const idx = data.artworks.findIndex((a) => a.id === id);
      if (idx === -1) {
        throw new NotFoundError('Karya tidak ditemukan.');
      }
      const existing = data.artworks[idx];
      if (input.roomId && input.roomId !== existing.roomId) {
        const roomExists = data.rooms.some((r) => r.id === input.roomId);
        if (!roomExists) {
          throw new NotFoundError('Ruangan tujuan tidak ditemukan.');
        }
        const targetCount = data.artworks.filter((a) => a.roomId === input.roomId).length;
        if (targetCount >= MAX_ARTWORKS_PER_ROOM) {
          throw new CapacityError(
            `Ruangan tujuan sudah mencapai batas ${MAX_ARTWORKS_PER_ROOM} karya.`,
          );
        }
      }

      const nextImageUrl = input.imageUrl ?? existing.imageUrl;
      const previousImageUrl =
        input.imageUrl && input.imageUrl !== existing.imageUrl ? existing.imageUrl : undefined;

      const updated: Artwork = {
        ...existing,
        ...input,
        imageUrl: nextImageUrl,
        isSample: nextImageUrl.startsWith('/samples/'),
        updatedAt: new Date().toISOString(),
      };
      data.artworks[idx] = updated;
      return { artwork: updated, previousImageUrl };
    });
  }

  async deleteArtwork(id: string): Promise<{ deletedImageUrl?: string }> {
    return this.mutate((data) => {
      const target = data.artworks.find((a) => a.id === id);
      if (!target) {
        throw new NotFoundError('Karya tidak ditemukan.');
      }
      data.artworks = data.artworks.filter((a) => a.id !== id);
      const siblings = data.artworks
        .filter((a) => a.roomId === target.roomId)
        .sort((a, b) => a.order - b.order);
      siblings.forEach((art, index) => {
        art.order = index;
      });
      return { deletedImageUrl: target.imageUrl };
    });
  }

  async reorderArtworks(roomId: string, orderedIds: string[]): Promise<Artwork[]> {
    return this.mutate((data) => {
      const rank = new Map(orderedIds.map((id, i) => [id, i]));
      const roomArtworks = data.artworks
        .filter((a) => a.roomId === roomId)
        .sort((a, b) => {
          const ra = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
          const rb = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
          return ra - rb || a.order - b.order;
        });

      const now = new Date().toISOString();
      roomArtworks.forEach((art, index) => {
        art.order = index;
        art.updatedAt = now;
      });
      return roomArtworks;
    });
  }

  async createInquiry(input: CreateInquiryInput): Promise<ClientInquiry> {
    return this.mutate((data) => {
      const inquiry: ClientInquiry = {
        id: `inq-${crypto.randomUUID().slice(0, 8)}`,
        name: input.name,
        email: input.email,
        projectType: input.projectType,
        message: input.message,
        read: false,
        createdAt: new Date().toISOString(),
      };
      data.inquiries.unshift(inquiry);
      return inquiry;
    });
  }

  async setInquiryRead(id: string, read: boolean): Promise<ClientInquiry> {
    return this.mutate((data) => {
      const inquiry = data.inquiries.find((i) => i.id === id);
      if (!inquiry) {
        throw new NotFoundError('Pesan client tidak ditemukan.');
      }
      inquiry.read = read;
      return inquiry;
    });
  }

  async deleteInquiry(id: string): Promise<void> {
    await this.mutate((data) => {
      const exists = data.inquiries.some((i) => i.id === id);
      if (!exists) {
        throw new NotFoundError('Pesan client tidak ditemukan.');
      }
      data.inquiries = data.inquiries.filter((i) => i.id !== id);
    });
  }
}

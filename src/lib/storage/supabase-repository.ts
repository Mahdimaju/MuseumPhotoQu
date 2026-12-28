import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createInitialMuseumData } from '@/lib/museum/seed';
import {
  MAX_ARTWORKS_PER_ROOM,
  MAX_ROOMS,
  type Artwork,
  type CameraMeta,
  type ClientInquiry,
  type DisplayScale,
  type ExhibitionPayload,
  type FrameStyle,
  type MuseumDataFile,
  type MuseumSettings,
  type PublicMuseumSettings,
  type Room,
  type RoomPresetId,
  type WallPlacement,
} from '@/lib/museum/types';
import { slugifyRoomTitle } from '@/lib/museum/validation';
import { CapacityError, NotFoundError } from './errors';
import type {
  CreateArtworkInput,
  CreateInquiryInput,
  CreateRoomInput,
  MuseumRepository,
  UpdateArtworkInput,
  UpdateRoomInput,
} from './interfaces';

interface SettingsRow {
  id: number;
  museum_name: string;
  foyer_headline: string;
  foyer_subtitle: string;
  photographer_name: string;
  photographer_bio: string;
  contact_email: string;
  contact_whatsapp: string;
  contact_instagram: string;
  curator_pin_hash: string;
  updated_at: string;
}

interface RoomRow {
  id: string;
  slug: string;
  title: string;
  era_or_subtitle: string;
  curatorial_intro: string;
  preset: string;
  wall_color_override: string | null;
  light_color_override: string | null;
  display_order: number;
  published: boolean;
  created_at: string;
  updated_at: string;
}

interface ArtworkRow {
  id: string;
  room_id: string;
  title: string;
  year: string;
  location: string;
  plaque_teaser: string;
  story: string;
  behind_the_shot: string | null;
  camera_meta: CameraMeta | null;
  image_url: string;
  aspect_ratio: number;
  frame_style: string;
  display_scale: string;
  wall_placement: string;
  display_order: number;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

interface InquiryRow {
  id: string;
  name: string;
  email: string;
  project_type: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

function toPublicSettings(settings: MuseumSettings): PublicMuseumSettings {
  const { curatorPinHash: _hidden, ...publicSettings } = settings;
  void _hidden;
  return publicSettings;
}

function mapSettingsRow(row: SettingsRow): MuseumSettings {
  return {
    museumName: row.museum_name,
    foyerHeadline: row.foyer_headline,
    foyerSubtitle: row.foyer_subtitle,
    photographerName: row.photographer_name,
    photographerBio: row.photographer_bio,
    contactEmail: row.contact_email,
    contactWhatsapp: row.contact_whatsapp,
    contactInstagram: row.contact_instagram,
    curatorPinHash: row.curator_pin_hash,
  };
}

function mapRoomRow(row: RoomRow): Room {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    eraOrSubtitle: row.era_or_subtitle,
    curatorialIntro: row.curatorial_intro,
    preset: row.preset as RoomPresetId,
    wallColorOverride: row.wall_color_override ?? undefined,
    lightColorOverride: row.light_color_override ?? undefined,
    order: row.display_order,
    published: row.published,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapArtworkRow(row: ArtworkRow): Artwork {
  return {
    id: row.id,
    roomId: row.room_id,
    title: row.title,
    year: row.year,
    location: row.location,
    plaqueTeaser: row.plaque_teaser,
    story: row.story,
    behindTheShot: row.behind_the_shot ?? undefined,
    cameraMeta: row.camera_meta ?? undefined,
    imageUrl: row.image_url,
    aspectRatio: Number(row.aspect_ratio),
    frameStyle: row.frame_style as FrameStyle,
    displayScale: row.display_scale as DisplayScale,
    wallPlacement: row.wall_placement as WallPlacement,
    order: row.display_order,
    isSample: row.is_sample,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapInquiryRow(row: InquiryRow): ClientInquiry {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    projectType: row.project_type,
    message: row.message,
    read: row.is_read,
    createdAt: row.created_at,
  };
}

function unwrapError(error: { message: string } | null, context: string): void {
  if (error) {
    throw new Error(`Supabase error (${context}): ${error.message}`);
  }
}

export class SupabaseMuseumRepository implements MuseumRepository {
  private seeded = false;
  private seedInFlight: Promise<void> | null = null;

  constructor(
    private readonly client: SupabaseClient,
    private readonly getDefaultPinHash: () => string,
  ) {}

  private async ensureSeeded(): Promise<void> {
    if (this.seeded) return;
    if (this.seedInFlight) {
      await this.seedInFlight;
      return;
    }

    this.seedInFlight = (async () => {
      const { data: existingSettings, error: checkErr } = await this.client
        .from('museum_settings')
        .select('id')
        .eq('id', 1)
        .maybeSingle();
      unwrapError(checkErr, 'check museum_settings');

      if (existingSettings) {
        this.seeded = true;
        return;
      }

      const initial = createInitialMuseumData(this.getDefaultPinHash());
      const now = new Date().toISOString();

      const { error: settingsErr } = await this.client
        .from('museum_settings')
        .upsert(
          {
            id: 1,
            museum_name: initial.settings.museumName,
            foyer_headline: initial.settings.foyerHeadline,
            foyer_subtitle: initial.settings.foyerSubtitle,
            photographer_name: initial.settings.photographerName,
            photographer_bio: initial.settings.photographerBio,
            contact_email: initial.settings.contactEmail,
            contact_whatsapp: initial.settings.contactWhatsapp,
            contact_instagram: initial.settings.contactInstagram,
            curator_pin_hash: initial.settings.curatorPinHash,
            updated_at: now,
          },
          { onConflict: 'id', ignoreDuplicates: true },
        );
      unwrapError(settingsErr, 'seed museum_settings');

      const { count: roomCount, error: roomCountErr } = await this.client
        .from('rooms')
        .select('id', { count: 'exact', head: true });
      unwrapError(roomCountErr, 'count rooms');

      if (!roomCount || roomCount === 0) {
        const { error: roomsErr } = await this.client.from('rooms').upsert(
          initial.rooms.map((room) => ({
            id: room.id,
            slug: room.slug,
            title: room.title,
            era_or_subtitle: room.eraOrSubtitle,
            curatorial_intro: room.curatorialIntro,
            preset: room.preset,
            wall_color_override: room.wallColorOverride ?? null,
            light_color_override: room.lightColorOverride ?? null,
            display_order: room.order,
            published: room.published,
            created_at: room.createdAt,
            updated_at: room.updatedAt,
          })),
          { onConflict: 'id', ignoreDuplicates: true },
        );
        unwrapError(roomsErr, 'seed rooms');

        const { error: artworksErr } = await this.client.from('artworks').upsert(
          initial.artworks.map((art) => ({
            id: art.id,
            room_id: art.roomId,
            title: art.title,
            year: art.year,
            location: art.location,
            plaque_teaser: art.plaqueTeaser,
            story: art.story,
            behind_the_shot: art.behindTheShot ?? null,
            camera_meta: art.cameraMeta ?? null,
            image_url: art.imageUrl,
            aspect_ratio: art.aspectRatio,
            frame_style: art.frameStyle,
            display_scale: art.displayScale,
            wall_placement: art.wallPlacement,
            display_order: art.order,
            is_sample: art.isSample,
            created_at: art.createdAt,
            updated_at: art.updatedAt,
          })),
          { onConflict: 'id', ignoreDuplicates: true },
        );
        unwrapError(artworksErr, 'seed artworks');
      }

      this.seeded = true;
    })();

    try {
      await this.seedInFlight;
    } finally {
      this.seedInFlight = null;
    }
  }

  async getAllData(): Promise<MuseumDataFile> {
    await this.ensureSeeded();

    const [settingsRes, roomsRes, artworksRes, inquiriesRes] = await Promise.all([
      this.client.from('museum_settings').select('*').eq('id', 1).single(),
      this.client.from('rooms').select('*').order('display_order', { ascending: true }),
      this.client.from('artworks').select('*').order('display_order', { ascending: true }),
      this.client
        .from('client_inquiries')
        .select('*')
        .order('created_at', { ascending: false }),
    ]);

    unwrapError(settingsRes.error, 'getAllData settings');
    unwrapError(roomsRes.error, 'getAllData rooms');
    unwrapError(artworksRes.error, 'getAllData artworks');
    unwrapError(inquiriesRes.error, 'getAllData inquiries');

    return {
      version: 1,
      settings: mapSettingsRow(settingsRes.data as SettingsRow),
      rooms: ((roomsRes.data ?? []) as RoomRow[]).map(mapRoomRow),
      artworks: ((artworksRes.data ?? []) as ArtworkRow[]).map(mapArtworkRow),
      inquiries: ((inquiriesRes.data ?? []) as InquiryRow[]).map(mapInquiryRow),
    };
  }

  async getExhibition(): Promise<ExhibitionPayload> {
    await this.ensureSeeded();

    const [settingsRes, roomsRes, artworksRes] = await Promise.all([
      this.client.from('museum_settings').select('*').eq('id', 1).single(),
      this.client
        .from('rooms')
        .select('*')
        .eq('published', true)
        .order('display_order', { ascending: true }),
      this.client.from('artworks').select('*').order('display_order', { ascending: true }),
    ]);

    unwrapError(settingsRes.error, 'getExhibition settings');
    unwrapError(roomsRes.error, 'getExhibition rooms');
    unwrapError(artworksRes.error, 'getExhibition artworks');

    const settings = mapSettingsRow(settingsRes.data as SettingsRow);
    const publishedRooms = ((roomsRes.data ?? []) as RoomRow[]).map(mapRoomRow);
    const allArtworks = ((artworksRes.data ?? []) as ArtworkRow[]).map(mapArtworkRow);

    return {
      settings: toPublicSettings(settings),
      rooms: publishedRooms.map((room) => ({
        ...room,
        artworks: allArtworks
          .filter((art) => art.roomId === room.id)
          .sort((a, b) => a.order - b.order),
      })),
    };
  }

  async getSettings(): Promise<MuseumSettings> {
    await this.ensureSeeded();
    const { data, error } = await this.client
      .from('museum_settings')
      .select('*')
      .eq('id', 1)
      .single();
    unwrapError(error, 'getSettings');
    return mapSettingsRow(data as SettingsRow);
  }

  async updateSettings(
    input: Partial<Omit<MuseumSettings, 'curatorPinHash'>>,
  ): Promise<PublicMuseumSettings> {
    await this.ensureSeeded();

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (input.museumName !== undefined) patch.museum_name = input.museumName;
    if (input.foyerHeadline !== undefined) patch.foyer_headline = input.foyerHeadline;
    if (input.foyerSubtitle !== undefined) patch.foyer_subtitle = input.foyerSubtitle;
    if (input.photographerName !== undefined) patch.photographer_name = input.photographerName;
    if (input.photographerBio !== undefined) patch.photographer_bio = input.photographerBio;
    if (input.contactEmail !== undefined) patch.contact_email = input.contactEmail;
    if (input.contactWhatsapp !== undefined) patch.contact_whatsapp = input.contactWhatsapp;
    if (input.contactInstagram !== undefined) patch.contact_instagram = input.contactInstagram;

    const { data, error } = await this.client
      .from('museum_settings')
      .update(patch)
      .eq('id', 1)
      .select('*')
      .single();
    unwrapError(error, 'updateSettings');
    return toPublicSettings(mapSettingsRow(data as SettingsRow));
  }

  async updatePinHash(newPinHash: string): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('museum_settings')
      .update({
        curator_pin_hash: newPinHash,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
    unwrapError(error, 'updatePinHash');
  }

  async createRoom(input: CreateRoomInput): Promise<Room> {
    await this.ensureSeeded();

    const { data: existingRooms, error: listErr } = await this.client
      .from('rooms')
      .select('id, slug, display_order');
    unwrapError(listErr, 'createRoom list');

    const rows = (existingRooms ?? []) as Array<{
      id: string;
      slug: string;
      display_order: number;
    }>;

    if (rows.length >= MAX_ROOMS) {
      throw new CapacityError(
        `Jumlah ruangan sudah mencapai batas maksimal (${MAX_ROOMS} ruangan) agar tur dan denah tetap nyaman.`,
      );
    }

    const now = new Date().toISOString();
    const baseSlug = input.slug ? slugifyRoomTitle(input.slug) : slugifyRoomTitle(input.title);
    let uniqueSlug = baseSlug;
    let suffix = 2;
    while (rows.some((r) => r.slug === uniqueSlug)) {
      uniqueSlug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const maxOrder = rows.reduce((max, r) => Math.max(max, r.display_order), -1);
    const id = `room-${crypto.randomUUID().slice(0, 8)}`;

    const { data, error } = await this.client
      .from('rooms')
      .insert({
        id,
        slug: uniqueSlug,
        title: input.title,
        era_or_subtitle: input.eraOrSubtitle,
        curatorial_intro: input.curatorialIntro,
        preset: input.preset,
        wall_color_override: input.wallColorOverride ?? null,
        light_color_override: input.lightColorOverride ?? null,
        display_order: maxOrder + 1,
        published: input.published ?? true,
        created_at: now,
        updated_at: now,
      })
      .select('*')
      .single();
    unwrapError(error, 'createRoom insert');
    return mapRoomRow(data as RoomRow);
  }

  async updateRoom(id: string, input: UpdateRoomInput): Promise<Room> {
    await this.ensureSeeded();

    const { data: existingRow, error: fetchErr } = await this.client
      .from('rooms')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    unwrapError(fetchErr, 'updateRoom fetch');

    if (!existingRow) {
      throw new NotFoundError('Ruangan tidak ditemukan.');
    }

    const existing = mapRoomRow(existingRow as RoomRow);
    let nextSlug = existing.slug;
    if (input.slug !== undefined && input.slug !== existing.slug) {
      const candidate = slugifyRoomTitle(input.slug);
      const { data: collision, error: slugErr } = await this.client
        .from('rooms')
        .select('id')
        .eq('slug', candidate)
        .neq('id', id)
        .maybeSingle();
      unwrapError(slugErr, 'updateRoom slug check');
      nextSlug = collision ? `${candidate}-${existing.id.slice(-4)}` : candidate;
    }

    const patch: Record<string, unknown> = {
      slug: nextSlug,
      updated_at: new Date().toISOString(),
    };
    if (input.title !== undefined) patch.title = input.title;
    if (input.eraOrSubtitle !== undefined) patch.era_or_subtitle = input.eraOrSubtitle;
    if (input.curatorialIntro !== undefined) patch.curatorial_intro = input.curatorialIntro;
    if (input.preset !== undefined) patch.preset = input.preset;
    if ('wallColorOverride' in input) {
      patch.wall_color_override = input.wallColorOverride ?? null;
    }
    if ('lightColorOverride' in input) {
      patch.light_color_override = input.lightColorOverride ?? null;
    }
    if (input.published !== undefined) patch.published = input.published;

    const { data, error } = await this.client
      .from('rooms')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();
    unwrapError(error, 'updateRoom update');
    return mapRoomRow(data as RoomRow);
  }

  async deleteRoom(id: string): Promise<{ deletedArtworkImageUrls: string[] }> {
    await this.ensureSeeded();

    const { data: existingRow, error: fetchErr } = await this.client
      .from('rooms')
      .select('id')
      .eq('id', id)
      .maybeSingle();
    unwrapError(fetchErr, 'deleteRoom fetch');

    if (!existingRow) {
      throw new NotFoundError('Ruangan tidak ditemukan.');
    }

    const { data: roomArtworks, error: artErr } = await this.client
      .from('artworks')
      .select('image_url')
      .eq('room_id', id);
    unwrapError(artErr, 'deleteRoom artworks');

    const deletedArtworkImageUrls = (
      (roomArtworks ?? []) as Array<{ image_url: string }>
    ).map((a) => a.image_url);

    const { error: delErr } = await this.client.from('rooms').delete().eq('id', id);
    unwrapError(delErr, 'deleteRoom delete');

    // Re-index remaining rooms to keep contiguous ordering
    const { data: remainingRooms, error: remErr } = await this.client
      .from('rooms')
      .select('id')
      .order('display_order', { ascending: true });
    unwrapError(remErr, 'deleteRoom remaining');

    const remaining = (remainingRooms ?? []) as Array<{ id: string }>;
    await Promise.all(
      remaining.map((room, index) =>
        this.client.from('rooms').update({ display_order: index }).eq('id', room.id),
      ),
    );

    return { deletedArtworkImageUrls };
  }

  async reorderRooms(orderedIds: string[]): Promise<Room[]> {
    await this.ensureSeeded();

    const { data: roomRows, error: listErr } = await this.client
      .from('rooms')
      .select('*')
      .order('display_order', { ascending: true });
    unwrapError(listErr, 'reorderRooms list');

    const rooms = ((roomRows ?? []) as RoomRow[]).map(mapRoomRow);
    const rank = new Map(orderedIds.map((id, i) => [id, i]));
    rooms.sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
      const rb = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
      return ra - rb || a.order - b.order;
    });

    const now = new Date().toISOString();
    const updated = rooms.map((room, index) => ({
      ...room,
      order: index,
      updatedAt: now,
    }));

    const results = await Promise.all(
      updated.map((room) =>
        this.client
          .from('rooms')
          .update({ display_order: room.order, updated_at: now })
          .eq('id', room.id),
      ),
    );
    for (const res of results) {
      unwrapError(res.error, 'reorderRooms update');
    }

    return updated;
  }

  async createArtwork(input: CreateArtworkInput): Promise<Artwork> {
    await this.ensureSeeded();

    const { data: roomRow, error: roomErr } = await this.client
      .from('rooms')
      .select('id')
      .eq('id', input.roomId)
      .maybeSingle();
    unwrapError(roomErr, 'createArtwork check room');

    if (!roomRow) {
      throw new NotFoundError('Ruangan tujuan tidak ditemukan.');
    }

    const { data: existingArtworks, error: listErr } = await this.client
      .from('artworks')
      .select('id, display_order')
      .eq('room_id', input.roomId);
    unwrapError(listErr, 'createArtwork list');

    const rows = (existingArtworks ?? []) as Array<{ id: string; display_order: number }>;
    if (rows.length >= MAX_ARTWORKS_PER_ROOM) {
      throw new CapacityError(
        `Ruangan ini sudah mencapai batas maksimal ${MAX_ARTWORKS_PER_ROOM} karya agar proporsi ruang tetap lega.`,
      );
    }

    const now = new Date().toISOString();
    const maxOrder = rows.reduce((max, a) => Math.max(max, a.display_order), -1);
    const id = `art-${crypto.randomUUID().slice(0, 8)}`;

    const { data, error } = await this.client
      .from('artworks')
      .insert({
        id,
        room_id: input.roomId,
        title: input.title,
        year: input.year,
        location: input.location,
        plaque_teaser: input.plaqueTeaser,
        story: input.story,
        behind_the_shot: input.behindTheShot ?? null,
        camera_meta: input.cameraMeta ?? null,
        image_url: input.imageUrl,
        aspect_ratio: input.aspectRatio,
        frame_style: input.frameStyle,
        display_scale: input.displayScale,
        wall_placement: input.wallPlacement,
        display_order: maxOrder + 1,
        is_sample: input.imageUrl.startsWith('/samples/'),
        created_at: now,
        updated_at: now,
      })
      .select('*')
      .single();
    unwrapError(error, 'createArtwork insert');
    return mapArtworkRow(data as ArtworkRow);
  }

  async updateArtwork(
    id: string,
    input: UpdateArtworkInput,
  ): Promise<{ artwork: Artwork; previousImageUrl?: string }> {
    await this.ensureSeeded();

    const { data: existingRow, error: fetchErr } = await this.client
      .from('artworks')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    unwrapError(fetchErr, 'updateArtwork fetch');

    if (!existingRow) {
      throw new NotFoundError('Karya tidak ditemukan.');
    }

    const existing = mapArtworkRow(existingRow as ArtworkRow);

    if (input.roomId && input.roomId !== existing.roomId) {
      const { data: roomRow, error: roomErr } = await this.client
        .from('rooms')
        .select('id')
        .eq('id', input.roomId)
        .maybeSingle();
      unwrapError(roomErr, 'updateArtwork target room');

      if (!roomRow) {
        throw new NotFoundError('Ruangan tujuan tidak ditemukan.');
      }

      const { count, error: countErr } = await this.client
        .from('artworks')
        .select('id', { count: 'exact', head: true })
        .eq('room_id', input.roomId);
      unwrapError(countErr, 'updateArtwork target count');

      if ((count ?? 0) >= MAX_ARTWORKS_PER_ROOM) {
        throw new CapacityError(
          `Ruangan tujuan sudah mencapai batas ${MAX_ARTWORKS_PER_ROOM} karya.`,
        );
      }
    }

    const nextImageUrl = input.imageUrl ?? existing.imageUrl;
    const previousImageUrl =
      input.imageUrl && input.imageUrl !== existing.imageUrl ? existing.imageUrl : undefined;

    const patch: Record<string, unknown> = {
      image_url: nextImageUrl,
      is_sample: nextImageUrl.startsWith('/samples/'),
      updated_at: new Date().toISOString(),
    };
    if (input.roomId !== undefined) patch.room_id = input.roomId;
    if (input.title !== undefined) patch.title = input.title;
    if (input.year !== undefined) patch.year = input.year;
    if (input.location !== undefined) patch.location = input.location;
    if (input.plaqueTeaser !== undefined) patch.plaque_teaser = input.plaqueTeaser;
    if (input.story !== undefined) patch.story = input.story;
    if ('behindTheShot' in input) patch.behind_the_shot = input.behindTheShot ?? null;
    if ('cameraMeta' in input) patch.camera_meta = input.cameraMeta ?? null;
    if (input.aspectRatio !== undefined) patch.aspect_ratio = input.aspectRatio;
    if (input.frameStyle !== undefined) patch.frame_style = input.frameStyle;
    if (input.displayScale !== undefined) patch.display_scale = input.displayScale;
    if (input.wallPlacement !== undefined) patch.wall_placement = input.wallPlacement;

    const { data, error } = await this.client
      .from('artworks')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();
    unwrapError(error, 'updateArtwork update');

    return {
      artwork: mapArtworkRow(data as ArtworkRow),
      previousImageUrl,
    };
  }

  async deleteArtwork(id: string): Promise<{ deletedImageUrl?: string }> {
    await this.ensureSeeded();

    const { data: targetRow, error: fetchErr } = await this.client
      .from('artworks')
      .select('id, room_id, image_url')
      .eq('id', id)
      .maybeSingle();
    unwrapError(fetchErr, 'deleteArtwork fetch');

    if (!targetRow) {
      throw new NotFoundError('Karya tidak ditemukan.');
    }

    const target = targetRow as { id: string; room_id: string; image_url: string };

    const { error: delErr } = await this.client.from('artworks').delete().eq('id', id);
    unwrapError(delErr, 'deleteArtwork delete');

    const { data: siblings, error: sibErr } = await this.client
      .from('artworks')
      .select('id')
      .eq('room_id', target.room_id)
      .order('display_order', { ascending: true });
    unwrapError(sibErr, 'deleteArtwork siblings');

    const remaining = (siblings ?? []) as Array<{ id: string }>;
    await Promise.all(
      remaining.map((art, index) =>
        this.client.from('artworks').update({ display_order: index }).eq('id', art.id),
      ),
    );

    return { deletedImageUrl: target.image_url };
  }

  async reorderArtworks(roomId: string, orderedIds: string[]): Promise<Artwork[]> {
    await this.ensureSeeded();

    const { data: artworkRows, error: listErr } = await this.client
      .from('artworks')
      .select('*')
      .eq('room_id', roomId)
      .order('display_order', { ascending: true });
    unwrapError(listErr, 'reorderArtworks list');

    const artworks = ((artworkRows ?? []) as ArtworkRow[]).map(mapArtworkRow);
    const rank = new Map(orderedIds.map((id, i) => [id, i]));
    artworks.sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
      const rb = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
      return ra - rb || a.order - b.order;
    });

    const now = new Date().toISOString();
    const updated = artworks.map((art, index) => ({
      ...art,
      order: index,
      updatedAt: now,
    }));

    const results = await Promise.all(
      updated.map((art) =>
        this.client
          .from('artworks')
          .update({ display_order: art.order, updated_at: now })
          .eq('id', art.id),
      ),
    );
    for (const res of results) {
      unwrapError(res.error, 'reorderArtworks update');
    }

    return updated;
  }

  async createInquiry(input: CreateInquiryInput): Promise<ClientInquiry> {
    await this.ensureSeeded();

    const id = `inq-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    const { data, error } = await this.client
      .from('client_inquiries')
      .insert({
        id,
        name: input.name,
        email: input.email,
        project_type: input.projectType,
        message: input.message,
        is_read: false,
        created_at: now,
      })
      .select('*')
      .single();
    unwrapError(error, 'createInquiry insert');
    return mapInquiryRow(data as InquiryRow);
  }

  async setInquiryRead(id: string, read: boolean): Promise<ClientInquiry> {
    await this.ensureSeeded();

    const { data, error } = await this.client
      .from('client_inquiries')
      .update({ is_read: read })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    unwrapError(error, 'setInquiryRead');

    if (!data) {
      throw new NotFoundError('Pesan client tidak ditemukan.');
    }
    return mapInquiryRow(data as InquiryRow);
  }

  async deleteInquiry(id: string): Promise<void> {
    await this.ensureSeeded();

    const { data, error } = await this.client
      .from('client_inquiries')
      .delete()
      .eq('id', id)
      .select('id');
    unwrapError(error, 'deleteInquiry');

    if (!data || data.length === 0) {
      throw new NotFoundError('Pesan client tidak ditemukan.');
    }
  }
}

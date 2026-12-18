import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROOM_PRESET_LIST, getRoomPreset } from '@/lib/museum/presets';
import { createInitialMuseumData } from '@/lib/museum/seed';
import { inspectImageBuffer } from '@/lib/storage/image-inspector';
import {
  createInquirySchema,
  createRoomSchema,
  slugifyRoomTitle,
} from '@/lib/museum/validation';

describe('Museum domain, presets, validation, and seed', () => {
  it('defines 5 distinct architectural room presets with valid hex colors', () => {
    expect(ROOM_PRESET_LIST).toHaveLength(5);
    const ids = new Set(ROOM_PRESET_LIST.map((p) => p.id));
    expect(ids).toEqual(
      new Set([
        'warm-atrium',
        'noir-industrial',
        'classic-salon',
        'brutalist-concrete',
        'chronicle-rotunda',
      ]),
    );

    const hexPattern = /^#[0-9a-fA-F]{6}$/;
    for (const preset of ROOM_PRESET_LIST) {
      expect(preset.name.length).toBeGreaterThan(2);
      expect(preset.tagline.length).toBeGreaterThan(5);
      expect(preset.wallColor).toMatch(hexPattern);
      expect(preset.floorColor).toMatch(hexPattern);
      expect(preset.ceilingColor).toMatch(hexPattern);
      expect(preset.spotColor).toMatch(hexPattern);
      expect(preset.fogColor).toMatch(hexPattern);
      expect(getRoomPreset(preset.id)).toEqual(preset);
    }
  });

  it('seeds 5 published rooms across all presets and 15 sample artworks with no em dashes', () => {
    const data = createInitialMuseumData('test-pin-hash');
    expect(data.rooms).toHaveLength(5);
    expect(data.artworks).toHaveLength(15);

    const usedPresets = new Set(data.rooms.map((r) => r.preset));
    expect(usedPresets.size).toBe(5);

    for (const room of data.rooms) {
      expect(room.published).toBe(true);
      expect(room.title).not.toContain('—');
      expect(room.curatorialIntro).not.toContain('—');
      const roomArtworks = data.artworks.filter((a) => a.roomId === room.id);
      expect(roomArtworks).toHaveLength(3);
    }

    for (const artwork of data.artworks) {
      expect(artwork.isSample).toBe(true);
      expect(artwork.imageUrl).toMatch(/^\/samples\/room-[1-5]-art-[1-3]\.jpg$/);
      const diskPath = path.join(process.cwd(), 'public', artwork.imageUrl);
      expect(fs.existsSync(diskPath)).toBe(true);
      const inspected = inspectImageBuffer(fs.readFileSync(diskPath));
      expect(Math.abs(inspected.aspectRatio - artwork.aspectRatio)).toBeLessThan(0.02);
      expect(artwork.title).not.toContain('—');
      expect(artwork.plaqueTeaser).not.toContain('—');
      expect(artwork.story).not.toContain('—');
      if (artwork.behindTheShot) {
        expect(artwork.behindTheShot).not.toContain('—');
      }
    }

    expect(data.settings.photographerName).toBe('[Nama Fotografer]');
    expect(data.settings.contactEmail).toBe('');
    expect(data.settings.curatorPinHash).toBe('test-pin-hash');
  });

  it('validates room creation and rejects invalid hex overrides', () => {
    const valid = createRoomSchema.safeParse({
      title: 'Ruang Senja Pesisir',
      eraOrSubtitle: 'Koleksi 2026',
      curatorialIntro: 'Kumpulan foto pesisir saat matahari turun.',
      preset: 'warm-atrium',
      wallColorOverride: '#D8CFC0',
      published: true,
    });
    expect(valid.success).toBe(true);

    const invalid = createRoomSchema.safeParse({
      title: 'Ruang Uji',
      eraOrSubtitle: '2026',
      curatorialIntro: 'Pengantar singkat.',
      preset: 'warm-atrium',
      wallColorOverride: 'not-a-hex',
    });
    expect(invalid.success).toBe(false);
  });

  it('validates client inquiry payloads and rejects bad email or empty message', () => {
    const invalid = createInquirySchema.safeParse({
      name: 'Raka',
      email: 'bukan-email',
      projectType: 'Potret Editorial',
      message: '',
    });
    expect(invalid.success).toBe(false);

    const valid = createInquirySchema.safeParse({
      name: 'Raka Pratama',
      email: 'raka@example.com',
      projectType: 'Dokumentasi Pameran',
      message: 'Halo, kami tertarik bekerja sama untuk pemotretan arsitektur bulan depan.',
    });
    expect(valid.success).toBe(true);
  });

  it('slugifies Indonesian room titles cleanly', () => {
    expect(slugifyRoomTitle('Ruang Cahaya & Alam')).toBe('ruang-cahaya-alam');
    expect(slugifyRoomTitle('  Potret   2026!  ')).toBe('potret-2026');
  });
});

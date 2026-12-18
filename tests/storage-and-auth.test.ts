import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  hashPin,
  signSessionToken,
  verifyPin,
  verifySessionToken,
} from '@/lib/auth/curator-auth';
import { inspectImageBuffer } from '@/lib/storage/image-inspector';
import {
  CapacityError,
  LocalJsonRepository,
} from '@/lib/storage/local-json-repository';
import { LocalFileMediaStorage } from '@/lib/storage/local-media-storage';
import { MAX_ARTWORKS_PER_ROOM, MAX_ROOMS } from '@/lib/museum/types';

function makeMinimalPng(width: number, height: number): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrLen = Buffer.alloc(4);
  ihdrLen.writeUInt32BE(13, 0);
  const ihdrType = Buffer.from('IHDR', 'ascii');
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 2; // RGB
  const crc = Buffer.alloc(4);
  return Buffer.concat([sig, ihdrLen, ihdrType, ihdrData, crc]);
}

describe('Image inspector, local storage adapters, and curator auth', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'museumphotoqu-test-'));
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('inspects valid PNG magic bytes & dimensions and rejects spoofed non-image files', () => {
    const png = makeMinimalPng(1200, 800);
    const info = inspectImageBuffer(png);
    expect(info.mimeType).toBe('image/png');
    expect(info.extension).toBe('png');
    expect(info.width).toBe(1200);
    expect(info.height).toBe(800);
    expect(info.aspectRatio).toBeCloseTo(1.5, 2);

    const spoofed = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
    expect(() => inspectImageBuffer(spoofed)).toThrow();
  });

  it('blocks path traversal in LocalFileMediaStorage and never deletes starter samples', async () => {
    const uploadsDir = path.join(tempDir, 'uploads');
    const storage = new LocalFileMediaStorage(uploadsDir);

    const png = makeMinimalPng(640, 480);
    const stored = await storage.saveImage(png, 'my-shot.png');
    expect(stored.imageUrl).toMatch(/^\/api\/media\/[a-f0-9-]+\.png$/);
    expect(stored.width).toBe(640);
    expect(stored.height).toBe(480);

    const filename = stored.imageUrl.replace('/api/media/', '');
    const loaded = await storage.readImage(filename);
    expect(loaded).not.toBeNull();
    expect(loaded?.contentType).toBe('image/png');
    expect(loaded?.buffer.equals(png)).toBe(true);

    // Path traversal attempts must return null
    expect(await storage.readImage('../museum-data.json')).toBeNull();
    expect(await storage.readImage('..\\museum-data.json')).toBeNull();
    expect(await storage.readImage('nested/file.png')).toBeNull();

    // Deleting a /samples/ URL must be a safe no-op
    await expect(storage.deleteImage('/samples/room-1-art-1.png')).resolves.toBeUndefined();

    // Deleting a stored upload actually removes the file
    await storage.deleteImage(stored.imageUrl);
    expect(await storage.readImage(filename)).toBeNull();
  });

  it('seeds initial exhibition, enforces room & artwork capacity limits, and handles concurrent writes', async () => {
    const dataPath = path.join(tempDir, 'museum-data.json');
    const repo = new LocalJsonRepository(dataPath, () => hashPin('123456'));

    const initial = await repo.getExhibition();
    expect(initial.rooms).toHaveLength(5);
    expect(initial.rooms.reduce((acc, r) => acc + r.artworks.length, 0)).toBe(15);

    // Add 5 more rooms to reach MAX_ROOMS (10)
    for (let i = 6; i <= MAX_ROOMS; i++) {
      await repo.createRoom({
        title: `Ruang Tambahan ${i}`,
        eraOrSubtitle: '2026',
        curatorialIntro: 'Pengantar ruang tambahan untuk pengujian kapasitas.',
        preset: 'warm-atrium',
        published: true,
      });
    }

    // 11th room must fail with CapacityError
    await expect(
      repo.createRoom({
        title: 'Ruang Kesebelas',
        eraOrSubtitle: '2026',
        curatorialIntro: 'Harus ditolak karena melebihi batas ruangan.',
        preset: 'classic-salon',
        published: true,
      }),
    ).rejects.toBeInstanceOf(CapacityError);

    // Fill room-1 up to MAX_ARTWORKS_PER_ROOM (12) (already has 3)
    const firstRoomId = initial.rooms[0].id;
    for (let i = 4; i <= MAX_ARTWORKS_PER_ROOM; i++) {
      await repo.createArtwork({
        roomId: firstRoomId,
        title: `Karya Uji ${i}`,
        year: '2026',
        location: 'Studio',
        plaqueTeaser: 'Ringkasan singkat karya pengujian.',
        story: 'Cerita lengkap untuk karya pengujian kapasitas ruangan.',
        imageUrl: '/api/media/00000000-0000-0000-0000-000000000001.png',
        aspectRatio: 1.5,
        frameStyle: 'brass-classic',
        displayScale: 'standard',
        wallPlacement: 'auto',
      });
    }

    // 13th artwork must fail with CapacityError
    await expect(
      repo.createArtwork({
        roomId: firstRoomId,
        title: 'Karya Ketiga Belas',
        year: '2026',
        location: 'Studio',
        plaqueTeaser: 'Harus ditolak.',
        story: 'Harus ditolak karena batas 12 karya per ruangan.',
        imageUrl: '/api/media/00000000-0000-0000-0000-000000000002.png',
        aspectRatio: 1.5,
        frameStyle: 'brass-classic',
        displayScale: 'standard',
        wallPlacement: 'auto',
      }),
    ).rejects.toBeInstanceOf(CapacityError);

    // Concurrent inquiry writes must serialize cleanly without JSON corruption
    await Promise.all(
      Array.from({ length: 8 }, (_, idx) =>
        repo.createInquiry({
          name: `Client ${idx + 1}`,
          email: `client${idx + 1}@example.com`,
          projectType: 'Potret',
          message: `Pesan pengujian serentak nomor ${idx + 1} untuk memeriksa antrean penulisan.`,
        }),
      ),
    );

    const allData = await repo.getAllData();
    expect(allData.inquiries).toHaveLength(8);
    const rawText = await fs.readFile(dataPath, 'utf8');
    expect(() => JSON.parse(rawText)).not.toThrow();
  });

  it('hashes and verifies curator PIN and HMAC session tokens securely', () => {
    const hashed = hashPin('654321');
    expect(verifyPin('654321', hashed)).toBe(true);
    expect(verifyPin('123456', hashed)).toBe(false);

    const validToken = signSessionToken({
      role: 'curator',
      exp: Date.now() + 60_000,
    });
    expect(verifySessionToken(validToken)).toBe(true);

    const tampered = `${validToken.slice(0, -2)}xx`;
    expect(verifySessionToken(tampered)).toBe(false);

    const expired = signSessionToken({
      role: 'curator',
      exp: Date.now() - 1_000,
    });
    expect(verifySessionToken(expired)).toBe(false);
  });
});

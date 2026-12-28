import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { CURATOR_COOKIE_NAME } from '@/lib/auth/curator-auth';
import { MAX_UPLOAD_BYTES } from '@/lib/museum/types';
import { createArtworkSchema } from '@/lib/museum/validation';
import { getActiveStorageMode, resetStorageSingletonsForTests } from '@/lib/storage';
import { isSupabasePublicMediaUrl } from '@/lib/storage/supabase-client';
import {
  extractSupabaseMediaFilename,
  SupabaseMediaStorage,
} from '@/lib/storage/supabase-media-storage';
import { POST as loginCurator } from '@/app/api/auth/login/route';
import { POST as signUpload } from '@/app/api/upload/sign/route';

const TEST_SUPABASE_URL = 'https://ijukeiacmwipomqmtrfj.supabase.co';
const SAMPLE_UUID = '123e4567-e89b-12d3-a456-426614174000';

describe('Supabase storage helpers, URL validation, and signed upload flow', () => {
  const savedEnv = {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    MUSEUM_STORAGE_DIR: process.env.MUSEUM_STORAGE_DIR,
    MUSEUM_STORAGE_DRIVER: process.env.MUSEUM_STORAGE_DRIVER,
    VERCEL: process.env.VERCEL,
  };

  afterEach(() => {
    resetStorageSingletonsForTests();
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  });

  it('validates Supabase public media URLs strictly and enforces configured host', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = TEST_SUPABASE_URL;

    const validUrl = `${TEST_SUPABASE_URL}/storage/v1/object/public/museum-media/${SAMPLE_UUID}.jpg`;
    expect(isSupabasePublicMediaUrl(validUrl)).toBe(true);

    // Wrong host must be rejected when NEXT_PUBLIC_SUPABASE_URL is configured
    const foreignHost = `https://otherproject.supabase.co/storage/v1/object/public/museum-media/${SAMPLE_UUID}.jpg`;
    expect(isSupabasePublicMediaUrl(foreignHost)).toBe(false);

    // Wrong bucket, unsupported extension, or path traversal must be rejected
    expect(
      isSupabasePublicMediaUrl(
        `${TEST_SUPABASE_URL}/storage/v1/object/public/other-bucket/${SAMPLE_UUID}.jpg`,
      ),
    ).toBe(false);
    expect(
      isSupabasePublicMediaUrl(
        `${TEST_SUPABASE_URL}/storage/v1/object/public/museum-media/${SAMPLE_UUID}.svg`,
      ),
    ).toBe(false);
    expect(
      isSupabasePublicMediaUrl(
        `${TEST_SUPABASE_URL}/storage/v1/object/public/museum-media/../secret.jpg`,
      ),
    ).toBe(false);

    // Artwork schema accepts valid Supabase Storage URL
    const parsed = createArtworkSchema.safeParse({
      roomId: 'room-cahaya-alam',
      title: 'Cahaya Pagi',
      year: '2026',
      location: 'Bandung',
      plaqueTeaser: 'Sinar pertama menyentuh kabut di lereng utara.',
      story: 'Foto ini diambil tepat saat matahari terbit menembus celah awan tipis.',
      imageUrl: validUrl,
      aspectRatio: 1.5,
      frameStyle: 'warm-oak',
      displayScale: 'standard',
      wallPlacement: 'auto',
    });
    expect(parsed.success).toBe(true);
  });

  it('extracts filenames safely and never deletes /samples/ or foreign URLs', async () => {
    const validUrl = `${TEST_SUPABASE_URL}/storage/v1/object/public/museum-media/${SAMPLE_UUID}.webp`;
    expect(extractSupabaseMediaFilename(validUrl, TEST_SUPABASE_URL)).toBe(
      `${SAMPLE_UUID}.webp`,
    );
    expect(extractSupabaseMediaFilename('/samples/room-1-art-1.jpg', TEST_SUPABASE_URL)).toBeNull();
    expect(
      extractSupabaseMediaFilename(
        `https://evil.supabase.co/storage/v1/object/public/museum-media/${SAMPLE_UUID}.jpg`,
        TEST_SUPABASE_URL,
      ),
    ).toBeNull();

    const removeMock = vi.fn().mockResolvedValue({ data: [], error: null });
    const createSignedUploadUrlMock = vi.fn().mockResolvedValue({
      data: {
        signedUrl: `${TEST_SUPABASE_URL}/storage/v1/object/upload/sign/museum-media/mock.jpg?token=tok`,
        token: 'tok',
        path: 'mock.jpg',
      },
      error: null,
    });
    const getPublicUrlMock = vi.fn().mockImplementation((file: string) => ({
      data: {
        publicUrl: `${TEST_SUPABASE_URL}/storage/v1/object/public/museum-media/${file}`,
      },
    }));

    const fakeClient = {
      storage: {
        from: () => ({
          remove: removeMock,
          createSignedUploadUrl: createSignedUploadUrlMock,
          getPublicUrl: getPublicUrlMock,
        }),
      },
    } as unknown as SupabaseClient;

    const storage = new SupabaseMediaStorage(fakeClient, TEST_SUPABASE_URL);

    // Deleting starter sample must NOT call Supabase remove
    await storage.deleteImage('/samples/room-1-art-1.jpg');
    expect(removeMock).not.toHaveBeenCalled();

    // Deleting valid Supabase bucket URL removes only that safe filename
    await storage.deleteImage(validUrl);
    expect(removeMock).toHaveBeenCalledWith([`${SAMPLE_UUID}.webp`]);

    // Signed upload rejects unsupported MIME or oversized file
    await expect(storage.createSignedUpload('image/svg+xml', 1024)).rejects.toThrow();
    await expect(
      storage.createSignedUpload('image/jpeg', MAX_UPLOAD_BYTES + 1),
    ).rejects.toThrow();

    // Signed upload returns signedUrl + publicUrl for valid JPEG
    const signed = await storage.createSignedUpload('image/jpeg', 2_500_000);
    expect(signed.token).toBe('tok');
    expect(signed.signedUrl).toContain('object/upload/sign/museum-media');
    expect(signed.publicUrl).toMatch(
      /^https:\/\/ijukeiacmwipomqmtrfj\.supabase\.co\/storage\/v1\/object\/public\/museum-media\/[a-f0-9-]+\.jpg$/,
    );
  });

  it('detects active storage mode across local, vercel-ephemeral, and supabase configs', () => {
    delete process.env.MUSEUM_STORAGE_DIR;
    delete process.env.MUSEUM_STORAGE_DRIVER;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.VERCEL;
    expect(getActiveStorageMode()).toBe('local');

    process.env.VERCEL = '1';
    expect(getActiveStorageMode()).toBe('vercel-ephemeral');

    process.env.NEXT_PUBLIC_SUPABASE_URL = TEST_SUPABASE_URL;
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test_key';
    expect(getActiveStorageMode()).toBe('supabase');

    // MUSEUM_STORAGE_DIR always forces local mode for isolated tests
    process.env.MUSEUM_STORAGE_DIR = os.tmpdir();
    expect(getActiveStorageMode()).toBe('local');
  });
});

describe('POST /api/upload/sign route', () => {
  let tempDir: string;
  const prevStorageDir = process.env.MUSEUM_STORAGE_DIR;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'museumphotoqu-sign-'));
    process.env.MUSEUM_STORAGE_DIR = tempDir;
    resetStorageSingletonsForTests();
  });

  afterEach(async () => {
    resetStorageSingletonsForTests();
    if (prevStorageDir === undefined) {
      delete process.env.MUSEUM_STORAGE_DIR;
    } else {
      process.env.MUSEUM_STORAGE_DIR = prevStorageDir;
    }
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('blocks unauthenticated requests, rejects invalid payload, and returns local-direct in local mode', async () => {
    const unauthRes = await signUpload(
      new NextRequest('http://localhost:3000/api/upload/sign', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mimeType: 'image/jpeg', sizeBytes: 100000 }),
      }),
    );
    expect(unauthRes.status).toBe(401);

    const loginRes = await loginCurator(
      new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pin: '123456' }),
      }),
    );
    const cookie = loginRes.cookies.get(CURATOR_COOKIE_NAME)?.value;
    expect(cookie).toBeTruthy();

    const badRes = await signUpload(
      new NextRequest('http://localhost:3000/api/upload/sign', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: `${CURATOR_COOKIE_NAME}=${cookie}`,
        },
        body: JSON.stringify({ mimeType: 'image/gif', sizeBytes: 100000 }),
      }),
    );
    expect(badRes.status).toBe(400);

    const okRes = await signUpload(
      new NextRequest('http://localhost:3000/api/upload/sign', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: `${CURATOR_COOKIE_NAME}=${cookie}`,
        },
        body: JSON.stringify({ mimeType: 'image/jpeg', sizeBytes: 5_000_000 }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ mode: 'local-direct' });
  });
});

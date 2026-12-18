import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { resetStorageSingletonsForTests } from '@/lib/storage';
import { CURATOR_COOKIE_NAME } from '@/lib/auth/curator-auth';
import { GET as getMuseum } from '@/app/api/museum/route';
import { POST as loginCurator } from '@/app/api/auth/login/route';
import { GET as getSession } from '@/app/api/auth/session/route';
import { POST as createRoom } from '@/app/api/rooms/route';
import { PATCH as updateArtwork, DELETE as deleteArtwork } from '@/app/api/artworks/[id]/route';
import { POST as uploadImage } from '@/app/api/upload/route';
import { GET as serveMedia } from '@/app/api/media/[filename]/route';
import { GET as listInquiries, POST as createInquiry } from '@/app/api/inquiries/route';

function makeMinimalPng(width: number, height: number): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrLen = Buffer.alloc(4);
  ihdrLen.writeUInt32BE(13, 0);
  const ihdrType = Buffer.from('IHDR', 'ascii');
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 2;
  const crc = Buffer.alloc(4);
  return Buffer.concat([sig, ihdrLen, ihdrType, ihdrData, crc]);
}

function makeCookieHeader(cookieValue: string): HeadersInit {
  return {
    cookie: `${CURATOR_COOKIE_NAME}=${cookieValue}`,
  };
}

describe('Next.js API Route Handlers', () => {
  let tempDir: string;
  const prevStorageDir = process.env.MUSEUM_STORAGE_DIR;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'museumphotoqu-api-'));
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

  async function loginAndGetCookie(): Promise<string> {
    const req = new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pin: '123456' }),
    });
    const res = await loginCurator(req);
    expect(res.status).toBe(200);
    const cookie = res.cookies.get(CURATOR_COOKIE_NAME)?.value;
    expect(cookie).toBeTruthy();
    return cookie!;
  }

  it('returns public exhibition without exposing curatorPinHash and blocks unauthenticated curator mutations', async () => {
    const res = await getMuseum();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.rooms).toHaveLength(5);
    expect(body.settings.curatorPinHash).toBeUndefined();

    const unauthReq = new NextRequest('http://localhost:3000/api/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Ruang Gelap',
        eraOrSubtitle: '2026',
        curatorialIntro: 'Harus ditolak tanpa cookie sesi.',
        preset: 'noir-industrial',
      }),
    });
    const unauthRes = await createRoom(unauthReq);
    expect(unauthRes.status).toBe(401);

    const sessionRes = await getSession(new NextRequest('http://localhost:3000/api/auth/session'));
    expect(await sessionRes.json()).toEqual({ authenticated: false });
  });

  it('rejects spoofed uploads, serves valid uploads, blocks media path traversal, and flips isSample safely', async () => {
    const cookie = await loginAndGetCookie();

    // 1. Spoofed file pretending to be image/jpeg
    const spoofForm = new FormData();
    spoofForm.append(
      'file',
      new File([new TextEncoder().encode('<svg onload=alert(1)>')], 'evil.jpg', {
        type: 'image/jpeg',
      }),
    );
    const spoofReq = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      headers: makeCookieHeader(cookie),
      body: spoofForm,
    });
    const spoofRes = await uploadImage(spoofReq);
    expect(spoofRes.status).toBe(400);

    // 2. Valid PNG upload
    const png = makeMinimalPng(1000, 750);
    const goodForm = new FormData();
    goodForm.append('file', new File([new Uint8Array(png)], 'photo.png', { type: 'image/png' }));
    const goodReq = new NextRequest('http://localhost:3000/api/upload', {
      method: 'POST',
      headers: makeCookieHeader(cookie),
      body: goodForm,
    });
    const goodRes = await uploadImage(goodReq);
    expect(goodRes.status).toBe(201);
    const uploaded = await goodRes.json();
    expect(uploaded.imageUrl).toMatch(/^\/api\/media\/[a-f0-9-]+\.png$/);
    expect(uploaded.width).toBe(1000);
    expect(uploaded.height).toBe(750);

    // 3. Stream back via /api/media/[filename]
    const filename = uploaded.imageUrl.replace('/api/media/', '');
    const mediaRes = await serveMedia(
      new NextRequest(`http://localhost:3000/api/media/${filename}`),
      { params: Promise.resolve({ filename }) },
    );
    expect(mediaRes.status).toBe(200);
    expect(mediaRes.headers.get('content-type')).toBe('image/png');
    const returnedBytes = Buffer.from(await mediaRes.arrayBuffer());
    expect(returnedBytes.equals(png)).toBe(true);

    // 4. Path traversal blocked
    const badMediaRes = await serveMedia(
      new NextRequest('http://localhost:3000/api/media/..%2Fmuseum-data.json'),
      { params: Promise.resolve({ filename: '../museum-data.json' }) },
    );
    expect(badMediaRes.status).toBe(400);

    // 5. Replace starter sample artwork image -> isSample becomes false
    const patchRes = await updateArtwork(
      new NextRequest('http://localhost:3000/api/artworks/art-1-1', {
        method: 'PATCH',
        headers: {
          ...makeCookieHeader(cookie),
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          imageUrl: uploaded.imageUrl,
          aspectRatio: uploaded.aspectRatio,
        }),
      }),
      { params: Promise.resolve({ id: 'art-1-1' }) },
    );
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.artwork.isSample).toBe(false);

    // 6. Deleting user-uploaded artwork removes the uploaded media file
    const delRes = await deleteArtwork(
      new NextRequest('http://localhost:3000/api/artworks/art-1-1', {
        method: 'DELETE',
        headers: makeCookieHeader(cookie),
      }),
      { params: Promise.resolve({ id: 'art-1-1' }) },
    );
    expect(delRes.status).toBe(200);

    const afterDelMedia = await serveMedia(
      new NextRequest(`http://localhost:3000/api/media/${filename}`),
      { params: Promise.resolve({ filename }) },
    );
    expect(afterDelMedia.status).toBe(404);
  });

  it('accepts public client inquiries and restricts inbox listing to authenticated curator', async () => {
    const postRes = await createInquiry(
      new NextRequest('http://localhost:3000/api/inquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Nadia Kusuma',
          email: 'nadia@example.com',
          projectType: 'Potret Brand',
          message: 'Kami ingin memesan sesi foto editorial studio pada awal bulan depan.',
        }),
      }),
    );
    expect(postRes.status).toBe(201);

    const unauthList = await listInquiries(new NextRequest('http://localhost:3000/api/inquiries'));
    expect(unauthList.status).toBe(401);

    const cookie = await loginAndGetCookie();
    const authList = await listInquiries(
      new NextRequest('http://localhost:3000/api/inquiries', {
        headers: makeCookieHeader(cookie),
      }),
    );
    expect(authList.status).toBe(200);
    const { inquiries } = await authList.json();
    expect(inquiries).toHaveLength(1);
    expect(inquiries[0].name).toBe('Nadia Kusuma');
  });
});

import { NextRequest, NextResponse } from 'next/server';
import { getMediaStorage } from '@/lib/storage';
import { isSafeMediaFilename } from '@/lib/storage/local-media-storage';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> },
) {
  const { filename } = await context.params;
  if (!isSafeMediaFilename(filename)) {
    return NextResponse.json({ error: 'Nama berkas media tidak valid.' }, { status: 400 });
  }

  const media = await getMediaStorage().readImage(filename);
  if (!media) {
    return NextResponse.json({ error: 'Berkas foto tidak ditemukan.' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(media.buffer), {
    status: 200,
    headers: {
      'Content-Type': media.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

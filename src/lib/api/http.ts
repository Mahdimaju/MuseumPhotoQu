import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { CURATOR_COOKIE_NAME, verifySessionToken } from '@/lib/auth/curator-auth';
import { InvalidImageError } from '@/lib/storage/image-inspector';
import { CapacityError, NotFoundError } from '@/lib/storage/local-json-repository';

export function isRequestAuthenticated(request: NextRequest): boolean {
  const token = request.cookies.get(CURATOR_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function requireCuratorAuth(request: NextRequest): NextResponse | null {
  if (!isRequestAuthenticated(request)) {
    return NextResponse.json(
      { error: 'Sesi kurator diperlukan. Silakan masukkan PIN Kurator terlebih dahulu.' },
      { status: 401 },
    );
  }
  return null;
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    const firstMessage =
      error.issues[0]?.message ?? 'Data yang dikirim belum lengkap atau tidak valid.';
    return NextResponse.json(
      {
        error: firstMessage,
        issues: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }
  if (error instanceof CapacityError || error instanceof InvalidImageError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof NotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  console.error('[MuseumPhotoQu API Error]', error);
  return NextResponse.json(
    { error: 'Terjadi kesalahan pada server lokal. Silakan coba beberapa saat lagi.' },
    { status: 500 },
  );
}

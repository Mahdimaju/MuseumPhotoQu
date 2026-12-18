import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  CURATOR_COOKIE_NAME,
  createSessionToken,
  verifyPin,
} from '@/lib/auth/curator-auth';
import { handleApiError } from '@/lib/api/http';
import { getMuseumRepository } from '@/lib/storage';

const loginSchema = z.object({
  pin: z.string().min(1, 'Masukkan PIN Kurator terlebih dahulu.'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { pin } = loginSchema.parse(body);
    const settings = await getMuseumRepository().getSettings();

    if (!verifyPin(pin, settings.curatorPinHash)) {
      return NextResponse.json(
        { error: 'PIN Kurator tidak cocok. Periksa kembali dan coba lagi.' },
        { status: 401 },
      );
    }

    const token = createSessionToken();
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(CURATOR_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

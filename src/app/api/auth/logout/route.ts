import { NextResponse } from 'next/server';
import { CURATOR_COOKIE_NAME } from '@/lib/auth/curator-auth';

export async function POST() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(CURATOR_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}

import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { createArtworkSchema } from '@/lib/museum/validation';
import { getMuseumRepository } from '@/lib/storage';

export async function POST(request: NextRequest) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    const input = createArtworkSchema.parse(body);
    const artwork = await getMuseumRepository().createArtwork(input);
    return NextResponse.json({ artwork }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

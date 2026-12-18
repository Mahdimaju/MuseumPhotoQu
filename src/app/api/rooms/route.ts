import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { createRoomSchema } from '@/lib/museum/validation';
import { getMuseumRepository } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const data = await getMuseumRepository().getAllData();
    return NextResponse.json({
      rooms: data.rooms,
      artworks: data.artworks,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    const input = createRoomSchema.parse(body);
    const room = await getMuseumRepository().createRoom(input);
    return NextResponse.json({ room }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

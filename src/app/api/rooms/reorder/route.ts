import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { reorderIdsSchema } from '@/lib/museum/validation';
import { getMuseumRepository } from '@/lib/storage';

export async function POST(request: NextRequest) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    const { ids } = reorderIdsSchema.parse(body);
    const rooms = await getMuseumRepository().reorderRooms(ids);
    return NextResponse.json({ rooms });
  } catch (error) {
    return handleApiError(error);
  }
}

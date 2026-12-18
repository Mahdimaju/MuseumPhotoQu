import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { reorderIdsSchema } from '@/lib/museum/validation';
import { getMuseumRepository } from '@/lib/storage';

export async function POST(request: NextRequest) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    const { ids, roomId } = reorderIdsSchema.parse(body);
    if (!roomId) {
      return NextResponse.json(
        { error: 'ID ruangan diperlukan untuk mengatur ulang urutan karya.' },
        { status: 400 },
      );
    }
    const artworks = await getMuseumRepository().reorderArtworks(roomId, ids);
    return NextResponse.json({ artworks });
  } catch (error) {
    return handleApiError(error);
  }
}

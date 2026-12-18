import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { updateRoomSchema } from '@/lib/museum/validation';
import { getMediaStorage, getMuseumRepository } from '@/lib/storage';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const input = updateRoomSchema.parse(body);
    const room = await getMuseumRepository().updateRoom(id, input);
    return NextResponse.json({ room });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const { id } = await context.params;
    const { deletedArtworkImageUrls } = await getMuseumRepository().deleteRoom(id);
    const media = getMediaStorage();
    await Promise.all(deletedArtworkImageUrls.map((url) => media.deleteImage(url)));
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}

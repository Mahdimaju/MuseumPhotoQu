import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { updateArtworkSchema } from '@/lib/museum/validation';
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
    const input = updateArtworkSchema.parse(body);
    const { artwork, previousImageUrl } = await getMuseumRepository().updateArtwork(
      id,
      input,
    );
    if (previousImageUrl) {
      await getMediaStorage().deleteImage(previousImageUrl);
    }
    return NextResponse.json({ artwork });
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
    const { deletedImageUrl } = await getMuseumRepository().deleteArtwork(id);
    if (deletedImageUrl) {
      await getMediaStorage().deleteImage(deletedImageUrl);
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}

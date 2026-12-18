import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { getMuseumRepository } from '@/lib/storage';

const readPatchSchema = z.object({
  read: z.boolean(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const { read } = readPatchSchema.parse(body);
    const inquiry = await getMuseumRepository().setInquiryRead(id, read);
    return NextResponse.json({ inquiry });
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
    await getMuseumRepository().deleteInquiry(id);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}

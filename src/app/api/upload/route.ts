import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { getMediaStorage } from '@/lib/storage';

export async function POST(request: NextRequest) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Pilih berkas foto terlebih dahulu sebelum mengunggah.' },
        { status: 400 },
      );
    }
    const arrayBuffer = await file.arrayBuffer();
    const stored = await getMediaStorage().saveImage(
      Buffer.from(arrayBuffer),
      file.name,
    );
    return NextResponse.json(stored, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

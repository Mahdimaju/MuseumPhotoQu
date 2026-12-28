import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { signUploadSchema } from '@/lib/museum/validation';
import { getMediaStorage } from '@/lib/storage';

export async function POST(request: NextRequest) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    const parsed = signUploadSchema.parse(body);

    const mediaStorage = getMediaStorage();
    if (!mediaStorage.createSignedUpload) {
      return NextResponse.json({ mode: 'local-direct' as const }, { status: 200 });
    }

    const signed = await mediaStorage.createSignedUpload(
      parsed.mimeType,
      parsed.sizeBytes,
    );
    return NextResponse.json(
      {
        mode: 'supabase-signed' as const,
        signedUrl: signed.signedUrl,
        token: signed.token,
        path: signed.path,
        publicUrl: signed.publicUrl,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

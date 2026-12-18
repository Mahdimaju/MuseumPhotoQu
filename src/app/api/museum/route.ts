import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api/http';
import { getMuseumRepository } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const exhibition = await getMuseumRepository().getExhibition();
    return NextResponse.json(exhibition);
  } catch (error) {
    return handleApiError(error);
  }
}

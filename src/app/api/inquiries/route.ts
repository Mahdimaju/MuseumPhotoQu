import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { createInquirySchema } from '@/lib/museum/validation';
import { getMuseumRepository } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const data = await getMuseumRepository().getAllData();
    return NextResponse.json({ inquiries: data.inquiries });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = createInquirySchema.parse(body);
    const inquiry = await getMuseumRepository().createInquiry(input);
    return NextResponse.json({ inquiry }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

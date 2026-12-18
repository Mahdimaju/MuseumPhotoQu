import { NextRequest, NextResponse } from 'next/server';
import { isRequestAuthenticated } from '@/lib/api/http';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return NextResponse.json({
    authenticated: isRequestAuthenticated(request),
  });
}

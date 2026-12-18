import { NextRequest, NextResponse } from 'next/server';
import { hashPin, verifyPin } from '@/lib/auth/curator-auth';
import { handleApiError, requireCuratorAuth } from '@/lib/api/http';
import { changePinSchema, updateSettingsSchema } from '@/lib/museum/validation';
import { getMuseumRepository } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const exhibition = await getMuseumRepository().getExhibition();
    return NextResponse.json({ settings: exhibition.settings });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const denied = requireCuratorAuth(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    if ('currentPin' in body || 'newPin' in body) {
      const { currentPin, newPin } = changePinSchema.parse(body);
      const repo = getMuseumRepository();
      const settings = await repo.getSettings();
      if (!verifyPin(currentPin, settings.curatorPinHash)) {
        return NextResponse.json(
          { error: 'PIN saat ini tidak sesuai.' },
          { status: 400 },
        );
      }
      await repo.updatePinHash(hashPin(newPin));
      return NextResponse.json({ pinUpdated: true });
    }

    const input = updateSettingsSchema.parse(body);
    const updated = await getMuseumRepository().updateSettings(input);
    return NextResponse.json({ settings: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

import { cookies } from 'next/headers';
import { CURATOR_COOKIE_NAME, verifySessionToken } from '@/lib/auth/curator-auth';
import { getActiveStorageMode, getMuseumRepository } from '@/lib/storage';
import { CuratorShell } from '@/components/curator/CuratorShell';

export const dynamic = 'force-dynamic';

export default async function CuratorPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(CURATOR_COOKIE_NAME)?.value;
  const isAuthenticated = verifySessionToken(token);

  const repo = getMuseumRepository();
  const storageMode = getActiveStorageMode();
  const exhibition = await repo.getExhibition();

  if (!isAuthenticated) {
    return (
      <CuratorShell
        initialAuthenticated={false}
        initialMuseumName={exhibition.settings.museumName}
        initialData={null}
        storageMode={storageMode}
      />
    );
  }

  const all = await repo.getAllData();
  const { curatorPinHash: _hidden, ...publicSettings } = all.settings;
  void _hidden;

  return (
    <CuratorShell
      initialAuthenticated={true}
      initialMuseumName={publicSettings.museumName}
      storageMode={storageMode}
      initialData={{
        settings: publicSettings,
        rooms: all.rooms,
        artworks: all.artworks,
        inquiries: all.inquiries,
      }}
    />
  );
}

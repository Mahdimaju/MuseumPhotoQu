import { getMuseumRepository } from '@/lib/storage';
import { MuseumExperience } from '@/components/museum/MuseumExperience';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams: Promise<{ room?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const [exhibition, params] = await Promise.all([
    getMuseumRepository().getExhibition(),
    searchParams,
  ]);

  const initialRoomSlug =
    typeof params.room === 'string' && params.room.trim().length > 0
      ? params.room.trim()
      : null;

  return (
    <MuseumExperience
      exhibition={exhibition}
      initialRoomSlug={initialRoomSlug}
    />
  );
}

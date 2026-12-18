import path from 'node:path';
import { getInitialCuratorPin, hashPin } from '@/lib/auth/curator-auth';
import type { MediaStorage, MuseumRepository } from './interfaces';
import { LocalJsonRepository } from './local-json-repository';
import { LocalFileMediaStorage } from './local-media-storage';

let repoSingleton: MuseumRepository | null = null;
let mediaSingleton: MediaStorage | null = null;

function getStorageRoot(): string {
  return process.env.MUSEUM_STORAGE_DIR
    ? path.resolve(process.env.MUSEUM_STORAGE_DIR)
    : path.join(process.cwd(), 'storage');
}

export function getMuseumRepository(): MuseumRepository {
  if (!repoSingleton) {
    const filePath = path.join(getStorageRoot(), 'museum-data.json');
    repoSingleton = new LocalJsonRepository(filePath, () =>
      hashPin(getInitialCuratorPin()),
    );
  }
  return repoSingleton;
}

export function getMediaStorage(): MediaStorage {
  if (!mediaSingleton) {
    const uploadsDir = path.join(getStorageRoot(), 'uploads');
    mediaSingleton = new LocalFileMediaStorage(uploadsDir);
  }
  return mediaSingleton;
}

export function resetStorageSingletonsForTests(): void {
  repoSingleton = null;
  mediaSingleton = null;
}

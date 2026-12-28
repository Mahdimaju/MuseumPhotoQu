import os from 'node:os';
import path from 'node:path';
import { getInitialCuratorPin, hashPin } from '@/lib/auth/curator-auth';
import type { MediaStorage, MuseumRepository } from './interfaces';
import { LocalJsonRepository } from './local-json-repository';
import { LocalFileMediaStorage } from './local-media-storage';
import {
  createSupabaseAdminClient,
  getSupabaseUrl,
  isSupabaseConfigured,
} from './supabase-client';
import { SupabaseMediaStorage } from './supabase-media-storage';
import { SupabaseMuseumRepository } from './supabase-repository';

export type ActiveStorageMode = 'supabase' | 'local' | 'vercel-ephemeral';

let repoSingleton: MuseumRepository | null = null;
let mediaSingleton: MediaStorage | null = null;

export function getActiveStorageMode(): ActiveStorageMode {
  if (isSupabaseConfigured()) {
    return 'supabase';
  }
  if (process.env.VERCEL === '1' && !process.env.MUSEUM_STORAGE_DIR) {
    return 'vercel-ephemeral';
  }
  return 'local';
}

function getStorageRoot(): string {
  if (process.env.MUSEUM_STORAGE_DIR) {
    return path.resolve(process.env.MUSEUM_STORAGE_DIR);
  }
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'museumphotoqu-preview');
  }
  return path.join(process.cwd(), 'storage');
}

export function getMuseumRepository(): MuseumRepository {
  if (!repoSingleton) {
    if (isSupabaseConfigured()) {
      const client = createSupabaseAdminClient();
      repoSingleton = new SupabaseMuseumRepository(client, () =>
        hashPin(getInitialCuratorPin()),
      );
    } else {
      const filePath = path.join(getStorageRoot(), 'museum-data.json');
      repoSingleton = new LocalJsonRepository(filePath, () =>
        hashPin(getInitialCuratorPin()),
      );
    }
  }
  return repoSingleton;
}

export function getMediaStorage(): MediaStorage {
  if (!mediaSingleton) {
    if (isSupabaseConfigured()) {
      const client = createSupabaseAdminClient();
      const supabaseUrl = getSupabaseUrl()!;
      mediaSingleton = new SupabaseMediaStorage(client, supabaseUrl);
    } else {
      const uploadsDir = path.join(getStorageRoot(), 'uploads');
      mediaSingleton = new LocalFileMediaStorage(uploadsDir);
    }
  }
  return mediaSingleton;
}

export function resetStorageSingletonsForTests(): void {
  repoSingleton = null;
  mediaSingleton = null;
}

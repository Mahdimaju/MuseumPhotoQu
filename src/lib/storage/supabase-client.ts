import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_MEDIA_BUCKET = 'museum-media';

const GENERIC_SUPABASE_MEDIA_PATTERN =
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/museum-media\/[a-f0-9-]+\.(jpg|jpeg|png|webp|avif)$/i;

export function getSupabaseUrl(): string | null {
  const raw =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.SUPABASE_URL?.trim() ||
    '';
  if (!raw) return null;
  return raw.replace(/\/+$/, '');
}

export function getSupabaseServiceKey(): string | null {
  const raw =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    '';
  return raw || null;
}

export function isSupabaseConfigured(): boolean {
  if (process.env.MUSEUM_STORAGE_DRIVER === 'local') {
    return false;
  }
  if (process.env.MUSEUM_STORAGE_DIR) {
    return false;
  }
  return Boolean(getSupabaseUrl() && getSupabaseServiceKey());
}

export function createSupabaseAdminClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  if (!url || !serviceKey) {
    throw new Error(
      'Konfigurasi Supabase belum lengkap. Pastikan NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY sudah diisi.',
    );
  }
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function isSupabasePublicMediaUrl(url: string): boolean {
  if (!GENERIC_SUPABASE_MEDIA_PATTERN.test(url)) {
    return false;
  }
  const configuredUrl = getSupabaseUrl();
  if (!configuredUrl) {
    return true;
  }
  const expectedPrefix = `${configuredUrl}/storage/v1/object/public/${SUPABASE_MEDIA_BUCKET}/`;
  return url.startsWith(expectedPrefix);
}

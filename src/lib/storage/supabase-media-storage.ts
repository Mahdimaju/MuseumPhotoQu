import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MAX_UPLOAD_BYTES } from '@/lib/museum/types';
import { inspectImageBuffer, InvalidImageError } from './image-inspector';
import type { MediaStorage, SignedUploadInstruction, StoredImageInfo } from './interfaces';
import { isSafeMediaFilename } from './local-media-storage';
import { SUPABASE_MEDIA_BUCKET } from './supabase-client';

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};

export function extractSupabaseMediaFilename(
  imageUrl: string,
  supabaseUrl: string,
  bucket: string = SUPABASE_MEDIA_BUCKET,
): string | null {
  const prefix = `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${bucket}/`;
  if (!imageUrl.startsWith(prefix)) {
    return null;
  }
  const filename = imageUrl.slice(prefix.length);
  if (!isSafeMediaFilename(filename)) {
    return null;
  }
  return filename;
}

export class SupabaseMediaStorage implements MediaStorage {
  constructor(
    private readonly client: SupabaseClient,
    private readonly supabaseUrl: string,
    private readonly bucket: string = SUPABASE_MEDIA_BUCKET,
  ) {}

  async saveImage(buffer: Buffer, originalName?: string): Promise<StoredImageInfo> {
    void originalName;
    const inspected = inspectImageBuffer(buffer);
    const filename = `${crypto.randomUUID()}.${inspected.extension}`;

    const { error } = await this.client.storage
      .from(this.bucket)
      .upload(filename, buffer, {
        contentType: inspected.mimeType,
        cacheControl: '31536000',
        upsert: false,
      });

    if (error) {
      throw new Error(`Gagal menyimpan foto ke Supabase Storage: ${error.message}`);
    }

    const { data: pub } = this.client.storage.from(this.bucket).getPublicUrl(filename);

    return {
      imageUrl: pub.publicUrl,
      filename,
      mimeType: inspected.mimeType,
      width: inspected.width,
      height: inspected.height,
      aspectRatio: inspected.aspectRatio,
    };
  }

  async createSignedUpload(
    mimeType: string,
    sizeBytes: number,
  ): Promise<SignedUploadInstruction> {
    const ext = EXT_BY_MIME[mimeType.toLowerCase()];
    if (!ext) {
      throw new InvalidImageError(
        'Format file tidak didukung. Unggah foto dalam format JPEG, PNG, WebP, atau AVIF.',
      );
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      throw new InvalidImageError('Berkas foto kosong atau tidak terbaca.');
    }
    if (sizeBytes > MAX_UPLOAD_BYTES) {
      throw new InvalidImageError('Ukuran foto maksimal 10 MB.');
    }

    const filename = `${crypto.randomUUID()}.${ext}`;
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .createSignedUploadUrl(filename);

    if (error || !data) {
      throw new Error(
        `Gagal menyiapkan tautan unggah Supabase Storage: ${error?.message ?? 'respons kosong'}`,
      );
    }

    const { data: pub } = this.client.storage.from(this.bucket).getPublicUrl(filename);

    return {
      signedUrl: data.signedUrl,
      token: data.token,
      path: data.path,
      publicUrl: pub.publicUrl,
    };
  }

  async readImage(
    filename: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    if (!isSafeMediaFilename(filename)) {
      return null;
    }
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .download(filename);
    if (error || !data) {
      return null;
    }
    const arrayBuffer = await data.arrayBuffer();
    const ext = filename.split('.').pop()?.toLowerCase() ?? '';
    return {
      buffer: Buffer.from(arrayBuffer),
      contentType: data.type || MIME_BY_EXT[ext] || 'application/octet-stream',
    };
  }

  async deleteImage(imageUrl: string): Promise<void> {
    // Starter samples under /samples/ and external links outside our bucket are never deleted.
    const filename = extractSupabaseMediaFilename(imageUrl, this.supabaseUrl, this.bucket);
    if (!filename) {
      return;
    }
    try {
      await this.client.storage.from(this.bucket).remove([filename]);
    } catch {
      // Ignore already-deleted objects
    }
  }
}

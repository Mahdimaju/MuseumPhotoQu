import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { inspectImageBuffer } from './image-inspector';
import type { MediaStorage, StoredImageInfo } from './interfaces';

const SAFE_FILENAME_PATTERN = /^[a-f0-9-]+\.(jpg|jpeg|png|webp|avif)$/i;

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

export function isSafeMediaFilename(filename: string): boolean {
  return SAFE_FILENAME_PATTERN.test(filename);
}

export class LocalFileMediaStorage implements MediaStorage {
  constructor(private readonly uploadsDir: string) {}

  async saveImage(buffer: Buffer, originalName?: string): Promise<StoredImageInfo> {
    void originalName;
    const inspected = inspectImageBuffer(buffer);
    await fs.mkdir(this.uploadsDir, { recursive: true });
    const filename = `${crypto.randomUUID()}.${inspected.extension}`;
    const fullPath = path.join(/*turbopackIgnore: true*/ this.uploadsDir, filename);
    await fs.writeFile(fullPath, buffer);

    return {
      imageUrl: `/api/media/${filename}`,
      filename,
      mimeType: inspected.mimeType,
      width: inspected.width,
      height: inspected.height,
      aspectRatio: inspected.aspectRatio,
    };
  }

  async readImage(
    filename: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    if (!isSafeMediaFilename(filename)) {
      return null;
    }
    const resolvedBase = path.resolve(this.uploadsDir);
    const fullPath = path.resolve(resolvedBase, filename);
    if (!fullPath.startsWith(resolvedBase + path.sep)) {
      return null;
    }
    try {
      const buffer = await fs.readFile(fullPath);
      const ext = path.extname(filename).toLowerCase();
      return {
        buffer,
        contentType: MIME_BY_EXT[ext] ?? 'application/octet-stream',
      };
    } catch {
      return null;
    }
  }

  async deleteImage(imageUrl: string): Promise<void> {
    // Starter sample assets under /samples/ are tracked seed files and are never deleted.
    if (!imageUrl.startsWith('/api/media/')) {
      return;
    }
    const filename = imageUrl.slice('/api/media/'.length);
    if (!isSafeMediaFilename(filename)) {
      return;
    }
    const resolvedBase = path.resolve(this.uploadsDir);
    const fullPath = path.resolve(resolvedBase, filename);
    if (!fullPath.startsWith(resolvedBase + path.sep)) {
      return;
    }
    try {
      await fs.unlink(fullPath);
    } catch {
      // Ignore already-deleted files
    }
  }
}

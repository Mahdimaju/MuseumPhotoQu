import { MAX_UPLOAD_BYTES } from '@/lib/museum/types';

export interface InspectedImage {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/avif';
  extension: 'png' | 'jpg' | 'webp' | 'avif';
  width: number;
  height: number;
  aspectRatio: number;
}

export class InvalidImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidImageError';
  }
}

function clampAspectRatio(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 1.5;
  }
  const raw = width / height;
  return Math.round(Math.min(3.2, Math.max(0.35, raw)) * 1000) / 1000;
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } {
  if (buf.length < 24 || buf.toString('ascii', 12, 16) !== 'IHDR') {
    throw new InvalidImageError('Berkas PNG rusak atau tidak memiliki header ukuran yang valid.');
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } {
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    if (marker === 0xd8 || marker === 0x01) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) {
      break;
    }
    const segmentLength = buf.readUInt16BE(offset + 2);
    if (segmentLength < 2) {
      break;
    }
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && offset + 8 < buf.length) {
      return {
        height: buf.readUInt16BE(offset + 5),
        width: buf.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + segmentLength;
  }
  return { width: 1600, height: 1067 };
}

function parseWebpDimensions(buf: Buffer): { width: number; height: number } {
  if (buf.length < 30) {
    return { width: 1600, height: 1067 };
  }
  const chunkHeader = buf.toString('ascii', 12, 16);
  if (chunkHeader === 'VP8X' && buf.length >= 30) {
    const width = 1 + buf.readUIntLE(24, 3);
    const height = 1 + buf.readUIntLE(27, 3);
    return { width, height };
  }
  if (chunkHeader === 'VP8 ' && buf.length >= 30) {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height };
  }
  if (chunkHeader === 'VP8L' && buf.length >= 25) {
    const b0 = buf[21];
    const b1 = buf[22];
    const b2 = buf[23];
    const b3 = buf[24];
    const width = 1 + (((b1 & 0x3f) << 8) | b0);
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return { width, height };
  }
  return { width: 1600, height: 1067 };
}

function parseAvifDimensions(buf: Buffer): { width: number; height: number } {
  // Scan for ISOBMFF 'ispe' box containing 32-bit width and height
  const ispe = Buffer.from('ispe', 'ascii');
  const idx = buf.indexOf(ispe);
  if (idx !== -1 && idx + 16 <= buf.length) {
    const width = buf.readUInt32BE(idx + 8);
    const height = buf.readUInt32BE(idx + 12);
    if (width > 0 && height > 0) {
      return { width, height };
    }
  }
  return { width: 1600, height: 1067 };
}

export function inspectImageBuffer(buffer: Buffer): InspectedImage {
  if (!buffer || buffer.length < 12) {
    throw new InvalidImageError('Berkas terlalu kecil atau bukan gambar yang valid.');
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new InvalidImageError('Ukuran foto maksimal 10 MB.');
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    const { width, height } = parsePngDimensions(buffer);
    return {
      mimeType: 'image/png',
      extension: 'png',
      width,
      height,
      aspectRatio: clampAspectRatio(width, height),
    };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    const { width, height } = parseJpegDimensions(buffer);
    return {
      mimeType: 'image/jpeg',
      extension: 'jpg',
      width,
      height,
      aspectRatio: clampAspectRatio(width, height),
    };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const { width, height } = parseWebpDimensions(buffer);
    return {
      mimeType: 'image/webp',
      extension: 'webp',
      width,
      height,
      aspectRatio: clampAspectRatio(width, height),
    };
  }

  // AVIF: ....ftypavif or ....ftypavis
  if (
    buffer.toString('ascii', 4, 8) === 'ftyp' &&
    (buffer.toString('ascii', 8, 12) === 'avif' ||
      buffer.toString('ascii', 8, 12) === 'avis' ||
      buffer.toString('ascii', 8, 12) === 'mif1')
  ) {
    const { width, height } = parseAvifDimensions(buffer);
    return {
      mimeType: 'image/avif',
      extension: 'avif',
      width,
      height,
      aspectRatio: clampAspectRatio(width, height),
    };
  }

  throw new InvalidImageError(
    'Format file tidak didukung. Unggah foto dalam format JPEG, PNG, WebP, atau AVIF.',
  );
}

import { z } from 'zod';
import { MAX_UPLOAD_BYTES } from '@/lib/museum/types';
import { isSupabasePublicMediaUrl } from '@/lib/storage/supabase-client';

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Format warna harus berupa kode hex 6 digit, misalnya #D4A853.');

const optionalHexColorSchema = z
  .union([hexColorSchema, z.literal('')])
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

export const roomPresetIdSchema = z.enum([
  'warm-atrium',
  'noir-industrial',
  'classic-salon',
  'brutalist-concrete',
  'chronicle-rotunda',
]);

export const frameStyleSchema = z.enum([
  'brass-classic',
  'dark-gallery',
  'warm-oak',
  'frameless-float',
]);

export const displayScaleSchema = z.enum(['centerpiece', 'standard', 'intimate']);
export const wallPlacementSchema = z.enum(['auto', 'left', 'right', 'center']);

export const createRoomSchema = z.object({
  title: z.string().trim().min(2, 'Judul ruangan minimal 2 karakter.').max(80, 'Judul ruangan maksimal 80 karakter.'),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.')
    .max(80)
    .optional(),
  eraOrSubtitle: z.string().trim().max(90, 'Subjudul maksimal 90 karakter.').default('Koleksi Pameran'),
  curatorialIntro: z
    .string()
    .trim()
    .min(5, 'Tuliskan pengantar ruangan singkat (minimal 5 karakter).')
    .max(600, 'Pengantar ruangan maksimal 600 karakter.'),
  preset: roomPresetIdSchema,
  wallColorOverride: optionalHexColorSchema,
  lightColorOverride: optionalHexColorSchema,
  published: z.boolean().optional().default(true),
});

export const updateRoomSchema = createRoomSchema.partial();

const cameraMetaSchema = z
  .object({
    camera: z.string().trim().max(80).optional(),
    lens: z.string().trim().max(80).optional(),
    settings: z.string().trim().max(80).optional(),
  })
  .optional();

export const createArtworkSchema = z.object({
  roomId: z.string().trim().min(1, 'Ruangan harus dipilih.'),
  title: z.string().trim().min(2, 'Judul karya minimal 2 karakter.').max(100, 'Judul karya maksimal 100 karakter.'),
  year: z.string().trim().min(2, 'Tahun atau waktu pemotretan wajib diisi.').max(30),
  location: z.string().trim().min(2, 'Lokasi pemotretan wajib diisi.').max(80),
  plaqueTeaser: z
    .string()
    .trim()
    .min(5, 'Ringkasan plakat minimal 5 karakter.')
    .max(200, 'Ringkasan plakat maksimal 200 karakter.'),
  story: z.string().trim().min(10, 'Cerita karya minimal 10 karakter.').max(3000, 'Cerita karya maksimal 3000 karakter.'),
  behindTheShot: z
    .string()
    .trim()
    .max(1200, 'Catatan balik layar maksimal 1200 karakter.')
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  cameraMeta: cameraMetaSchema,
  imageUrl: z
    .string()
    .trim()
    .refine(
      (url) =>
        url.startsWith('/api/media/') ||
        url.startsWith('/samples/') ||
        isSupabasePublicMediaUrl(url),
      'URL gambar harus berasal dari unggahan museum, penyimpanan Supabase, atau aset sampel.',
    ),
  aspectRatio: z.number().finite().min(0.35).max(3.2).default(1.5),
  frameStyle: frameStyleSchema.default('brass-classic'),
  displayScale: displayScaleSchema.default('standard'),
  wallPlacement: wallPlacementSchema.default('auto'),
});

export const updateArtworkSchema = createArtworkSchema.partial();

export const reorderIdsSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1, 'Daftar urutan tidak boleh kosong.'),
  roomId: z.string().trim().min(1).optional(),
});

export const updateSettingsSchema = z.object({
  museumName: z.string().trim().min(2, 'Nama museum minimal 2 karakter.').max(60),
  foyerHeadline: z.string().trim().min(4, 'Judul pembuka minimal 4 karakter.').max(120),
  foyerSubtitle: z.string().trim().min(10, 'Subjudul pembuka minimal 10 karakter.').max(360),
  photographerName: z.string().trim().min(2, 'Nama fotografer minimal 2 karakter.').max(80),
  photographerBio: z.string().trim().min(10, 'Bio singkat minimal 10 karakter.').max(1200),
  contactEmail: z
    .union([z.string().trim().email('Format email tidak valid.'), z.literal('')])
    .default(''),
  contactWhatsapp: z
    .string()
    .trim()
    .max(30, 'Nomor WhatsApp terlalu panjang.')
    .refine(
      (v) => v === '' || /^[+0-9\s-]{8,25}$/.test(v),
      'Nomor WhatsApp hanya boleh berisi angka, spasi, tanda + atau -.',
    )
    .default(''),
  contactInstagram: z
    .string()
    .trim()
    .max(60, 'Handle Instagram terlalu panjang.')
    .refine(
      (v) => v === '' || /^@?[a-zA-Z0-9._]{1,40}$/.test(v),
      'Username Instagram tidak valid.',
    )
    .default(''),
});

export const changePinSchema = z.object({
  currentPin: z.string().min(4, 'PIN saat ini minimal 4 karakter.').max(32),
  newPin: z.string().min(4, 'PIN baru minimal 4 karakter.').max(32),
});

export const createInquirySchema = z.object({
  name: z.string().trim().min(2, 'Tuliskan nama lengkap atau perusahaan kamu.').max(80),
  email: z.string().trim().email('Masukkan alamat email yang valid, misalnya nama@domain.com.'),
  projectType: z.string().trim().min(2, 'Pilih atau tuliskan jenis kebutuhan pemotretan.').max(80),
  message: z.string().trim().min(10, 'Ceritakan sedikit rencana atau kebutuhan foto kamu (minimal 10 karakter).').max(2000),
});

export const signUploadSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/avif'], {
    message: 'Format file tidak didukung. Unggah foto dalam format JPEG, PNG, WebP, atau AVIF.',
  }),
  sizeBytes: z
    .number()
    .int()
    .positive('Berkas foto kosong atau tidak terbaca.')
    .max(MAX_UPLOAD_BYTES, 'Ukuran foto maksimal 10 MB.'),
});

export function slugifyRoomTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return slug.length > 0 ? slug : 'ruang-pameran';
}

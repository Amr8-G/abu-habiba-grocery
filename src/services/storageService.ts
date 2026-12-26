import { supabase } from '../lib/supabase';

/**
 * خدمة رفع أصول المتجر إلى Supabase Storage (بケット store-assets).
 * تُضغّط الصور على المتصفح (canvas) قبل الرفع مع الحفاظ على نسبة الأبعاد
 * دون اقتصاص (خاصة شعار المحل)، وتُعيد رابط الملف العام.
 */
const STORAGE_BUCKET = 'store-assets';

export type StorageFolder = 'products' | 'categories' | 'branding' | 'qr';

interface ResizeOptions {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  /** عند تفعيله، تُصغّر الصورة لتناسب الأبعاد القصوى دون اقتصاص (مثل شعار المحل). */
  contain?: boolean;
}

const FOLDER_DEFAULTS: Record<StorageFolder, ResizeOptions> = {
  products: { maxWidth: 1200, maxHeight: 1200, quality: 0.8 },
  categories: { maxWidth: 800, maxHeight: 800, quality: 0.8 },
  branding: { maxWidth: 600, maxHeight: 300, quality: 0.85, contain: true },
  qr: { maxWidth: 1024, maxHeight: 1024, quality: 0.9 },
};

function uniqueFileName(originalName: string, folder: StorageFolder): string {
  const extension = originalName.includes('.')
    ? originalName.slice(originalName.lastIndexOf('.'))
    : '';
  const id =
    typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  return `${folder}/${id}${extension}`;
}

async function resizeAndCompress(file: File, options: ResizeOptions): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const { maxWidth, maxHeight, quality, contain } = options;

  const widthRatio = maxWidth / bitmap.width;
  const heightRatio = maxHeight / bitmap.height;
  const ratio = contain ? Math.min(widthRatio, heightRatio) : Math.min(widthRatio, heightRatio);
  // تصغير فقط، بدون تكبير وبدون اقتصاص للحفاظ على نسبة الأبعاد الأصلية
  const scale = ratio < 1 ? ratio : 1;

  const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('فشل ضغط الصورة.'))),
      'image/jpeg',
      quality,
    );
  });
}

async function requireClient() {
  if (!supabase) {
    throw new Error('supabase client غير مهيّأ — تأكد من إعداد متغيرات Supabase في .env');
  }
  return supabase;
}

/**
 * raise any image to the store-assets bucket under the given folder
 * and return its public URL.
 */
export async function uploadStoreAsset(
  file: File,
  folder: StorageFolder,
  options?: Partial<ResizeOptions>,
): Promise<string> {
  const client = await requireClient();
  const preset = FOLDER_DEFAULTS[folder];
  const resized = await resizeAndCompress(file, { ...preset, ...options });
  const path = uniqueFileName(file.name, folder);

  const { error } = await client.storage.from(STORAGE_BUCKET).upload(path, resized, {
    cacheControl: '3600',
    upsert: false,
    contentType: resized.type ?? file.type,
  });
  if (error) {
    throw new Error(error.message ?? 'فشل رفع الصورة إلى Supabase Storage.');
  }

  const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/** رفع صورة منتج إلى المجلد products/ */
export async function uploadProductImage(file: File): Promise<string> {
  return uploadStoreAsset(file, 'products');
}

/** رفع صورة تصنيف إلى المجلد categories/ */
export async function uploadCategoryImage(file: File): Promise<string> {
  return uploadStoreAsset(file, 'categories');
}

/**
 * رفع شعار المحل إلى المجلد branding/.
 * تُصغّر الصورة دون اقتصاص للحفاظ على أبعاد الشعار الأصلية.
 */
export async function uploadStoreLogo(file: File): Promise<string> {
  return uploadStoreAsset(file, 'branding', { contain: true });
}

/** رفع صورة رمز استجابة سريعة إلى المجلد qr/ */
export async function uploadQrImage(file: File): Promise<string> {
  return uploadStoreAsset(file, 'qr');
}

/** إعادة بناء الرابط العام لأي ملف مخزن في البكيت (للعرض فقط دون رفع). */
export async function getStoreAssetPublicUrl(path: string): Promise<string> {
  const client = await requireClient();
  const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
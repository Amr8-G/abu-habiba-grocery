const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_INPUT_BYTES = 8 * 1024 * 1024; // 8 MB max raw upload
const MAX_OUTPUT_CHARS = 180_000; // ~135 KB base64 ceiling to protect localStorage
const MAX_QR_OUTPUT_CHARS = 260_000; // slightly higher ceiling so crisp PNG QR stays readable

/**
 * يضغط ويصغّر الصورة المختارة محلياً قبل حفظها في localStorage.
 * عند تفعيل Supabase Storage لاحقاً يمكن استبدال هذه الدالة مباشرة برفع الملف وإرجاع الرابط العام.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 420,
  quality = 0.72,
): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP فقط.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('حجم الصورة كبير جداً. اختر صورة أصغر من 8 ميجابايت.');
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('المتصفح لا يدعم ضغط الصور.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let compressed = canvas.toDataURL('image/webp', quality);
  if (!compressed.startsWith('data:image/webp')) {
    compressed = canvas.toDataURL('image/jpeg', quality);
  }

  if (compressed.length > MAX_OUTPUT_CHARS) {
    compressed = canvas.toDataURL('image/jpeg', 0.56);
  }

  if (compressed.length > MAX_OUTPUT_CHARS) {
    throw new Error('تعذّر ضغط الصورة لحجم مناسب. جرّب صورة أبسط أو استخدم رابط صورة.');
  }

  return compressed;
}

/**
 * ضغط خاص بصور أكواد QR يحافظ على حدة الحواف السوداء والبيضاء لتبقى سهلة المسح (Scannable).
 * يستخدم PNG أو WebP عالي الجودة بدلاً من ضغط JPEG القوي.
 */
export async function compressQrImageFile(file: File, maxDimension = 550): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('يرجى اختيار صورة QR بصيغة PNG أو JPG أو WEBP فقط.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('حجم الصورة كبير جداً. اختر صورة أصغر من 8 ميجابايت.');
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('المتصفح لا يدعم معالجة الصور.');
  }

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Prefer sharp PNG first so QR edges stay crystal clear
  let encoded = canvas.toDataURL('image/png');
  if (encoded.length > MAX_QR_OUTPUT_CHARS) {
    encoded = canvas.toDataURL('image/webp', 0.92);
  }
  if (encoded.length > MAX_QR_OUTPUT_CHARS) {
    encoded = canvas.toDataURL('image/webp', 0.8);
  }
  if (encoded.length > MAX_QR_OUTPUT_CHARS) {
    throw new Error('حجم صورة QR لا يزال كبيراً بعد الضغط. جرّب لقطة شاشة مقصوصة للكود فقط.');
  }

  return encoded;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('تعذّر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('ملف الصورة غير صالح.'));
    el.src = src;
  });
}

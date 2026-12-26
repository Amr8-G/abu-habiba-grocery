/**
 * يتحقق من صلاحية روابط الصور لمنع الروابط الضارة مثل javascript: أو data:image/svg+xml
 * ويسمح فقط بروابط http/https، المسارات النسبية الآمنة، وصور البيانات النقطية المضغوطة (jpeg/png/webp).
 */
export function sanitizeImageUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  // السماح فقط بالصور النقطية المضغوطة محلياً (مفيدة لوضع المعاينة قبل ربط Supabase Storage)
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * يتحقق من الروابط الخارجية (مثل رابط خرائط جوجل) ويسمح فقط بـ http أو https.
 */
export function sanitizeExternalUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * يوحّد رقم الواتساب لصيغة wa.me الدولية بدون علامات أو مسافات.
 * يحوّل الأرقام المصرية المحلية مثل 010xxxxxxxx أو 10xxxxxxxx تلقائياً إلى 2010xxxxxxxx.
 */
export function normalizeWhatsAppNumber(raw?: string | null): string {
  if (!raw) return '';
  let digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('01') && digits.length === 11) {
    digits = `2${digits}`;
  } else if (digits.startsWith('1') && digits.length === 10) {
    digits = `20${digits}`;
  }
  return digits;
}

/**
 * يبني رابط tel: آمن لرقم الهاتف الاختياري في صفحة "المزيد".
 */
export function buildTelHref(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^\d]/g, '');
  if (digits.length < 6) return undefined;
  return `tel:${hasPlus ? '+' : ''}${digits}`;
}

import type { Product } from '../types/store';

/**
 * يوحّد النص العربي لتسهيل البحث الذكي:
 * - إزالة التشكيل والتطويل
 * - توحيد (أ، إ، آ) → ا
 * - توحيد (ة) → ه
 * - توحيد (ى) → ي
 * - إزالة المسافات الزائدة
 */
export function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * يتحقق مما إذا كان المنتج يطابق نص البحث بعد توحيد الحروف العربية،
 * ويشمل الاسم والحجم والقسم والقسم الفرعي وكلمات البحث البديلة.
 */
export function matchesProductSearch(product: Product, rawQuery: string): boolean {
  const query = normalizeArabic(rawQuery);
  if (!query) return true;

  const haystack = normalizeArabic(
    [
      product.name,
      product.size ?? '',
      product.category,
      product.subCategory ?? '',
      product.searchKeywords ?? '',
    ].join(' '),
  );

  return haystack.includes(query);
}

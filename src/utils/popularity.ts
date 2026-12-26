import type { ProductCategory } from '../config';
import type { Product } from '../types/store';

interface GetPopularOptions {
  category?: ProductCategory;
  limit?: number;
}

/**
 * يرتّب المنتجات الأكثر طلباً تلقائياً:
 * 1) المنتجات المتاحة فقط (inStock === true)
 * 2) عدد الطلبات الفعلي (orderCount) تنازلياً
 * 3) التثبيت اليدوي من الأدمن (isPopular) كأولوية عند تساوي العداد أو قلة الطلبات
 * 4) الترتيب الطبيعي الثابت للقائمة
 */
export function getPopularProducts(
  products: Product[],
  { category, limit = 10 }: GetPopularOptions = {},
): Product[] {
  const indexed = products
    .map((product, originalIndex) => ({ product, originalIndex }))
    .filter(({ product }) => {
      if (!product.inStock) return false;
      if (category && product.category !== category) return false;
      return true;
    });

  indexed.sort((a, b) => {
    const countDiff = (b.product.orderCount ?? 0) - (a.product.orderCount ?? 0);
    if (countDiff !== 0) return countDiff;

    const pinDiff = (b.product.isPopular ? 1 : 0) - (a.product.isPopular ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;

    return a.originalIndex - b.originalIndex;
  });

  return indexed.slice(0, limit).map(({ product }) => product);
}

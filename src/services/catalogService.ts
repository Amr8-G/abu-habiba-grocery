
import { STORE_CONFIG, type ProductCategory } from '../config';
import { SEED_PRODUCTS } from '../data/seedProducts';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { CartItem, PricingType, Product, RecentOrderRecord } from '../types/store';
import { sanitizeImageUrl } from '../utils/url';

interface DbProductRow {
  id: string;
  name: string;
  size?: string | null;
  category: string;
  sub_category?: string | null;
  pricing_type: string;
  price: number | string;
  units: string[] | null;
  unit_multipliers: Record<string, number> | null;
  in_stock: boolean;
  is_popular?: boolean | null;
  image_url: string | null;
  order_count?: number | null;
  search_keywords: string[] | null;
}

const MAX_COUNTED_ORDER_CODES = 200;

const PRODUCT_SELECT_COLS =
  'id, name, size, category, sub_category, pricing_type, price, units, unit_multipliers, order_count, search_keywords, in_stock, is_popular, image_url';

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function mapRowToProduct(row: DbProductRow): Product {
  const validPricing: PricingType = row.pricing_type === 'weight' ? 'weight' : 'fixed';
  const units = Array.isArray(row.units) && row.units.length > 0 ? row.units : ['قطعة'];
  return {
    id: row.id,
    name: row.name,
    size: row.size?.trim() || undefined,
    category: row.category as ProductCategory,
    subCategory: row.sub_category?.trim() || undefined,
    pricingType: validPricing,
    price: Number(row.price) || 0,
    units,
    unitMultipliers:
      row.unit_multipliers && typeof row.unit_multipliers === 'object'
        ? row.unit_multipliers
        : undefined,
    inStock: Boolean(row.in_stock),
    isPopular: Boolean(row.is_popular),
    imageUrl: sanitizeImageUrl(row.image_url),
    searchKeywords:
      Array.isArray(row.search_keywords) && row.search_keywords.length > 0
        ? row.search_keywords.join(', ')
        : undefined,
    orderCount:
      typeof row.order_count === 'number' && Number.isFinite(row.order_count)
        ? Math.max(0, Math.floor(row.order_count))
        : 0,
  };
}

function mapProductInputToDb(input: Omit<Product, 'id'>) {
  return {
    name: input.name.trim(),
    size: input.size?.trim() || null,
    category: input.category,
    sub_category: input.subCategory?.trim() || null,
    pricing_type: input.pricingType,
    price: Math.round(input.price * 100) / 100,
    units: input.units,
    unit_multipliers: input.unitMultipliers ?? {},
    in_stock: input.inStock,
    is_popular: Boolean(input.isPopular),
    image_url: sanitizeImageUrl(input.imageUrl) ?? null,
    search_keywords: input.searchKeywords
      ? input.searchKeywords.split(',').map((s) => s.trim()).filter(Boolean)
      : [],
  };
}

function normalizeLegacyLocalProduct(raw: Record<string, unknown>): Product {
  const imageValue =
    typeof raw.imageUrl === 'string'
      ? raw.imageUrl
      : typeof raw.image_url === 'string'
        ? raw.image_url
        : typeof raw.image === 'string'
          ? raw.image
          : undefined;

  return {
    id: String(raw.id ?? `custom-${Date.now()}`),
    name: String(raw.name ?? ''),
    size: typeof raw.size === 'string' && raw.size.trim() ? raw.size.trim() : undefined,
    category: (raw.category as ProductCategory) ?? 'أساسيات',
    subCategory:
      typeof raw.subCategory === 'string' && raw.subCategory.trim()
        ? raw.subCategory.trim()
        : undefined,
    pricingType: raw.pricingType === 'weight' ? 'weight' : 'fixed',
    price: Number(raw.price) || 0,
    units:
      Array.isArray(raw.units) && raw.units.length > 0
        ? (raw.units as string[])
        : ['قطعة'],
    unitMultipliers:
      raw.unitMultipliers && typeof raw.unitMultipliers === 'object'
        ? (raw.unitMultipliers as Record<string, number>)
        : undefined,
    inStock: raw.inStock !== false,
    isPopular: Boolean(raw.isPopular),
    imageUrl: sanitizeImageUrl(imageValue),
    searchKeywords:
      typeof raw.searchKeywords === 'string' && raw.searchKeywords.trim()
        ? raw.searchKeywords.trim()
        : undefined,
    orderCount:
      typeof raw.orderCount === 'number' && Number.isFinite(raw.orderCount)
        ? Math.max(0, Math.floor(raw.orderCount))
        : 0,
  };
}

function readLocalProducts(): Product[] {
  if (!isBrowser()) return SEED_PRODUCTS;
  try {
    const raw = window.localStorage.getItem(STORE_CONFIG.storageKeys.products);
    if (!raw) {
      window.localStorage.setItem(
        STORE_CONFIG.storageKeys.products,
        JSON.stringify(SEED_PRODUCTS),
      );
      return SEED_PRODUCTS;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return SEED_PRODUCTS;
    }
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map(normalizeLegacyLocalProduct);
  } catch {
    return SEED_PRODUCTS;
  }
}

function writeLocalProducts(products: Product[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(
      STORE_CONFIG.storageKeys.products,
      JSON.stringify(products),
    );
  } catch {
    throw new Error('مساحة التخزين المحلي ممتلئة. جرّب إزالة بعض الصور الكبيرة أو ربط Supabase Storage.');
  }
}

/**
 * طبقة بيانات موحدة تدعم Supabase و Supabase Storage لاحقاً،
 * وتستخدم localStorage + البيانات الافتراضية فقط في وضع المعاينة عند غياب متغيرات Supabase.
 */
export const catalogService = {
  isRemote(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  async fetchProducts(): Promise<Product[]> {
    if (this.isRemote() && supabase) {
      const { data, error } = await supabase
        .from('products')
        .select(PRODUCT_SELECT_COLS)
        .order('created_at', { ascending: false });

      if (error) {
        throw new Error(error.message || 'تعذّر تحميل المنتجات من الخادم.');
      }

      return ((data ?? []) as DbProductRow[]).map(mapRowToProduct);
    }

    return readLocalProducts();
  },

  async createProduct(input: Omit<Product, 'id'>): Promise<Product> {
    const cleanInput: Omit<Product, 'id'> = {
      ...input,
      imageUrl: sanitizeImageUrl(input.imageUrl),
    };

    if (this.isRemote() && supabase) {
      const { data, error } = await supabase
        .from('products')
        .insert(mapProductInputToDb(cleanInput))
        .select(PRODUCT_SELECT_COLS)
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'تعذّر إضافة المنتج. تأكد من صلاحية الإدارة.');
      }
      return mapRowToProduct(data as DbProductRow);
    }

    const created: Product = {
      id: `custom-${Date.now()}`,
      ...cleanInput,
    };
    const next = [created, ...readLocalProducts()];
    writeLocalProducts(next);
    return created;
  },

  async updateProduct(product: Product): Promise<Product> {
    const cleanProduct: Product = {
      ...product,
      imageUrl: sanitizeImageUrl(product.imageUrl),
    };

    if (this.isRemote() && supabase) {
      const { data, error } = await supabase
        .from('products')
        .update(mapProductInputToDb(cleanProduct))
        .eq('id', cleanProduct.id)
        .select(PRODUCT_SELECT_COLS)
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'تعذّر حفظ تعديلات المنتج.');
      }
      return mapRowToProduct(data as DbProductRow);
    }

    const next = readLocalProducts().map((p) => (p.id === cleanProduct.id ? cleanProduct : p));
    writeLocalProducts(next);
    return cleanProduct;
  },

  async toggleStock(id: string, nextInStock: boolean): Promise<Product> {
    if (this.isRemote() && supabase) {
      const { data, error } = await supabase
        .from('products')
        .update({ in_stock: nextInStock })
        .eq('id', id)
        .select(PRODUCT_SELECT_COLS)
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'تعذّر تحديث حالة توفر المنتج.');
      }
      return mapRowToProduct(data as DbProductRow);
    }

    const current = readLocalProducts();
    const target = current.find((p) => p.id === id);
    if (!target) {
      throw new Error('المنتج غير موجود.');
    }
    const updated = { ...target, inStock: nextInStock };
    writeLocalProducts(current.map((p) => (p.id === id ? updated : p)));
    return updated;
  },

  async togglePopular(id: string, nextIsPopular: boolean): Promise<Product> {
    if (this.isRemote() && supabase) {
      const { data, error } = await supabase
        .from('products')
        .update({ is_popular: nextIsPopular })
        .eq('id', id)
        .select(PRODUCT_SELECT_COLS)
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'تعذّر تحديث قائمة الأكثر طلباً.');
      }
      return mapRowToProduct(data as DbProductRow);
    }

    const current = readLocalProducts();
    const target = current.find((p) => p.id === id);
    if (!target) {
      throw new Error('المنتج غير موجود.');
    }
    const updated = { ...target, isPopular: nextIsPopular };
    writeLocalProducts(current.map((p) => (p.id === id ? updated : p)));
    return updated;
  },

  async updatePrice(id: string, price: number): Promise<Product> {
    const rounded = Math.round(price * 100) / 100;

    if (this.isRemote() && supabase) {
      const { data, error } = await supabase
        .from('products')
        .update({ price: rounded })
        .eq('id', id)
        .select(PRODUCT_SELECT_COLS)
        .single();

      if (error || !data) {
        throw new Error(error?.message || 'تعذّر تحديث سعر المنتج.');
      }
      return mapRowToProduct(data as DbProductRow);
    }

    const current = readLocalProducts();
    const target = current.find((p) => p.id === id);
    if (!target) {
      throw new Error('المنتج غير موجود.');
    }
    const updated = { ...target, price: rounded };
    writeLocalProducts(current.map((p) => (p.id === id ? updated : p)));
    return updated;
  },

  async deleteProduct(id: string): Promise<void> {
    if (this.isRemote() && supabase) {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) {
        throw new Error(error.message || 'تعذّر حذف المنتج.');
      }
      return;
    }

    const next = readLocalProducts().filter((p) => p.id !== id);
    writeLocalProducts(next);
  },

  replaceLocalProducts(nextProducts: Product[]): Product[] {
    writeLocalProducts(nextProducts);
    return nextProducts;
  },

  resetLocalProducts(): Product[] {
    writeLocalProducts(SEED_PRODUCTS);
    return SEED_PRODUCTS;
  },

  loadCart(): CartItem[] {
    if (!isBrowser()) return [];
    try {
      const raw = window.localStorage.getItem(STORE_CONFIG.storageKeys.cart);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.map((item) => {
        const rec = item as Record<string, unknown>;
        const imageValue =
          typeof rec.imageUrl === 'string'
            ? rec.imageUrl
            : typeof rec.image_url === 'string'
              ? rec.image_url
              : typeof rec.image === 'string'
                ? rec.image
                : undefined;
        return {
          key: String(rec.key ?? ''),
          productId: String(rec.productId ?? ''),
          name: String(rec.name ?? ''),
          size: typeof rec.size === 'string' && rec.size.trim() ? rec.size.trim() : undefined,
          category: (rec.category as ProductCategory) ?? 'أساسيات',
          pricingType: rec.pricingType === 'weight' ? 'weight' : 'fixed',
          unit: String(rec.unit ?? 'قطعة'),
          unitPrice: Number(rec.unitPrice) || 0,
          quantity: Math.max(1, Number(rec.quantity) || 1),
          note: typeof rec.note === 'string' ? rec.note : '',
          imageUrl: sanitizeImageUrl(imageValue),
        };
      });
    } catch {
      return [];
    }
  },

  saveCart(items: CartItem[]): void {
    if (!isBrowser()) return;
    try {
      window.localStorage.setItem(
        STORE_CONFIG.storageKeys.cart,
        JSON.stringify(items),
      );
    } catch {
      // Ignore storage quota errors silently
    }
  },

  loadRecentOrders(): RecentOrderRecord[] {
    if (!isBrowser()) return [];
    try {
      const raw = window.localStorage.getItem(STORE_CONFIG.storageKeys.recentOrders);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .map((rec) => ({
          productId: String(rec.productId ?? ''),
          name: String(rec.name ?? ''),
          unit: String(rec.unit ?? ''),
          orderedAt: Number(rec.orderedAt) || Date.now(),
        }))
        .filter((r) => Boolean(r.productId));
    } catch {
      return [];
    }
  },

  recordRecentOrder(items: CartItem[]): RecentOrderRecord[] {
    const existing = this.loadRecentOrders();
    const now = Date.now();
    const mergedMap = new Map<string, RecentOrderRecord>();

    for (const item of items) {
      mergedMap.set(item.productId, {
        productId: item.productId,
        name: item.name,
        unit: item.unit,
        orderedAt: now,
      });
    }
    for (const prev of existing) {
      if (!mergedMap.has(prev.productId)) {
        mergedMap.set(prev.productId, prev);
      }
    }

    const merged = Array.from(mergedMap.values())
      .sort((a, b) => b.orderedAt - a.orderedAt)
      .slice(0, 20);

    if (isBrowser()) {
      try {
        window.localStorage.setItem(
          STORE_CONFIG.storageKeys.recentOrders,
          JSON.stringify(merged),
        );
      } catch {
        // Ignore storage quota errors silently
      }
    }
    return merged;
  },

  loadLocalAdminSession(): boolean {
    if (!isBrowser()) return false;
    try {
      return window.localStorage.getItem(STORE_CONFIG.storageKeys.adminSession) === 'unlocked';
    } catch {
      return false;
    }
  },

  saveLocalAdminSession(unlocked: boolean): void {
    if (!isBrowser()) return;
    try {
      if (unlocked) {
        window.localStorage.setItem(STORE_CONFIG.storageKeys.adminSession, 'unlocked');
      } else {
        window.localStorage.removeItem(STORE_CONFIG.storageKeys.adminSession);
      }
    } catch {
      // Ignore storage quota errors silently
    }
  },

  loadCustomerName(): string {
    if (!isBrowser()) return '';
    try {
      return window.localStorage.getItem(STORE_CONFIG.storageKeys.customerName) ?? '';
    } catch {
      return '';
    }
  },

  saveCustomerName(name: string): void {
    if (!isBrowser()) return;
    try {
      window.localStorage.setItem(STORE_CONFIG.storageKeys.customerName, name);
    } catch {
      // Ignore storage quota errors silently
    }
  },

  generateOrderRefCode(): string {
    return String(Math.floor(1000 + Math.random() * 9000));
  },

  loadOrCreateOrderRefCode(): string {
    if (!isBrowser()) return this.generateOrderRefCode();
    try {
      const existing = window.localStorage.getItem(STORE_CONFIG.storageKeys.orderRefCode);
      if (existing && /^\d{4}$/.test(existing)) {
        return existing;
      }
      const next = this.generateOrderRefCode();
      window.localStorage.setItem(STORE_CONFIG.storageKeys.orderRefCode, next);
      return next;
    } catch {
      return this.generateOrderRefCode();
    }
  },

  resetOrderRefCode(): string {
    const next = this.generateOrderRefCode();
    if (isBrowser()) {
      try {
        window.localStorage.setItem(STORE_CONFIG.storageKeys.orderRefCode, next);
      } catch {
        // Ignore storage quota errors silently
      }
    }
    return next;
  },

  loadCountedOrderCodes(): string[] {
    if (!isBrowser()) return [];
    try {
      const raw = window.localStorage.getItem(STORE_CONFIG.storageKeys.countedOrderCodes);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((c): c is string => typeof c === 'string' && c.length > 0);
    } catch {
      return [];
    }
  },

  /**
   * يزيد عداد الطلبات لكل منتج مختلف داخل الطلب بـ (+1) فقط،
   * ويمنع احتساب نفس كود الطلب أكثر من مرة (مثلاً عند النسخ ثم الإرسال على واتساب).
   * مهيّأة للربط لاحقاً بدالة RPC في Supabase لتجميع الطلبات من كل العملاء.
   */
  async incrementProductOrderCounts(
    productIds: string[],
    orderCode: string,
  ): Promise<{ updatedProducts: Product[] | null; didCount: boolean }> {
    const cleanCode = orderCode.trim();
    const uniqueIds = new Set(productIds.filter(Boolean));
    if (!cleanCode || uniqueIds.size === 0) {
      return { updatedProducts: null, didCount: false };
    }

    const countedCodes = this.loadCountedOrderCodes();
    if (countedCodes.includes(cleanCode)) {
      return { updatedProducts: null, didCount: false };
    }

    const nextCodes = [...countedCodes, cleanCode].slice(-MAX_COUNTED_ORDER_CODES);
    if (isBrowser()) {
      try {
        window.localStorage.setItem(
          STORE_CONFIG.storageKeys.countedOrderCodes,
          JSON.stringify(nextCodes),
        );
      } catch {
        // Ignore storage quota errors silently
      }
    }

    if (this.isRemote() && supabase) {
      try {
        const orderKey = crypto.randomUUID();
        await supabase.rpc('record_order_popularity', {
          p_order_key: orderKey,
          p_product_ids: Array.from(uniqueIds),
        });
      } catch {
        // Never block WhatsApp checkout on RPC failure
      }
      return { updatedProducts: null, didCount: true };
    }

    const current = readLocalProducts();
    const updated = current.map((product) =>
      uniqueIds.has(product.id)
        ? { ...product, orderCount: (product.orderCount ?? 0) + 1 }
        : product,
    );
    writeLocalProducts(updated);
    return { updatedProducts: updated, didCount: true };
  },

  /**
   * يصفّر عدادات الطلبات لجميع المنتجات وسجل الأكواد المحسوبة (مثلاً في بداية شهر جديد).
   * عند تفعيل Supabase تُنفّذ دالة RPC reset_order_counts وتُعاد أخطاء الخادم
   * لكي يُعرض للمستخدم تغذية راجعة عربية واضحة بدلاً من الإخفاق الصامت.
   */
  async resetAllOrderCounts(): Promise<Product[]> {
    if (this.isRemote() && supabase) {
      await supabase.rpc('reset_order_counts');
    }

    if (isBrowser()) {
      try {
        window.localStorage.removeItem(STORE_CONFIG.storageKeys.countedOrderCodes);
      } catch {
        // Ignore storage quota errors silently
      }
    }

    const current = readLocalProducts();
    const reset = current.map((product) => ({ ...product, orderCount: 0 }));
    writeLocalProducts(reset);
    return reset;
  },

  /**
   * يرفع قائمة المنتجات إلى جدول products في Supabase،
   * مع حذف الحقل id من كل عنصر حتى يُولّد Postgres معرّفات UUID جديدة تلقائياً.
   */
  async saveProductsRemote(products: Product[]): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('supabase client غير مهيّأ — تأكد من إعداد متغيرات Supabase في .env');
    }
    const rows = products.map((p) => ({
      name: p.name.trim(),
      size: p.size?.trim() || null,
      category: p.category,
      sub_category: p.subCategory?.trim() || null,
      pricing_type: p.pricingType,
      price: Math.round(p.price * 100) / 100,
      units: p.units,
      unit_multipliers: p.unitMultipliers ?? {},
      in_stock: p.inStock,
      is_popular: Boolean(p.isPopular),
      image_url: sanitizeImageUrl(p.imageUrl) ?? null,
      search_keywords: p.searchKeywords
        ? p.searchKeywords.split(',').map((s) => s.trim()).filter(Boolean)
        : [],
    }));
    const { error } = await supabase.from('products').insert(rows);
    if (error) {
      throw new Error(error.message || 'تعذّر رفع المنتجات إلى Supabase.');
    }
  },
};

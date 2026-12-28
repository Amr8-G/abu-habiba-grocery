import { STORE_CONFIG } from '../config';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { CategoryItem, Product, SubCategoryItem } from '../types/store';
import { normalizeArabic } from '../utils/arabicSearch';
import { sanitizeImageUrl } from '../utils/url';

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

interface DbCategoryRow {
  id: string;
  name: string;
  image_url: string | null;
  sub_categories: unknown;
  sort_order: number;
  is_active: boolean;
}

function mapDbCategoryToItem(row: DbCategoryRow): CategoryItem {
  let subCategories: SubCategoryItem[] = [];
  if (Array.isArray(row.sub_categories)) {
    subCategories = row.sub_categories
      .filter((sc): sc is Record<string, unknown> => Boolean(sc) && typeof sc === 'object')
      .map((sc) => ({
        id:
          typeof sc.id === 'string' && sc.id.trim()
            ? sc.id.trim()
            : `sub-${Math.random().toString(36).slice(2, 9)}`,
        name: typeof sc.name === 'string' ? sc.name.trim() : '',
        imageUrl: typeof sc.imageUrl === 'string' ? sc.imageUrl : undefined,
      }));
  }
  return {
    id: row.id,
    name: row.name,
    imageUrl: typeof row.image_url === 'string' ? row.image_url : undefined,
    subCategories,
  };
}

function makeCategorySlug(name: string): string {
  const trimmed = name.trim();
  const hasNonAscii = Array.from(trimmed).some((ch) => (ch.codePointAt(0) ?? 0) > 127);

  if (!hasNonAscii) {
    const ascii = trimmed
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase();
    if (ascii) return ascii;
  }

  const normalized = normalizeArabic(trimmed) || trimmed;
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `cat-${(hash >>> 0).toString(36)}`;
}

function mapCategoryItemToDb(item: CategoryItem, sortOrder: number) {
  return {
    name: item.name.trim(),
    image_url: sanitizeImageUrl(item.imageUrl) ?? null,
    sub_categories: item.subCategories.map((sub) => ({
      id: sub.id,
      name: sub.name.trim(),
      imageUrl: typeof sub.imageUrl === 'string' ? sub.imageUrl : undefined,
    })),
    sort_order: sortOrder,
  };
}

function makeSlugId(prefix: string, seed: string | number): string {
  return `${prefix}-${seed}`;
}

export function getDefaultCategories(): CategoryItem[] {
  const names = STORE_CONFIG.categories.filter((c) => c !== 'الكل');
  return names.map((name, idx) => {
    const meta = STORE_CONFIG.categoryMeta[name as keyof typeof STORE_CONFIG.categoryMeta];
    const subCategories: SubCategoryItem[] = (meta?.subCategories ?? []).map((subName, sIdx) => ({
      id: makeSlugId('sub', `${idx}-${sIdx}`),
      name: subName,
    }));
    return {
      id: makeSlugId('cat', idx),
      name,
      imageUrl: sanitizeImageUrl(meta?.image),
      subCategories,
    };
  });
}

function normalizeStoredSubCategory(raw: unknown, fallbackId: string): SubCategoryItem | null {
  if (typeof raw === 'string') {
    const clean = raw.trim();
    if (!clean) return null;
    return { id: fallbackId, name: clean };
  }
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const name = typeof rec.name === 'string' ? rec.name.trim() : '';
  if (!name) return null;
  return {
    id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : fallbackId,
    name,
    imageUrl: sanitizeImageUrl(typeof rec.imageUrl === 'string' ? rec.imageUrl : undefined),
  };
}

function normalizeStoredCategory(raw: unknown, idx: number): CategoryItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const name = typeof rec.name === 'string' ? rec.name.trim() : '';
  if (!name || normalizeArabic(name) === normalizeArabic('الكل')) return null;

  const rawSubs = Array.isArray(rec.subCategories) ? rec.subCategories : [];
  const seenSubs = new Set<string>();
  const subCategories: SubCategoryItem[] = [];
  rawSubs.forEach((subRaw, sIdx) => {
    const normalized = normalizeStoredSubCategory(subRaw, `sub-${idx}-${sIdx}-${Date.now()}`);
    if (!normalized) return;
    const key = normalizeArabic(normalized.name);
    if (seenSubs.has(key)) return;
    seenSubs.add(key);
    subCategories.push(normalized);
  });

  return {
    id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `cat-${idx}-${Date.now()}`,
    name,
    imageUrl: sanitizeImageUrl(
      typeof rec.imageUrl === 'string'
        ? rec.imageUrl
        : typeof rec.image === 'string'
          ? rec.image
          : undefined,
    ),
    subCategories,
  };
}

/**
 * يدمج أي أقسام أو أقسام فرعية موجودة داخل المنتجات الحالية وليست محفوظة بعد،
 * حتى لا يُترك أي منتج بدون قسم بعد التحديث أو الاستيراد.
 */
export function mergeOrphanProductCategories(
  categories: CategoryItem[],
  products: Product[],
): { merged: CategoryItem[]; changed: boolean } {
  let changed = false;
  const cloned = categories.map((cat) => ({
    ...cat,
    subCategories: cat.subCategories.map((sub) => ({ ...sub })),
  }));

  const findCatIndex = (name: string) =>
    cloned.findIndex((c) => normalizeArabic(c.name) === normalizeArabic(name));

  for (const product of products) {
    const cleanCat = product.category.trim();
    if (!cleanCat || normalizeArabic(cleanCat) === normalizeArabic('الكل')) {
      continue;
    }

    let catIndex = findCatIndex(cleanCat);
    if (catIndex === -1) {
      cloned.push({
        id: `cat-migrated-${Date.now()}-${cloned.length}`,
        name: cleanCat,
        subCategories: [],
      });
      catIndex = cloned.length - 1;
      changed = true;
    }

    const cleanSub = product.subCategory?.trim();
    if (cleanSub && normalizeArabic(cleanSub) !== normalizeArabic('الكل')) {
      const hasSub = cloned[catIndex].subCategories.some(
        (s) => normalizeArabic(s.name) === normalizeArabic(cleanSub),
      );
      if (!hasSub) {
        cloned[catIndex].subCategories.push({
          id: `sub-migrated-${Date.now()}-${cloned[catIndex].subCategories.length}`,
          name: cleanSub,
        });
        changed = true;
      }
    }
  }

  return { merged: cloned, changed };
}

export const categoryService = {
  loadCategories(existingProducts?: Product[]): CategoryItem[] {
    const defaults = getDefaultCategories();
    if (!isBrowser()) {
      return existingProducts
        ? mergeOrphanProductCategories(defaults, existingProducts).merged
        : defaults;
    }

    let loaded: CategoryItem[] = defaults;
    let shouldPersist = false;

    try {
      const raw = window.localStorage.getItem(STORE_CONFIG.storageKeys.categories);
      if (!raw) {
        loaded = defaults;
        shouldPersist = true;
      } else {
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) {
          loaded = defaults;
          shouldPersist = true;
        } else {
          const seen = new Set<string>();
          const normalized: CategoryItem[] = [];
          parsed.forEach((item, idx) => {
            const cat = normalizeStoredCategory(item, idx);
            if (!cat) return;
            const key = normalizeArabic(cat.name);
            if (seen.has(key)) return;
            seen.add(key);
            normalized.push(cat);
          });
          loaded = normalized;
        }
      }
    } catch {
      loaded = defaults;
      shouldPersist = true;
    }

    if (existingProducts && existingProducts.length > 0) {
      const { merged, changed } = mergeOrphanProductCategories(loaded, existingProducts);
      if (changed) {
        loaded = merged;
        shouldPersist = true;
      }
    }

    if (shouldPersist) {
      try {
        this.saveCategories(loaded);
      } catch {
        // Ignore silent seed write quota errors on load
      }
    }

    return loaded;
  },

  saveCategories(categories: CategoryItem[]): CategoryItem[] {
    const sanitized: CategoryItem[] = categories.map((cat) => ({
      id: cat.id,
      name: cat.name.trim(),
      imageUrl: sanitizeImageUrl(cat.imageUrl),
      subCategories: cat.subCategories.map((sub) => ({
        id: sub.id,
        name: sub.name.trim(),
        imageUrl: sanitizeImageUrl(sub.imageUrl),
      })),
    }));

    if (isBrowser()) {
      try {
        window.localStorage.setItem(
          STORE_CONFIG.storageKeys.categories,
          JSON.stringify(sanitized),
        );
      } catch {
        throw new Error(
          'مساحة التخزين المحلي ممتلئة. جرّب حذف بعض صور الأقسام الكبيرة أو استخدام رابط صورة خارجي بدلاً من الرفع المحلي.',
        );
      }
    }

    return sanitized;
  },

  resetCategories(): CategoryItem[] {
    const defaults = getDefaultCategories();
    return this.saveCategories(defaults);
  },

  // ----- Async Supabase operations -----
  async fetchCategoriesRemote(): Promise<CategoryItem[]> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('supabase client غير مهيّأ — تأكد من إعداد متغيرات Supabase في .env');
    }
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) {
      throw new Error(error.message || 'تعذّر تحميل التصنيفات من الخادم.');
    }
    return ((data ?? []) as DbCategoryRow[]).map(mapDbCategoryToItem);
  },

  async saveCategoriesRemote(categories: CategoryItem[]): Promise<CategoryItem[]> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('supabase client غير مهيّأ — تأكد من إعداد متغيرات Supabase في .env');
    }
    const saved: CategoryItem[] = [];
    for (const [idx, cat] of categories.entries()) {
      const dbData = mapCategoryItemToDb(cat, idx);
      const cleanId = cat.id?.trim();

      if (cleanId) {
        const { data: updated, error: updateError } = await supabase
          .from('categories')
          .update(dbData)
          .eq('id', cleanId)
          .select('*')
          .maybeSingle();

        // Ignore 22P02 when a newly created client-side ID is not a UUID yet
        if (updateError && updateError.code !== '22P02') {
          throw new Error(updateError.message || 'تعذّر تحديث التصنيف.');
        }

        if (updated) {
          saved.push(mapDbCategoryToItem(updated as DbCategoryRow));
          continue;
        }
      }

      const { data: inserted, error: insertError } = await supabase
        .from('categories')
        .insert({
          ...dbData,
          slug: makeCategorySlug(cat.name),
        })
        .select('*')
        .single();

      if (insertError) {
        throw new Error(insertError.message || 'تعذّر حفظ التصنيف.');
      }

      saved.push(mapDbCategoryToItem(inserted as DbCategoryRow));
    }
    return saved;
  },

  async deleteCategoryRemote(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('supabase client غير مهيّأ — تأكد من إعداد متغيرات Supabase في .env');
    }
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) {
      throw new Error(error.message || 'تعذّر حذف التصنيف.');
    }
  },

  async reorderCategoriesRemote(orderedIds: string[]): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('supabase client غير مهيّأ — تأكد من إعداد متغيرات Supabase في .env');
    }
    for (const [idx, id] of orderedIds.entries()) {
      const { error } = await supabase
        .from('categories')
        .update({ sort_order: idx })
        .eq('id', id);
      if (error) {
        throw new Error(error.message || 'تعذّر إعادة ترتيب التصنيفات.');
      }
    }
  },

  async updateProductsCategoryRemote(oldName: string, newName: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('supabase client غير مهيّأ — تأكد من إعداد متغيرات Supabase في .env');
    }
    const { error } = await supabase
      .from('products')
      .update({ category: newName })
      .eq('category', oldName);
    if (error) {
      throw new Error(error.message || 'تعذّر تحديث تصنيفات المنتجات.');
    }
  },
};

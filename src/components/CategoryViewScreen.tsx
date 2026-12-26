import { useMemo, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import type { ProductCategory } from '../config';
import type { CartItem, CategoryItem, Product } from '../types/store';
import { matchesProductSearch, normalizeArabic } from '../utils/arabicSearch';
import { getPopularProducts } from '../utils/popularity';
import { ProductCard } from './ProductCard';
import { ProductImage } from './ProductImage';

interface CategoryViewScreenProps {
  category: ProductCategory;
  categories: CategoryItem[];
  products: Product[];
  recentProductIds: Set<string>;
  cartItems: CartItem[];
  onAdd: (product: Product, unit: string) => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onBack: () => void;
}

export function CategoryViewScreen({
  category,
  categories,
  products,
  recentProductIds,
  cartItems,
  onAdd,
  onUpdateQty,
  onBack,
}: CategoryViewScreenProps) {
  const [selectedSub, setSelectedSub] = useState<string>('الكل');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const categoryItem = useMemo(
    () => categories.find((c) => normalizeArabic(c.name) === normalizeArabic(category)),
    [categories, category],
  );

  const categoryProducts = useMemo(
    () =>
      products.filter(
        (p) => normalizeArabic(p.category) === normalizeArabic(category),
      ),
    [products, category],
  );

  const subCategoryEntries = useMemo(() => {
    const entries: Array<{ name: string; imageUrl?: string }> = [];
    const seen = new Set<string>();

    for (const sub of categoryItem?.subCategories ?? []) {
      const clean = sub.name.trim();
      if (!clean) continue;
      const key = normalizeArabic(clean);
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({ name: clean, imageUrl: sub.imageUrl });
    }

    for (const p of categoryProducts) {
      const clean = p.subCategory?.trim();
      if (!clean) continue;
      const key = normalizeArabic(clean);
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({ name: clean });
    }

    return [{ name: 'الكل', imageUrl: undefined }, ...entries];
  }, [categoryItem, categoryProducts]);

  const effectiveSelectedSub = useMemo(() => {
    if (selectedSub === 'الكل') return 'الكل';
    const exists = subCategoryEntries.some(
      (entry) => normalizeArabic(entry.name) === normalizeArabic(selectedSub),
    );
    return exists ? selectedSub : 'الكل';
  }, [selectedSub, subCategoryEntries]);

  const popularInCategory = useMemo(
    () => getPopularProducts(products, { category, limit: 6 }),
    [products, category],
  );

  const filteredProducts = useMemo(() => {
    return categoryProducts.filter((p) => {
      const matchesSub =
        effectiveSelectedSub === 'الكل' ||
        normalizeArabic(p.subCategory ?? '') === normalizeArabic(effectiveSelectedSub);
      return matchesSub && matchesProductSearch(p, searchQuery);
    });
  }, [categoryProducts, effectiveSelectedSub, searchQuery]);

  const categoryThumb = categoryItem?.imageUrl;

  return (
    <main className="mx-auto max-w-6xl space-y-4 px-4 pb-24 pt-4 sm:px-6 sm:pt-6 md:pb-8">
      {/* Category Header with Back Button + Search Toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border-subtle)] bg-white text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
            aria-label="العودة للأقسام"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">
              {category}
            </h1>
            <p className="text-[11px] font-medium text-[var(--color-ink-muted)] tabular-nums">
              {filteredProducts.length} صنف
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowSearch((prev) => !prev);
            if (showSearch) setSearchQuery('');
          }}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
            showSearch
              ? 'border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand)]'
              : 'border-[var(--color-border-subtle)] bg-white text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
          }`}
          aria-label="بحث داخل القسم"
        >
          {showSearch ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
        </button>
      </div>

      {/* Expandable Search Input */}
      {showSearch && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`ابحث داخل ${category}...`}
            aria-label={`ابحث داخل ${category}`}
            className="min-h-[46px] w-full rounded-2xl border border-[var(--color-brand)] bg-white pe-10 ps-10 text-sm text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/15"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--color-ink-muted)]"
              aria-label="مسح البحث"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Horizontal Scrolling Sub-Category Chips with Thumbnail */}
      {subCategoryEntries.length > 1 && (
        <div
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
          role="tablist"
          aria-label="الأقسام الفرعية"
        >
          {subCategoryEntries.map((entry) => {
            const sub = entry.name;
            const isActive = normalizeArabic(effectiveSelectedSub) === normalizeArabic(sub);
            const sampleProduct =
              sub === 'الكل'
                ? undefined
                : categoryProducts.find(
                    (p) =>
                      normalizeArabic(p.subCategory ?? '') === normalizeArabic(sub) &&
                      p.imageUrl,
                  );
            const chipThumb = entry.imageUrl ?? sampleProduct?.imageUrl ?? categoryThumb;

            return (
              <button
                key={sub}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedSub(sub)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl px-2.5 py-1 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                  isActive
                    ? 'bg-[var(--color-brand)] text-white shadow-sm'
                    : 'border border-[var(--color-border-subtle)] bg-white text-[var(--color-ink)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                <span className="h-7 w-7 shrink-0 overflow-hidden rounded-lg bg-[var(--color-surface-muted)]">
                  <ProductImage
                    src={chipThumb}
                    alt={sub}
                    category={category}
                    className="h-full w-full object-cover"
                  />
                </span>
                <span className="pe-1">{sub}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Popular Row Inside Category */}
      {effectiveSelectedSub === 'الكل' && !searchQuery.trim() && popularInCategory.length > 0 && (
        <section className="space-y-2.5" aria-label={`الأكثر طلباً في ${category}`}>
          <h2 className="font-display text-base font-extrabold text-[var(--color-ink)] sm:text-lg">
            الأكثر طلباً
          </h2>
          <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:gap-3.5 sm:px-0">
            {popularInCategory.map((product, index) => (
              <ProductCard
                key={`cat-pop-${product.id}`}
                product={product}
                cartItems={cartItems}
                onAdd={onAdd}
                onUpdateQty={onUpdateQty}
                orderedBefore={recentProductIds.has(product.id)}
                popularBadge={index < 3 && (product.orderCount ?? 0) > 0}
                compact
              />
            ))}
          </div>
        </section>
      )}

      {/* Filtered Category Grid */}
      <section className="space-y-2.5" aria-label={`منتجات ${category}`}>
        <h2 className="font-display text-base font-extrabold text-[var(--color-ink)] sm:text-lg">
          {effectiveSelectedSub === 'الكل' ? 'كل أصناف القسم' : effectiveSelectedSub}
        </h2>

        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-white px-6 py-12 text-center text-sm text-[var(--color-ink-muted)]">
            لا توجد أصناف مطابقة داخل هذا القسم حالياً.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                cartItems={cartItems}
                onAdd={onAdd}
                onUpdateQty={onUpdateQty}
                orderedBefore={recentProductIds.has(product.id)}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

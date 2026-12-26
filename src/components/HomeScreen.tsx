import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  Clock,
  Megaphone,
  RefreshCw,
  Search,
  Store,
  X,
} from 'lucide-react';
import type {
  CartItem,
  CategoryItem,
  Product,
  RecentOrderRecord,
  StoreInfo,
} from '../types/store';
import { matchesProductSearch, normalizeArabic } from '../utils/arabicSearch';
import { getPopularProducts } from '../utils/popularity';
import { ProductCard } from './ProductCard';

interface HomeScreenProps {
  storeInfo: StoreInfo;
  categories: CategoryItem[];
  products: Product[];
  recentOrders: RecentOrderRecord[];
  isLoading: boolean;
  loadError: string | null;
  onRetry: () => void;
  cartItems: CartItem[];
  onAdd: (product: Product, unit: string) => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onOpenCategories: () => void;
}

export function HomeScreen({
  storeInfo,
  categories,
  products,
  recentOrders,
  isLoading,
  loadError,
  onRetry,
  cartItems,
  onAdd,
  onUpdateQty,
  onOpenCategories,
}: HomeScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');

  const effectiveCategory = useMemo(() => {
    if (selectedCategory === 'الكل') return 'الكل';
    const exists = categories.some(
      (c) => normalizeArabic(c.name) === normalizeArabic(selectedCategory),
    );
    return exists ? selectedCategory : 'الكل';
  }, [categories, selectedCategory]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const recentProducts = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    const list: Product[] = [];
    for (const record of recentOrders) {
      const found = productMap.get(record.productId);
      if (found) {
        list.push(found);
      }
    }
    return list;
  }, [products, recentOrders]);

  const recentProductIds = useMemo(
    () => new Set(recentOrders.map((r) => r.productId)),
    [recentOrders],
  );

  const scopedProducts = useMemo(() => {
    if (effectiveCategory === 'الكل') return products;
    return products.filter(
      (p) => normalizeArabic(p.category) === normalizeArabic(effectiveCategory),
    );
  }, [products, effectiveCategory]);

  const popularProducts = useMemo(() => {
    const eligible = products.filter(
      (p) => Boolean(p.isPopular) || (p.orderCount ?? 0) > 0,
    );
    if (eligible.length === 0) return [];
    return getPopularProducts(eligible, { limit: 10 });
  }, [products]);

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    return scopedProducts.filter((p) => matchesProductSearch(p, searchQuery));
  }, [scopedProducts, normalizedQuery, searchQuery]);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 pb-24 pt-4 sm:px-6 sm:pt-6 md:pb-8">
      {/* Closed Status Banner (shown only when store is temporarily closed) */}
      {!storeInfo.isOpen && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-sm font-semibold leading-relaxed text-amber-950"
        >
          <Clock className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            {storeInfo.closedMessage.trim() ||
              'المحل مغلق مؤقتاً الآن — يمكنك إرسال طلبك وسيتم تجهيزه فور إعادة الفتح'}
          </p>
        </div>
      )}

      {/* Optional Operational Top Notice Bar */}
      {storeInfo.announcementText.trim() && (
        <div
          role="note"
          className="flex items-center gap-2 rounded-xl border border-[var(--color-brand)]/20 bg-[var(--color-brand-soft)] px-3.5 py-2 text-xs font-bold leading-relaxed text-[var(--color-brand-ink)]"
        >
          <Megaphone className="h-4 w-4 shrink-0 text-[var(--color-brand)]" aria-hidden="true" />
          <p>{storeInfo.announcementText.trim()}</p>
        </div>
      )}

      {/* Pickup-only quiet context & Search bar */}
      <section className="space-y-3" aria-label="البحث عن المنتجات">
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--color-brand)]">
            <Store className="h-3.5 w-3.5" />
            استلام من المحل فقط
          </span>
          {storeInfo.openingHours && (
            <span className="truncate">{storeInfo.openingHours}</span>
          )}
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بتدور على منتج معين؟"
            aria-label="بتدور على منتج معين؟"
            className="min-h-[48px] w-full rounded-2xl border border-[var(--color-border-subtle)] bg-white pe-10 ps-10 text-sm text-[var(--color-ink)] shadow-[0_1px_2px_rgba(0,0,0,0.02)] placeholder:text-[var(--color-ink-muted)] focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/15"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
              aria-label="مسح البحث"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Dynamic Category Filter Chips (with fixed الكل filter) */}
        <div
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
          role="tablist"
          aria-label="تصفية حسب القسم"
        >
          {['الكل', ...categories.map((c) => c.name)].map((catName) => {
            const isActive = normalizeArabic(effectiveCategory) === normalizeArabic(catName);
            return (
              <button
                key={catName}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedCategory(catName)}
                className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                  isActive
                    ? 'bg-[var(--color-brand)] text-white shadow-sm'
                    : 'border border-[var(--color-border-subtle)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand)] hover:text-[var(--color-brand)]'
                }`}
              >
                {catName}
              </button>
            );
          })}
        </div>
      </section>

      {/* Loading State */}
      {isLoading ? (
        <section
          className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4"
          aria-label="جاري تحميل المنتجات"
          aria-busy="true"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-white"
            >
              <div className="aspect-[4/3] w-full animate-pulse bg-[var(--color-surface-muted)]" />
              <div className="space-y-2 p-3">
                <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--color-surface-muted)]" />
                <div className="h-3 w-3/4 animate-pulse rounded bg-[var(--color-surface-muted)]" />
                <div className="h-3.5 w-5/6 animate-pulse rounded bg-[var(--color-surface-muted)]" />
              </div>
            </div>
          ))}
        </section>
      ) : loadError ? (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/70 px-6 py-12 text-center"
        >
          <AlertCircle className="h-10 w-10 text-red-600" />
          <h2 className="mt-3 font-display text-lg font-bold text-red-950">
            تعذّر تحميل المنتجات
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-red-800">{loadError}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--color-brand)] px-5 text-sm font-semibold text-white hover:bg-[var(--color-brand-hover)]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>إعادة المحاولة</span>
          </button>
        </section>
      ) : normalizedQuery ? (
        /* Live Search Results */
        <section className="space-y-3" aria-label="نتائج البحث">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
              نتائج البحث
            </h2>
            <span className="text-xs font-medium text-[var(--color-ink-muted)] tabular-nums">
              {searchResults.length} صنف
            </span>
          </div>

          {searchResults.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-[var(--color-border-subtle)] bg-white px-6 py-12 text-center">
              <Search className="h-8 w-8 text-[var(--color-ink-muted)] opacity-60" />
              <p className="mt-3 text-sm font-semibold text-[var(--color-ink)]">
                مفيش نتائج مطابقة لـ «{searchQuery}»
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-4 min-h-[40px] rounded-xl bg-[var(--color-brand)] px-5 text-xs font-bold text-white"
              >
                مسح البحث
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
              {searchResults.map((product) => (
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
      ) : effectiveCategory !== 'الكل' ? (
        /* Filtered Category View directly on Home */
        <section className="space-y-3" aria-label={`منتجات ${effectiveCategory}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)] sm:text-xl">
              {effectiveCategory}
            </h2>
            <span className="text-xs font-medium text-[var(--color-ink-muted)] tabular-nums">
              {scopedProducts.length} صنف
            </span>
          </div>

          {scopedProducts.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-[var(--color-border-subtle)] bg-white px-6 py-12 text-center">
              <p className="text-sm font-semibold text-[var(--color-ink)]">
                لا توجد أصناف داخل قسم «{effectiveCategory}» حالياً.
              </p>
              <button
                type="button"
                onClick={() => setSelectedCategory('الكل')}
                className="mt-4 min-h-[40px] rounded-xl bg-[var(--color-brand)] px-5 text-xs font-bold text-white"
              >
                عرض كل الأقسام
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
              {scopedProducts.map((product) => (
                <ProductCard
                  key={`cat-home-${product.id}`}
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
      ) : (
        <>
          {/* Order Again Horizontal Carousel */}
          {recentProducts.length > 0 && (
            <section className="space-y-3" aria-label="اطلبهم تاني">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)] sm:text-xl">
                  اطلبهم تاني
                </h2>
                <span className="text-xs font-medium text-[var(--color-ink-muted)]">
                  من طلباتك السابقة
                </span>
              </div>

              <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:gap-3.5 sm:px-0">
                {recentProducts.map((product) => (
                  <ProductCard
                    key={`recent-${product.id}`}
                    product={product}
                    cartItems={cartItems}
                    onAdd={onAdd}
                    onUpdateQty={onUpdateQty}
                    orderedBefore
                    compact
                  />
                ))}
              </div>
            </section>
          )}

          {/* Most Popular Products */}
          {popularProducts.length > 0 && (
            <section className="space-y-3" aria-label="المنتجات الأكثر طلباً">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)] sm:text-xl">
                  المنتجات الأكثر طلباً
                </h2>
                <button
                  type="button"
                  onClick={onOpenCategories}
                  className="inline-flex min-h-[36px] items-center gap-0.5 text-xs font-bold text-[var(--color-brand)] hover:text-[var(--color-brand-hover)]"
                >
                  <span>كل الأقسام</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
                {popularProducts.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    cartItems={cartItems}
                    onAdd={onAdd}
                    onUpdateQty={onUpdateQty}
                    orderedBefore={recentProductIds.has(product.id)}
                    popularBadge={index < 3 && (product.orderCount ?? 0) > 0}
                  />
                ))}
              </div>
            </section>
          )}

          {/* All Products Fallback / Rest of Store */}
          {products.length > 0 && (
            <section className="space-y-3" aria-label="كل المنتجات">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)] sm:text-xl">
                  كل المنتجات
                </h2>
                <span className="text-xs font-medium text-[var(--color-ink-muted)] tabular-nums">
                  {products.length} صنف
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
                {products.map((product) => (
                  <ProductCard
                    key={`all-${product.id}`}
                    product={product}
                    cartItems={cartItems}
                    onAdd={onAdd}
                    onUpdateQty={onUpdateQty}
                    orderedBefore={recentProductIds.has(product.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {products.length === 0 && (
            <section className="flex flex-col items-center rounded-2xl border border-[var(--color-border-subtle)] bg-white px-6 py-14 text-center">
              <h2 className="font-display text-lg font-bold text-[var(--color-ink)]">
                لا توجد منتجات مضافة بعد
              </h2>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                يمكن إضافة الأصناف من لوحة الإدارة.
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
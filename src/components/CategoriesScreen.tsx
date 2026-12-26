import { useMemo } from 'react';
import type { ProductCategory } from '../config';
import type { CategoryItem, Product } from '../types/store';
import { normalizeArabic } from '../utils/arabicSearch';
import { ProductImage } from './ProductImage';

interface CategoriesScreenProps {
  categories: CategoryItem[];
  products: Product[];
  onSelectCategory: (category: ProductCategory) => void;
}

export function CategoriesScreen({
  categories,
  products,
  onSelectCategory,
}: CategoriesScreenProps) {
  const countsByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      const key = normalizeArabic(p.category);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:pb-8">
      <div className="mb-5">
        <h1 className="font-display text-2xl font-extrabold text-[var(--color-ink)] sm:text-3xl">
          الأقسام
        </h1>
        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
          اختر القسم لعرض الأصناف والأقسام الفرعية المتاحة.
        </p>
      </div>

      {categories.length === 0 ? (
        <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-white px-6 py-12 text-center text-sm text-[var(--color-ink-muted)]">
          لا توجد أقسام مضافة حالياً.
        </div>
      ) : (
        /* 3-Column Category Card Grid on Mobile */
        <section
          className="grid grid-cols-3 gap-2.5 sm:gap-4 md:grid-cols-5"
          aria-label="أقسام المتجر"
        >
          {categories.map((cat) => {
            const count = countsByCategory[normalizeArabic(cat.name)] ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.name)}
                className="group flex flex-col items-center overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-white p-2 text-center transition-[border-color,box-shadow,transform] duration-200 hover:border-[var(--color-brand)] hover:shadow-sm active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] sm:p-3"
              >
                <div className="aspect-square w-full overflow-hidden rounded-xl bg-[#f4f6f4]">
                  <ProductImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    category={cat.name}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <h2 className="mt-2 line-clamp-2 text-[12px] font-bold leading-tight text-[var(--color-ink)] sm:text-sm">
                  {cat.name}
                </h2>
                <span className="mt-0.5 text-[10px] font-medium text-[var(--color-ink-muted)] tabular-nums sm:text-[11px]">
                  {count} صنف
                </span>
              </button>
            );
          })}
        </section>
      )}
    </main>
  );
}

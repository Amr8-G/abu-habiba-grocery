import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { STORE_CONFIG } from '../config';
import type { CartItem, Product } from '../types/store';
import { getUnitPrice } from '../utils/pricing';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  cartItems: CartItem[];
  onAdd: (product: Product, unit: string) => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  /** يظهر علامة "طلبتها قبل كده" الهادئة داخل قسم اطلبهم تاني */
  orderedBefore?: boolean;
  /** يظهر علامة "الأكثر طلباً" للمنتجات المتصدرة في المبيعات الفعلية */
  popularBadge?: boolean;
  /** عرض مدمج ثابت العرض للسلايدر الأفقي */
  compact?: boolean;
}

function formatMoney(value: number): string {
  const num = Number.isInteger(value) ? value.toString() : value.toFixed(2);
  return `${num} ${STORE_CONFIG.currency}`;
}

export function ProductCard({
  product,
  cartItems,
  onAdd,
  onUpdateQty,
  orderedBefore = false,
  popularBadge = false,
  compact = false,
}: ProductCardProps) {
  const defaultUnit = product.units[0] ?? 'قطعة';
  const [selectedUnit, setSelectedUnit] = useState<string>(defaultUnit);
  const activeUnit = product.units.includes(selectedUnit) ? selectedUnit : defaultUnit;

  const displayPrice = getUnitPrice(product, activeUnit);
  const cartKey = `${product.id}__${activeUnit}`;
  const matchingCartItem = cartItems.find((item) => item.key === cartKey);
  const quantityInCart = matchingCartItem?.quantity ?? 0;

  const unitBreakdownText =
    product.pricingType === 'weight'
      ? `${activeUnit} · سعر تقريبي`
      : `1 ${activeUnit} - ${formatMoney(displayPrice)}`;

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-white transition-[box-shadow,border-color] duration-200 ${
        product.inStock
          ? 'hover:border-[var(--color-border-strong)] hover:shadow-sm'
          : 'bg-[#f6f7f6]'
      } ${compact ? 'w-[164px] shrink-0 sm:w-[190px]' : 'w-full'}`}
    >
      {/* Image Frame with overlaid top-left + / stepper control */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f8f9f8]">
        <div className="flex h-full w-full items-center justify-center p-1.5">
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            category={product.category}
            dimmed={!product.inStock}
            className="h-full w-full rounded-xl object-contain"
          />
        </div>

        {/* Out of stock overlay */}
        {!product.inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
            <span className="rounded-lg bg-[#1c2620]/90 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
              غير متاح
            </span>
          </div>
        )}

        {/* Overlaid top-left circular + / compact stepper */}
        {product.inStock && (
          <div className="absolute left-2 top-2 z-10">
            {quantityInCart > 0 ? (
              <div
                className="flex h-9 items-center overflow-hidden rounded-full bg-[var(--color-brand)] text-white shadow-md shadow-[var(--color-brand)]/25"
                role="group"
                aria-label={`التحكم في كمية ${product.name}`}
              >
                <button
                  type="button"
                  onClick={() => onUpdateQty(cartKey, 1)}
                  className="flex h-9 w-8 items-center justify-center transition-colors hover:bg-[var(--color-brand-hover)] active:scale-95"
                  aria-label={`زيادة كمية ${product.name}`}
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.6]" />
                </button>
                <span className="min-w-[1.25rem] text-center tabular-nums text-xs font-extrabold">
                  {quantityInCart}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(cartKey, -1)}
                  className="flex h-9 w-8 items-center justify-center transition-colors hover:bg-[var(--color-brand-hover)] active:scale-95"
                  aria-label={`تقليل كمية ${product.name}`}
                >
                  <Minus className="h-3.5 w-3.5 stroke-[2.6]" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onAdd(product, activeUnit)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-brand)] text-white shadow-md shadow-[var(--color-brand)]/25 transition-all hover:bg-[var(--color-brand-hover)] active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
                aria-label={`إضافة ${product.name} إلى السلة`}
              >
                <Plus className="h-4.5 w-4.5 stroke-[2.7]" />
              </button>
            )}
          </div>
        )}

        {/* Ordered before / Most popular subtle indicator */}
        {orderedBefore ? (
          <span className="absolute right-2 top-2 rounded-md bg-white/95 px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-brand-ink)] shadow-sm">
            طلبتها قبل كده
          </span>
        ) : (
          popularBadge &&
          product.inStock && (
            <span className="absolute right-2 top-2 rounded-md bg-amber-50/95 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/80 shadow-sm">
              الأكثر طلباً
            </span>
          )
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col gap-1 p-2.5 sm:p-3">
        {/* Bold Price + optional weight label */}
        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span
            className={`tabular-nums text-[15px] font-extrabold leading-tight sm:text-base ${
              product.inStock ? 'text-[var(--color-ink)]' : 'text-[var(--color-ink-muted)]'
            }`}
          >
            {formatMoney(displayPrice)}
          </span>
          {product.pricingType === 'weight' && (
            <span className="text-[10px] font-semibold text-[var(--color-brand)]">
              تقريبي / حسب الوزن
            </span>
          )}
        </div>

        {/* Unit Breakdown Line */}
        <p className="truncate text-[11px] font-medium text-[var(--color-ink-muted)] tabular-nums">
          {unitBreakdownText}
        </p>

        {/* Product Name + Size */}
        <h3
          className={`mt-0.5 line-clamp-2 min-h-[2.45em] text-[13px] font-semibold leading-snug sm:text-[14px] ${
            product.inStock ? 'text-[var(--color-ink)]' : 'text-[var(--color-ink-muted)]'
          }`}
        >
          <span>{product.name}</span>
          {product.size && (
            <span className="ms-1 font-medium text-[var(--color-ink-muted)]">
              · {product.size}
            </span>
          )}
        </h3>

        {/* Compact Unit Selector when multiple units exist */}
        {product.units.length > 1 && (
          <div
            className="mt-auto flex flex-wrap gap-1 pt-1.5"
            role="group"
            aria-label={`اختر وحدة ${product.name}`}
          >
            {product.units.map((unit) => {
              const isSelected = unit === activeUnit;
              return (
                <button
                  key={unit}
                  type="button"
                  disabled={!product.inStock}
                  onClick={() => setSelectedUnit(unit)}
                  className={`min-h-[26px] whitespace-nowrap rounded-lg px-2 text-[10px] font-semibold transition-colors ${
                    !product.inStock
                      ? 'cursor-not-allowed bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)] opacity-60'
                      : isSelected
                        ? 'bg-[var(--color-brand-soft)] text-[var(--color-brand-ink)] ring-1 ring-[var(--color-brand)]'
                        : 'bg-[var(--color-canvas)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {unit}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
}

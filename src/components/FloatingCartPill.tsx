import { ShoppingCart } from 'lucide-react';
import { STORE_CONFIG } from '../config';

interface FloatingCartPillProps {
  totalCount: number;
  fixedTotal: number;
  hasWeightItems: boolean;
  onOpenCart: () => void;
}

function formatTotal(value: number): string {
  const num = Number.isInteger(value) ? value.toString() : value.toFixed(2).replace(/\.00$/, '');
  return `${num} ${STORE_CONFIG.currency}`;
}

export function FloatingCartPill({
  totalCount,
  fixedTotal,
  hasWeightItems,
  onOpenCart,
}: FloatingCartPillProps) {
  if (totalCount === 0) return null;

  return (
    <button
      type="button"
      onClick={onOpenCart}
      aria-label={`فتح السلة (${totalCount} صنف)`}
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 z-30 flex min-h-[48px] items-center gap-2.5 rounded-full bg-[var(--color-brand)] px-4 text-white shadow-lg shadow-[var(--color-brand)]/30 transition-all hover:bg-[var(--color-brand-hover)] active:scale-[0.97] md:bottom-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
    >
      <span className="relative flex items-center justify-center">
        <ShoppingCart className="h-5 w-5 stroke-[2.2]" />
        <span className="absolute -right-2 -top-2 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 tabular-nums text-[10px] font-extrabold text-[var(--color-brand)] shadow-sm">
          {totalCount}
        </span>
      </span>

      <span className="h-5 w-px bg-white/25" aria-hidden="true" />

      <span className="whitespace-nowrap tabular-nums text-sm font-extrabold">
        {formatTotal(fixedTotal)}
        {hasWeightItems && (
          <span className="ms-1 text-[11px] font-semibold opacity-90">+ وزن</span>
        )}
      </span>
    </button>
  );
}

import { useState } from 'react';
import {
  Coffee,
  Milk,
  Package,
  ShoppingBasket,
  Sparkles,
  Wheat,
} from 'lucide-react';
import type { ProductCategory } from '../config';
import { sanitizeImageUrl } from '../utils/url';

interface ProductImageProps {
  src?: string;
  alt: string;
  category: ProductCategory;
  className?: string;
  dimmed?: boolean;
}

function getCategoryIcon(category: ProductCategory) {
  switch (category) {
    case 'ألبان وأجبان':
      return Milk;
    case 'معلبات':
      return Package;
    case 'مشروبات':
      return Coffee;
    case 'منظفات':
      return Sparkles;
    case 'أساسيات':
      return Wheat;
    default:
      return ShoppingBasket;
  }
}

export function ProductImage({
  src,
  alt,
  category,
  className = '',
  dimmed = false,
}: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const Icon = getCategoryIcon(category);
  const safeSrc = sanitizeImageUrl(src);
  const hasError = Boolean(safeSrc && failedSrc === safeSrc);

  if (!safeSrc || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)] ${dimmed ? 'opacity-70 grayscale' : ''} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className="h-7 w-7 stroke-[1.5]" />
        <span className="px-2 text-center text-[11px] font-medium leading-tight">
          {category}
        </span>
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(safeSrc ?? null)}
      className={`h-full w-full object-cover transition-[filter,opacity] duration-200 ${dimmed ? 'opacity-55 grayscale-[55%]' : ''} ${className}`}
    />
  );
}

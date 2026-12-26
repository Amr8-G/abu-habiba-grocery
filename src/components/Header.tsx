import { ShoppingBag } from 'lucide-react';
import type { AppScreen, StoreInfo } from '../types/store';
import { sanitizeImageUrl } from '../utils/url';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  storeInfo: StoreInfo;
  activeScreen: AppScreen;
  cartCount: number;
  onNavigate: (screen: AppScreen) => void;
}

export function Header({
  storeInfo,
  activeScreen,
  cartCount,
  onNavigate,
}: HeaderProps) {
  const safeLogoUrl = sanitizeImageUrl(storeInfo.logoUrl);

  function handleBrandClick() {
    onNavigate('home');
  }

  const navItems: Array<{
    key: 'home' | 'categories' | 'more';
    label: string;
    active: boolean;
  }> = [
    { key: 'home', label: 'الرئيسية', active: activeScreen === 'home' },
    {
      key: 'categories',
      label: 'الأقسام',
      active: activeScreen === 'categories' || activeScreen === 'category',
    },
    { key: 'more', label: 'المزيد', active: activeScreen === 'more' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)]/95 backdrop-blur-md">
      {/* Single-row sticky header on both mobile and desktop */}
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-1 sm:px-6 md:gap-8 md:py-1.5">
        {/* Zone 1: Brand Logo / Title (navigates to Home) */}
        <button
          type="button"
          onClick={handleBrandClick}
          aria-label={storeInfo.storeName}
          className="flex min-w-0 select-none items-center gap-2 text-start sm:gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
        >
          {safeLogoUrl ? (
            storeInfo.showStoreNameInHeader ? (
              <>
                <img
                  src={safeLogoUrl}
                  alt={storeInfo.storeName}
                  referrerPolicy="no-referrer"
                  className="h-12 w-auto max-w-[140px] shrink-0 object-contain sm:h-14 sm:max-w-[180px]"
                />
                <span className="truncate font-display text-base font-extrabold tracking-tight text-[var(--color-ink)] sm:text-lg">
                  {storeInfo.storeName}
                </span>
              </>
            ) : (
              <img
                src={safeLogoUrl}
                alt={storeInfo.storeName}
                referrerPolicy="no-referrer"
                className="h-[76px] w-auto max-w-[260px] object-contain sm:h-[92px]"
              />
            )
          ) : (
            <>
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand)] text-white"
                aria-hidden="true"
              >
                <ShoppingBag className="h-4.5 w-4.5 stroke-[2.2]" />
              </span>
              <span className="truncate font-display text-lg font-extrabold tracking-tight text-[var(--color-ink)]">
                {storeInfo.storeName}
              </span>
            </>
          )}
        </button>

        {/* Zone 2: Desktop Single-Line Customer Navigation (md+) */}
        <nav
          className="hidden items-center gap-7 text-sm font-medium md:flex"
          aria-label="التنقل الرئيسي"
        >
          {navItems.map(({ key, label, active }) => (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              aria-current={active ? 'page' : undefined}
              className={`whitespace-nowrap shrink-0 border-b-2 py-1 transition-colors ${
                active
                  ? 'border-[var(--color-brand)] font-semibold text-[var(--color-brand)]'
                  : 'border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Primary Action (Visible on BOTH mobile and desktop) */}
        <div className="flex shrink-0 items-center gap-2">
          <PWAInstallButton storeName={storeInfo.storeName} />

          <button
            type="button"
            onClick={() => onNavigate('cart')}
            aria-label={cartCount > 0 ? `السلة (${cartCount})` : 'السلة'}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--color-brand)] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)] active:scale-[0.98] sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span>السلة</span>
            {cartCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1.5 tabular-nums text-[11px] font-extrabold text-[var(--color-brand)]">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

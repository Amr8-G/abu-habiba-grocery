import { Home, LayoutGrid, Menu } from 'lucide-react';
import type { AppScreen } from '../types/store';

interface BottomNavProps {
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
}

export function BottomNav({ activeScreen, onNavigate }: BottomNavProps) {
  const isHome = activeScreen === 'home';
  const isCategories = activeScreen === 'categories' || activeScreen === 'category';
  const isMore = activeScreen === 'more';

  const items: Array<{
    key: 'home' | 'categories' | 'more';
    label: string;
    active: boolean;
    Icon: typeof Home;
  }> = [
    { key: 'home', label: 'الرئيسية', active: isHome, Icon: Home },
    { key: 'categories', label: 'الأقسام', active: isCategories, Icon: LayoutGrid },
    { key: 'more', label: 'المزيد', active: isMore, Icon: Menu },
  ];

  return (
    <nav
      aria-label="التنقل السفلي"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--color-border-subtle)] bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid h-[64px] max-w-lg grid-cols-3 items-center px-2">
        {items.map(({ key, label, active, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => onNavigate(key)}
            aria-current={active ? 'page' : undefined}
            className={`flex h-full flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--color-brand)] ${
              active
                ? 'text-[var(--color-brand)]'
                : 'text-slate-500 hover:text-[var(--color-ink)]'
            }`}
          >
            <span
              className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200 ${
                active ? 'bg-emerald-50 text-[var(--color-brand)]' : 'bg-transparent'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
            </span>
            <span
              className={`text-[11px] leading-tight transition-colors ${
                active ? 'font-bold text-[var(--color-brand)]' : 'font-medium'
              }`}
            >
              {label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}

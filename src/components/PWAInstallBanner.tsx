import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallBannerProps {
  storeName: string;
}

export function PWAInstallBanner({ storeName }: PWAInstallBannerProps) {
  const { isInstallable, isInstalled, isDismissed, install, dismissBanner } = usePWAInstall();

  if (!isInstallable || isInstalled || isDismissed) {
    return null;
  }

  return (
    <div
      className="mx-auto max-w-6xl px-4 pt-3 sm:px-6"
      role="region"
      aria-label="تثبيت التطبيق"
    >
      <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--color-brand)]/25 bg-[var(--color-brand-soft)] px-3.5 py-2.5 text-[var(--color-brand-ink)]">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand)] text-white">
            <Download className="h-4 w-4" />
          </span>
          <p className="truncate text-xs font-bold sm:text-sm">
            ثبّت تطبيق {storeName} على موبايلك
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void install()}
            className="min-h-[36px] rounded-xl bg-[var(--color-brand)] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[var(--color-brand-hover)]"
          >
            تثبيت
          </button>
          <button
            type="button"
            onClick={dismissBanner}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-brand-ink)]/80 hover:bg-black/5"
            aria-label="إغلاق تنبيه التثبيت"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

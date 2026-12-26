import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { STORE_CONFIG } from '../config';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  storeName?: string;
}

export function PWAInstallButton({ storeName = STORE_CONFIG.storeInfo.storeName }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-brand)] transition-colors hover:bg-[var(--color-brand-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-brand)] transition-colors hover:bg-[var(--color-brand-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>تثبيت</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <h2
                  id="ios-install-title"
                  className="font-display text-lg font-bold text-[var(--color-ink)]"
                >
                  تثبيت {storeName} على الآيفون
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
                  aria-label="إغلاق"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[var(--color-ink)]">1.</span>
                  <span>
                    اضغط على زر المشاركة{' '}
                    <Share className="mx-0.5 inline h-3.5 w-3.5 align-text-bottom text-[var(--color-brand)]" />{' '}
                    في متصفح سفاري.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[var(--color-ink)]">2.</span>
                  <span>
                    اختر <strong className="text-[var(--color-ink)]">إضافة إلى الشاشة الرئيسية</strong> ثم اضغط <strong className="text-[var(--color-ink)]">إضافة</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-[var(--color-brand)] text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)]"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

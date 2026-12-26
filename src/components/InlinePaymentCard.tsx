import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Info,
  Maximize2,
  QrCode,
  Wallet,
  X,
} from 'lucide-react';
import { useBackButtonOverlay } from '../hooks/useBackButtonOverlay';
import { getAccountDisplayLabel } from '../services/settingsService';
import type {
  ElectronicPaymentKey,
  InstaPayAccount,
  WalletAccount,
} from '../types/store';
import { copyTextSafely } from '../utils/clipboard';
import { sanitizeImageUrl } from '../utils/url';

interface InlinePaymentCardProps {
  methodKey: ElectronicPaymentKey;
  label: string;
  accentColor: string;
  accounts: Array<WalletAccount | InstaPayAccount>;
  selectedAccountId: string;
  onSelectAccount: (accountId: string) => void;
  hideEmptyQrSlots: boolean;
  transferNote: string;
}

export function InlinePaymentCard({
  methodKey,
  label,
  accentColor,
  accounts,
  selectedAccountId,
  onSelectAccount,
  hideEmptyQrSlots,
  transferNote,
}: InlinePaymentCardProps) {
  const [copiedField, setCopiedField] = useState<'primary' | 'secondary' | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

  useBackButtonOverlay(zoomOpen, () => setZoomOpen(false));

  const selectedIndex = Math.max(
    0,
    accounts.findIndex((acc) => acc.id === selectedAccountId),
  );
  const activeAccount = accounts[selectedIndex];

  useEffect(() => {
    setCopiedField(null);
    setZoomOpen(false);
  }, [methodKey, activeAccount?.id]);

  if (!activeAccount) return null;

  const isInstapay = methodKey === 'instapay';
  const instaAccount = isInstapay ? (activeAccount as InstaPayAccount) : null;
  const walletAccount = !isInstapay ? (activeAccount as WalletAccount) : null;

  const primaryValue = isInstapay
    ? instaAccount!.handle.trim() || instaAccount!.phoneNumber.trim()
    : walletAccount!.number.trim();
  const secondaryPhone =
    isInstapay && instaAccount!.handle.trim() && instaAccount!.phoneNumber.trim()
      ? instaAccount!.phoneNumber.trim()
      : '';

  const safeQrUrl = sanitizeImageUrl(activeAccount.qrImageUrl);

  async function handleCopy(value: string, field: 'primary' | 'secondary') {
    if (!value) return;
    const ok = await copyTextSafely(value);
    if (ok) {
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    }
  }

  const downloadFilename = `qr-${methodKey}-${activeAccount.id}.png`;

  return (
    <>
      <div className="mt-3 space-y-3.5 rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] p-4">
        {/* Method Header with subtle brand color badge */}
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          >
            {isInstapay ? <QrCode className="h-4.5 w-4.5" /> : <Wallet className="h-4.5 w-4.5" />}
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-[var(--color-ink)]">
              بيانات التحويل — {label}
            </h3>
            {activeAccount.accountName.trim() && (
              <p className="truncate text-xs font-medium text-[var(--color-ink-muted)]">
                باسم:{' '}
                <span className="font-semibold text-[var(--color-ink)]">
                  {activeAccount.accountName}
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Compact Multi-Account Switcher Pills (only when 2+ enabled accounts) */}
        {accounts.length >= 2 && (
          <div
            className="flex flex-wrap gap-1.5"
            role="radiogroup"
            aria-label={`اختر حساب ${label}`}
          >
            {accounts.map((acc, idx) => {
              const isSelected = acc.id === activeAccount.id;
              const pillLabel = getAccountDisplayLabel(methodKey, acc, idx, false);
              return (
                <button
                  key={acc.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectAccount(acc.id)}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                    isSelected
                      ? 'bg-[var(--color-brand)] text-white shadow-sm'
                      : 'border border-[var(--color-border-strong)] bg-white text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {pillLabel}
                </button>
              );
            })}
          </div>
        )}

        {/* Primary LTR Handle / Phone Number + One-Tap Copy */}
        {primaryValue && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border-subtle)] bg-white p-3">
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-[var(--color-ink-muted)]">
                {isInstapay && instaAccount!.handle.trim()
                  ? 'عنوان الدفع (InstaPay)'
                  : 'رقم المحفظة للتحويل'}
              </span>
              <span
                dir="ltr"
                className="mt-0.5 block truncate font-mono text-base font-extrabold tracking-wide text-[var(--color-ink)] sm:text-lg"
              >
                {primaryValue}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void handleCopy(primaryValue, 'primary')}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                copiedField === 'primary'
                  ? 'bg-[var(--color-brand)] text-white'
                  : 'border border-[var(--color-border-strong)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
              }`}
            >
              {copiedField === 'primary' ? (
                <>
                  <Check className="h-3.5 w-3.5 stroke-[2.6]" />
                  <span>تم النسخ ✓</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>نسخ</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Optional Secondary Phone for InstaPay */}
        {secondaryPhone && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border-subtle)] bg-white px-3 py-2.5">
            <div className="min-w-0">
              <span className="block text-[10px] font-medium text-[var(--color-ink-muted)]">
                رقم الهاتف المرتبط
              </span>
              <span
                dir="ltr"
                className="block truncate font-mono text-sm font-bold text-[var(--color-ink)]"
              >
                {secondaryPhone}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(secondaryPhone, 'secondary')}
              className={`inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                copiedField === 'secondary'
                  ? 'bg-[var(--color-brand)] text-white'
                  : 'border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] text-[var(--color-ink)]'
              }`}
            >
              {copiedField === 'secondary' ? (
                <>
                  <Check className="h-3 w-3 stroke-[2.6]" />
                  <span>تم النسخ ✓</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>نسخ</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Dedicated QR Code Slot */}
        {safeQrUrl ? (
          <div className="flex flex-col items-center gap-2.5 rounded-xl border border-[var(--color-border-subtle)] bg-white p-3.5">
            <div className="aspect-square w-44 overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-white p-2 sm:w-48">
              <img
                src={safeQrUrl}
                alt={`كود QR للدفع عبر ${label}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="flex w-full max-w-[240px] items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-xs font-bold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
              >
                <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                <span>تكبير الكود</span>
              </button>
              <a
                href={safeQrUrl}
                download={downloadFilename}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-xs font-bold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>حفظ الصورة</span>
              </a>
            </div>
          </div>
        ) : (
          !hideEmptyQrSlots && (
            <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--color-border-strong)] bg-white/80 px-4 py-6 text-center">
              <QrCode className="h-7 w-7 text-[var(--color-ink-muted)] opacity-60" />
              <p className="text-xs font-medium text-[var(--color-ink-muted)]">
                مساحة كود QR (يمكن إضافته من إعدادات الأدمن)
              </p>
            </div>
          )
        )}

        {/* Weight / Receipt Reminder Note */}
        {transferNote.trim() && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p>{transferNote}</p>
          </div>
        )}
      </div>

      {/* Fullscreen White QR Zoom Modal */}
      {zoomOpen && safeQrUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تكبير كود QR للدفع عبر ${label}`}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-white p-6"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>

          <p className="font-display text-lg font-extrabold text-[var(--color-ink)]">
            {label}
            {accounts.length >= 2 && (
              <span className="ms-1.5 text-sm font-semibold text-[var(--color-ink-muted)]">
                ({getAccountDisplayLabel(methodKey, activeAccount, selectedIndex, false)})
              </span>
            )}
          </p>
          {activeAccount.accountName.trim() && (
            <p className="mt-0.5 text-sm font-medium text-[var(--color-ink-muted)]">
              باسم: {activeAccount.accountName}
            </p>
          )}

          <div className="my-6 aspect-square w-full max-w-[320px] rounded-2xl border border-[var(--color-border-subtle)] bg-white p-3 shadow-sm">
            <img
              src={safeQrUrl}
              alt={`كود QR مكبّر للدفع عبر ${label}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          </div>

          {primaryValue && (
            <p
              dir="ltr"
              className="font-mono text-lg font-extrabold text-[var(--color-ink)]"
            >
              {primaryValue}
            </p>
          )}

          <div className="mt-6 flex items-center gap-2.5">
            <a
              href={safeQrUrl}
              download={downloadFilename}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--color-brand)] px-5 text-sm font-bold text-white"
            >
              <Download className="h-4 w-4" />
              <span>حفظ الصورة</span>
            </a>
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              className="min-h-[44px] rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-5 text-sm font-bold text-[var(--color-ink)]"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </>
  );
}

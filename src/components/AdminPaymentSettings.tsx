import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  ImagePlus,
  Loader2,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  createAccountId,
  getDefaultPaymentSettings,
} from '../services/settingsService';
import type {
  ElectronicPaymentKey,
  InstaPayAccount,
  PaymentSettings,
  WalletAccount,
} from '../types/store';
import { compressQrImageFile } from '../utils/image';
import { sanitizeImageUrl } from '../utils/url';

interface AdminPaymentSettingsProps {
  settings: PaymentSettings;
  onSave: (next: PaymentSettings) => void;
  onReset: () => void;
}

export function AdminPaymentSettings({
  settings,
  onSave,
  onReset,
}: AdminPaymentSettingsProps) {
  const [draft, setDraft] = useState<PaymentSettings>(settings);
  const [compressingId, setCompressingId] = useState<string | null>(null);
  const [qrError, setQrError] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  function toggleMethodEnabled(key: ElectronicPaymentKey) {
    setDraft((prev) => ({
      ...prev,
      [key]: { ...prev[key], enabled: !prev[key].enabled },
    }));
  }

  function updateVodafoneAccount(accountId: string, patch: Partial<WalletAccount>) {
    setDraft((prev) => ({
      ...prev,
      vodafoneCash: {
        ...prev.vodafoneCash,
        accounts: prev.vodafoneCash.accounts.map((acc) =>
          acc.id === accountId ? { ...acc, ...patch } : acc,
        ),
      },
    }));
  }

  function updateInstaPayAccount(accountId: string, patch: Partial<InstaPayAccount>) {
    setDraft((prev) => ({
      ...prev,
      instapay: {
        ...prev.instapay,
        accounts: prev.instapay.accounts.map((acc) =>
          acc.id === accountId ? { ...acc, ...patch } : acc,
        ),
      },
    }));
  }

  function handleAddVodafoneAccount() {
    const nextIndex = draft.vodafoneCash.accounts.length + 1;
    const newAccount: WalletAccount = {
      id: createAccountId('vf'),
      label: nextIndex === 1 ? 'الرقم الأساسي' : `رقم ${nextIndex}`,
      enabled: true,
      number: '',
      accountName: '',
      qrImageUrl: '',
    };
    setDraft((prev) => ({
      ...prev,
      vodafoneCash: {
        ...prev.vodafoneCash,
        accounts: [...prev.vodafoneCash.accounts, newAccount],
      },
    }));
  }

  function handleAddInstaPayAccount() {
    const nextIndex = draft.instapay.accounts.length + 1;
    const newAccount: InstaPayAccount = {
      id: createAccountId('ip'),
      label: nextIndex === 1 ? 'الحساب الأساسي' : `حساب ${nextIndex}`,
      enabled: true,
      handle: '',
      phoneNumber: '',
      accountName: '',
      qrImageUrl: '',
    };
    setDraft((prev) => ({
      ...prev,
      instapay: {
        ...prev.instapay,
        accounts: [...prev.instapay.accounts, newAccount],
      },
    }));
  }

  function handleDeleteAccount(key: ElectronicPaymentKey, accountId: string) {
    if (key === 'vodafoneCash') {
      setDraft((prev) => ({
        ...prev,
        vodafoneCash: {
          ...prev.vodafoneCash,
          accounts: prev.vodafoneCash.accounts.filter((acc) => acc.id !== accountId),
        },
      }));
    } else {
      setDraft((prev) => ({
        ...prev,
        instapay: {
          ...prev.instapay,
          accounts: prev.instapay.accounts.filter((acc) => acc.id !== accountId),
        },
      }));
    }
    setConfirmDeleteId(null);
    setQrError((prev) => {
      const next = { ...prev };
      delete next[accountId];
      return next;
    });
  }

  async function handleQrFileSelect(
    key: ElectronicPaymentKey,
    accountId: string,
    e: ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setQrError((prev) => ({ ...prev, [accountId]: '' }));
    setCompressingId(accountId);
    try {
      const sharpQrDataUrl = await compressQrImageFile(file, 550);
      if (key === 'vodafoneCash') {
        updateVodafoneAccount(accountId, { qrImageUrl: sharpQrDataUrl });
      } else {
        updateInstaPayAccount(accountId, { qrImageUrl: sharpQrDataUrl });
      }
    } catch (err) {
      setQrError((prev) => ({
        ...prev,
        [accountId]: err instanceof Error ? err.message : 'تعذّر معالجة صورة QR.',
      }));
    } finally {
      setCompressingId(null);
    }
  }

  function handleSave() {
    onSave(draft);
  }

  function handleResetConfirmed() {
    onReset();
    setDraft(getDefaultPaymentSettings());
    setQrError({});
    setConfirmDeleteId(null);
    setConfirmReset(false);
  }

  function renderQrUploader(
    methodKey: ElectronicPaymentKey,
    accountId: string,
    methodLabel: string,
    qrImageUrl: string,
    onChangeUrl: (nextUrl: string) => void,
  ) {
    const safeQr = sanitizeImageUrl(qrImageUrl);
    const isCompressing = compressingId === accountId;

    return (
      <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-border-subtle)] bg-white p-3 sm:col-span-2 sm:flex-row sm:items-center">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] p-1.5">
          {safeQr ? (
            <img
              src={safeQr}
              alt={`معاينة QR ${methodLabel}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          ) : (
            <QrCode className="h-8 w-8 text-[var(--color-ink-muted)] opacity-45" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={(el) => {
                fileRefs.current[accountId] = el;
              }}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleQrFileSelect(methodKey, accountId, e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={isCompressing}
              onClick={() => fileRefs.current[accountId]?.click()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-xs font-bold text-[var(--color-ink)] hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] disabled:opacity-60"
            >
              {isCompressing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" />
              )}
              <span>{isCompressing ? 'جاري التجهيز...' : 'رفع صورة QR'}</span>
            </button>

            {safeQr && (
              <button
                type="button"
                onClick={() => onChangeUrl('')}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف الصورة</span>
              </button>
            )}
          </div>

          <input
            type="text"
            dir="ltr"
            value={qrImageUrl.startsWith('data:') ? '' : qrImageUrl}
            onChange={(e) => onChangeUrl(e.target.value)}
            placeholder={
              qrImageUrl.startsWith('data:')
                ? 'تم حفظ صورة QR واضحة — أو الصق رابطاً جديداً'
                : 'أو الصق رابط صورة QR (https://...)'
            }
            aria-label={`رابط صورة QR لـ ${methodLabel}`}
            className="min-h-[38px] w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-start text-xs text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
          />

          {qrError[accountId] && (
            <p className="text-xs font-semibold text-red-700" role="alert">
              {qrError[accountId]}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-4" aria-label="طرق الدفع والـ QR">
      {/* Hide Empty QR Slots Toggle */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[var(--color-ink)]">
            إخفاء خانات QR الفارغة للعملاء
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
            فعّل هذا الخيار قبل الإطلاق لإخفاء المربع الفارغ للحسابات التي لا تملك صورة QR.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={draft.hideEmptyQrSlots}
          aria-label="إخفاء خانات QR الفارغة للعملاء"
          onClick={() =>
            setDraft((prev) => ({
              ...prev,
              hideEmptyQrSlots: !prev.hideEmptyQrSlots,
            }))
          }
          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
            draft.hideEmptyQrSlots ? 'bg-[var(--color-brand)]' : 'bg-[#bcc5bf]'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
              draft.hideEmptyQrSlots ? '-translate-x-1' : '-translate-x-6'
            }`}
          />
        </button>
      </div>

      {/* Editable Transfer Reminder Note */}
      <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4">
        <label
          htmlFor="transfer-reminder-note"
          className="mb-1.5 block text-sm font-bold text-[var(--color-ink)]"
        >
          ملاحظة التذكير داخل بطاقة التحويل في السلة
        </label>
        <textarea
          id="transfer-reminder-note"
          rows={2}
          value={draft.transferNote}
          onChange={(e) => setDraft((prev) => ({ ...prev, transferNote: e.target.value }))}
          placeholder="اكتب ملاحظة للعميل قبل التحويل وإرسال صورة الإيصال..."
          className="w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
        />
      </div>

      {/* Section 1: Cash on Pickup */}
      <article className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-soft)] text-[var(--color-brand)]">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-[var(--color-ink)]">
              {draft.cash.label}
            </h3>
            <p className="text-xs text-[var(--color-ink-muted)]">
              الدفع نقداً داخل المحل عند استلام الطلب.
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={draft.cash.enabled}
          aria-label="تفعيل كاش عند الاستلام"
          onClick={() =>
            setDraft((prev) => ({
              ...prev,
              cash: { ...prev.cash, enabled: !prev.cash.enabled },
            }))
          }
          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
            draft.cash.enabled ? 'bg-[var(--color-brand)]' : 'bg-[#bcc5bf]'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
              draft.cash.enabled ? '-translate-x-1' : '-translate-x-6'
            }`}
          />
        </button>
      </article>

      {/* Section 2: Vodafone Cash (Multi-Account) */}
      <article className="space-y-4 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: draft.vodafoneCash.accentColor }}
              aria-hidden="true"
            >
              <Wallet className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[var(--color-ink)]">
                {draft.vodafoneCash.label}
              </h3>
              <p className="text-xs text-[var(--color-ink-muted)]">
                {draft.vodafoneCash.enabled
                  ? `مفعّل (${draft.vodafoneCash.accounts.filter((a) => a.enabled).length} نشط من ${draft.vodafoneCash.accounts.length})`
                  : 'مخفي عن العملاء'}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.vodafoneCash.enabled}
            aria-label="تفعيل فودافون كاش"
            onClick={() => toggleMethodEnabled('vodafoneCash')}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              draft.vodafoneCash.enabled ? 'bg-[var(--color-brand)]' : 'bg-[#bcc5bf]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                draft.vodafoneCash.enabled ? '-translate-x-1' : '-translate-x-6'
              }`}
            />
          </button>
        </div>

        <div className="space-y-3 border-t border-[var(--color-border-subtle)] pt-4">
          {draft.vodafoneCash.accounts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-4 py-4 text-center text-xs text-[var(--color-ink-muted)]">
              لا توجد أرقام مضافة حالياً. اضغط بالأسفل لإضافة رقم فودافون كاش.
            </p>
          ) : (
            draft.vodafoneCash.accounts.map((acc, idx) => (
              <div
                key={acc.id}
                className="space-y-3 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] p-3.5"
              >
                {/* Account Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[var(--color-ink)]">
                    رقم {idx + 1}
                    {acc.label.trim() ? ` — ${acc.label.trim()}` : ''}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={acc.enabled}
                      aria-label={`تفعيل رقم فودافون كاش ${idx + 1}`}
                      onClick={() => updateVodafoneAccount(acc.id, { enabled: !acc.enabled })}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition-colors ${
                        acc.enabled
                          ? 'border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand-ink)]'
                          : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink-muted)]'
                      }`}
                    >
                      <span>{acc.enabled ? 'مفعّل' : 'متوقف'}</span>
                    </button>

                    {confirmDeleteId === acc.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteAccount('vodafoneCash', acc.id)}
                          className="min-h-[34px] rounded-lg bg-red-600 px-2.5 text-[11px] font-bold text-white"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] rounded-lg border border-[var(--color-border-subtle)] bg-white px-2 text-[11px] font-semibold text-[var(--color-ink-muted)]"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(acc.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-ink-muted)] hover:bg-red-50 hover:text-red-700"
                        aria-label={`حذف رقم ${idx + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Account Fields */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`vf-label-${acc.id}`}
                      className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
                    >
                      تسمية مختصرة (اختياري)
                    </label>
                    <input
                      id={`vf-label-${acc.id}`}
                      type="text"
                      value={acc.label}
                      onChange={(e) => updateVodafoneAccount(acc.id, { label: e.target.value })}
                      placeholder="الرقم الأساسي / احتياطي"
                      className="min-h-[42px] w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`vf-number-${acc.id}`}
                      className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
                    >
                      رقم فودافون كاش
                    </label>
                    <input
                      id={`vf-number-${acc.id}`}
                      type="text"
                      inputMode="tel"
                      dir="ltr"
                      value={acc.number}
                      onChange={(e) => updateVodafoneAccount(acc.id, { number: e.target.value })}
                      placeholder="010XXXXXXXX"
                      className="min-h-[42px] w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-start font-mono text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`vf-name-${acc.id}`}
                      className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
                    >
                      اسم صاحب الحساب
                    </label>
                    <input
                      id={`vf-name-${acc.id}`}
                      type="text"
                      value={acc.accountName}
                      onChange={(e) =>
                        updateVodafoneAccount(acc.id, { accountName: e.target.value })
                      }
                      placeholder="اسم صاحب الحساب"
                      className="min-h-[42px] w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                    />
                  </div>

                  {renderQrUploader(
                    'vodafoneCash',
                    acc.id,
                    `فودافون كاش ${acc.label || idx + 1}`,
                    acc.qrImageUrl,
                    (url) => updateVodafoneAccount(acc.id, { qrImageUrl: url }),
                  )}
                </div>
              </div>
            ))
          )}

          <button
            type="button"
            onClick={handleAddVodafoneAccount}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--color-brand)] bg-[var(--color-brand-soft)]/50 px-4 text-xs font-extrabold text-[var(--color-brand-ink)] transition-colors hover:bg-[var(--color-brand-soft)]"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة رقم فودافون كاش</span>
          </button>
        </div>
      </article>

      {/* Section 3: InstaPay (Multi-Account) */}
      <article className="space-y-4 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: draft.instapay.accentColor }}
              aria-hidden="true"
            >
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[var(--color-ink)]">
                {draft.instapay.label}
              </h3>
              <p className="text-xs text-[var(--color-ink-muted)]">
                {draft.instapay.enabled
                  ? `مفعّل (${draft.instapay.accounts.filter((a) => a.enabled).length} نشط من ${draft.instapay.accounts.length})`
                  : 'مخفي عن العملاء'}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.instapay.enabled}
            aria-label="تفعيل إنستاباي"
            onClick={() => toggleMethodEnabled('instapay')}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              draft.instapay.enabled ? 'bg-[var(--color-brand)]' : 'bg-[#bcc5bf]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                draft.instapay.enabled ? '-translate-x-1' : '-translate-x-6'
              }`}
            />
          </button>
        </div>

        <div className="space-y-3 border-t border-[var(--color-border-subtle)] pt-4">
          {draft.instapay.accounts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-4 py-4 text-center text-xs text-[var(--color-ink-muted)]">
              لا توجد حسابات مضافة حالياً. اضغط بالأسفل لإضافة حساب إنستاباي.
            </p>
          ) : (
            draft.instapay.accounts.map((acc, idx) => (
              <div
                key={acc.id}
                className="space-y-3 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] p-3.5"
              >
                {/* Account Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[var(--color-ink)]">
                    حساب {idx + 1}
                    {acc.label.trim() ? ` — ${acc.label.trim()}` : ''}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={acc.enabled}
                      aria-label={`تفعيل حساب إنستاباي ${idx + 1}`}
                      onClick={() => updateInstaPayAccount(acc.id, { enabled: !acc.enabled })}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition-colors ${
                        acc.enabled
                          ? 'border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand-ink)]'
                          : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink-muted)]'
                      }`}
                    >
                      <span>{acc.enabled ? 'مفعّل' : 'متوقف'}</span>
                    </button>

                    {confirmDeleteId === acc.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteAccount('instapay', acc.id)}
                          className="min-h-[34px] rounded-lg bg-red-600 px-2.5 text-[11px] font-bold text-white"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] rounded-lg border border-[var(--color-border-subtle)] bg-white px-2 text-[11px] font-semibold text-[var(--color-ink-muted)]"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(acc.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-ink-muted)] hover:bg-red-50 hover:text-red-700"
                        aria-label={`حذف حساب ${idx + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Account Fields */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`ip-label-${acc.id}`}
                      className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
                    >
                      تسمية مختصرة (اختياري)
                    </label>
                    <input
                      id={`ip-label-${acc.id}`}
                      type="text"
                      value={acc.label}
                      onChange={(e) => updateInstaPayAccount(acc.id, { label: e.target.value })}
                      placeholder="الحساب الأساسي / احتياطي"
                      className="min-h-[42px] w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`ip-handle-${acc.id}`}
                      className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
                    >
                      عنوان الدفع (IPA Handle)
                    </label>
                    <input
                      id={`ip-handle-${acc.id}`}
                      type="text"
                      dir="ltr"
                      value={acc.handle}
                      onChange={(e) => updateInstaPayAccount(acc.id, { handle: e.target.value })}
                      placeholder="name@instapay"
                      className="min-h-[42px] w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-start font-mono text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`ip-phone-${acc.id}`}
                      className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
                    >
                      رقم الهاتف المرتبط (اختياري)
                    </label>
                    <input
                      id={`ip-phone-${acc.id}`}
                      type="text"
                      inputMode="tel"
                      dir="ltr"
                      value={acc.phoneNumber}
                      onChange={(e) =>
                        updateInstaPayAccount(acc.id, { phoneNumber: e.target.value })
                      }
                      placeholder="010XXXXXXXX"
                      className="min-h-[42px] w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-start font-mono text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`ip-name-${acc.id}`}
                      className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
                    >
                      اسم صاحب الحساب
                    </label>
                    <input
                      id={`ip-name-${acc.id}`}
                      type="text"
                      value={acc.accountName}
                      onChange={(e) =>
                        updateInstaPayAccount(acc.id, { accountName: e.target.value })
                      }
                      placeholder="اسم صاحب الحساب"
                      className="min-h-[42px] w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                    />
                  </div>

                  {renderQrUploader(
                    'instapay',
                    acc.id,
                    `إنستاباي ${acc.label || idx + 1}`,
                    acc.qrImageUrl,
                    (url) => updateInstaPayAccount(acc.id, { qrImageUrl: url }),
                  )}
                </div>
              </div>
            ))
          )}

          <button
            type="button"
            onClick={handleAddInstaPayAccount}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--color-brand)] bg-[var(--color-brand-soft)]/50 px-4 text-xs font-extrabold text-[var(--color-brand-ink)] transition-colors hover:bg-[var(--color-brand-soft)]"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة حساب إنستاباي</span>
          </button>
        </div>
      </article>

      {/* Save / Reset Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={handleSave}
          disabled={compressingId !== null}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--color-brand)] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>حفظ إعدادات الدفع</span>
        </button>

        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetConfirmed}
              className="min-h-[40px] rounded-lg bg-red-600 px-3 text-xs font-semibold text-white"
            >
              تأكيد الاستعادة
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[40px] rounded-lg border border-[var(--color-border-subtle)] bg-white px-3 text-xs font-semibold text-[var(--color-ink-muted)]"
            >
              إلغاء
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>استعادة الإعدادات الافتراضية</span>
          </button>
        )}
      </div>
    </section>
  );
}

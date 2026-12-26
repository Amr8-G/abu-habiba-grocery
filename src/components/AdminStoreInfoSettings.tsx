import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import {
  ImagePlus,
  Loader2,
  RotateCcw,
  Save,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { getDefaultStoreInfo } from '../services/settingsService';
import type { StoreInfo } from '../types/store';
import { compressImageFile } from '../utils/image';
import { normalizeWhatsAppNumber, sanitizeImageUrl } from '../utils/url';

interface AdminStoreInfoSettingsProps {
  storeInfo: StoreInfo;
  onSave: (next: StoreInfo) => void;
  onReset: () => void;
}

export function AdminStoreInfoSettings({
  storeInfo,
  onSave,
  onReset,
}: AdminStoreInfoSettingsProps) {
  const [draft, setDraft] = useState<StoreInfo>(storeInfo);
  const [isCompressingLogo, setIsCompressingLogo] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(storeInfo);
  }, [storeInfo]);

  const safeLogoUrl = sanitizeImageUrl(draft.logoUrl);
  const normalizedPreview = normalizeWhatsAppNumber(draft.whatsappNumber);

  function updateField<K extends keyof StoreInfo>(key: K, value: StoreInfo[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function handleLogoSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLogoError('');
    setIsCompressingLogo(true);
    try {
      const compressed = await compressImageFile(file, 360, 0.8);
      updateField('logoUrl', compressed);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'تعذّر معالجة صورة الشعار.');
    } finally {
      setIsCompressingLogo(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!draft.storeName.trim()) {
      setFormError('اكتب اسم المحل.');
      return;
    }
    if (!normalizedPreview) {
      setFormError('اكتب رقم واتساب صحيح للاستلام والشكاوى.');
      return;
    }
    setFormError('');
    onSave({
      ...draft,
      storeName: draft.storeName.trim(),
      showStoreNameInHeader: Boolean(draft.showStoreNameInHeader),
      whatsappNumber: normalizedPreview,
      phoneNumber: draft.phoneNumber.trim(),
      openingHours: draft.openingHours.trim(),
      address: draft.address.trim(),
      mapsUrl: draft.mapsUrl.trim(),
      pickupNote: draft.pickupNote.trim(),
      complaintsIntro: draft.complaintsIntro.trim(),
      isOpen: draft.isOpen,
      closedMessage: draft.closedMessage.trim(),
      announcementText: draft.announcementText.trim(),
    });
  }

  function handleResetConfirmed() {
    onReset();
    setDraft(getDefaultStoreInfo());
    setLogoError('');
    setFormError('');
    setConfirmReset(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-label="بيانات المحل والمزيد">
      {/* Open / Closed Status & Optional Top Operational Notice */}
      <section className="space-y-4 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-[var(--color-ink)]">
              حالة المحل الآن (مفتوح / مغلق مؤقتاً)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
              {draft.isOpen
                ? 'المحل مفتوح الآن — جميع مواعيد الاستلام متاحة للعملاء.'
                : 'المحل مغلق مؤقتاً — تظهر رسالة الإغلاق وتتوقف خيارات الاستلام الفوري.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.isOpen}
            aria-label="حالة المحل الآن مفتوح أو مغلق مؤقتاً"
            onClick={() => updateField('isOpen', !draft.isOpen)}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              draft.isOpen ? 'bg-[var(--color-brand)]' : 'bg-amber-600'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                draft.isOpen ? '-translate-x-1' : '-translate-x-6'
              }`}
            />
          </button>
        </div>

        <div>
          <label
            htmlFor="store-closed-message"
            className="mb-1 block text-xs font-bold text-[var(--color-ink)]"
          >
            رسالة الإغلاق المؤقت (تظهر عند إغلاق المحل)
          </label>
          <input
            id="store-closed-message"
            type="text"
            value={draft.closedMessage}
            onChange={(e) => updateField('closedMessage', e.target.value)}
            placeholder="المحل مغلق مؤقتاً الآن — يمكنك إرسال طلبك وسيتم تجهيزه فور إعادة الفتح"
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="store-announcement"
            className="mb-1 block text-xs font-bold text-[var(--color-ink)]"
          >
            ملاحظة مختصرة أعلى الرئيسية (اختياري)
          </label>
          <input
            id="store-announcement"
            type="text"
            value={draft.announcementText}
            onChange={(e) => updateField('announcementText', e.target.value)}
            placeholder="مثل: وصل لبن بلدي طازة أو الاستلام من الباب الجانبي"
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
          />
        </div>
      </section>

      {/* Identity & Logo */}
      <section className="space-y-4 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-extrabold text-[var(--color-ink)]">الهوية والشعار</h2>
          <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
            يظهر الاسم والشعار في الهيدر وصفحة «المزيد».
          </p>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] p-3 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-white">
            {safeLogoUrl ? (
              <img
                src={safeLogoUrl}
                alt={draft.storeName || 'شعار المحل'}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-[var(--color-brand)] text-white">
                <ShoppingBag className="h-7 w-7" />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleLogoSelect(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={isCompressingLogo}
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs font-bold text-[var(--color-ink)] hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] disabled:opacity-60"
              >
                {isCompressingLogo ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" />
                )}
                <span>{isCompressingLogo ? 'جاري التجهيز...' : 'رفع لوجو من الجهاز'}</span>
              </button>

              {safeLogoUrl && (
                <button
                  type="button"
                  onClick={() => updateField('logoUrl', '')}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف اللوجو</span>
                </button>
              )}
            </div>

            <input
              type="text"
              dir="ltr"
              value={draft.logoUrl.startsWith('data:') ? '' : draft.logoUrl}
              onChange={(e) => updateField('logoUrl', e.target.value)}
              placeholder={
                draft.logoUrl.startsWith('data:')
                  ? 'تم حفظ شعار مضغوط — أو الصق رابطاً جديداً'
                  : 'أو الصق رابط صورة اللوجو (https://...)'
              }
              aria-label="رابط صورة اللوجو"
              className="min-h-[40px] w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-start text-xs text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
            />

            {logoError && (
              <p className="text-xs font-semibold text-red-700" role="alert">
                {logoError}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="store-name"
            className="mb-1 block text-xs font-bold text-[var(--color-ink)]"
          >
            اسم المحل <span className="text-red-600">*</span>
          </label>
          <input
            id="store-name"
            type="text"
            value={draft.storeName}
            onChange={(e) => updateField('storeName', e.target.value)}
            placeholder="بقالة أبو حبيبة"
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-start justify-between gap-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] p-3.5">
          <div className="min-w-0">
            <span className="block text-xs font-bold text-[var(--color-ink)]">
              إظهار اسم المحل بجانب الشعار في الهيدر
            </span>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-ink-muted)]">
              لو أوقفت الخيار مع وجود شعار، سيظهر الشعار فقط في أعلى التطبيق (ويظهر الاسم تلقائياً إذا لم يُرفع شعار).
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(draft.showStoreNameInHeader)}
            aria-label="إظهار اسم المحل بجانب الشعار في الهيدر"
            onClick={() => updateField('showStoreNameInHeader', !draft.showStoreNameInHeader)}
            className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              draft.showStoreNameInHeader ? 'bg-[var(--color-brand)]' : 'bg-[#bcc5bf]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                draft.showStoreNameInHeader ? '-translate-x-1' : '-translate-x-6'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Contact & Location */}
      <section className="space-y-4 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-extrabold text-[var(--color-ink)]">التواصل وموقع المحل</h2>
          <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
            يُستخدم رقم الواتساب للطلبات وزر الشكاوى والاقتراحات داخل «المزيد».
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="store-whatsapp"
              className="mb-1 block text-xs font-bold text-[var(--color-ink)]"
            >
              رقم الواتساب <span className="text-red-600">*</span>
            </label>
            <input
              id="store-whatsapp"
              type="text"
              inputMode="tel"
              dir="ltr"
              value={draft.whatsappNumber}
              onChange={(e) => updateField('whatsappNumber', e.target.value)}
              placeholder="2010xxxxxxxx"
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-start font-mono text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-[var(--color-ink-muted)]">
              يقبل <span dir="ltr" className="font-mono">010...</span> أو{' '}
              <span dir="ltr" className="font-mono">2010...</span>
              {normalizedPreview ? (
                <>
                  {' '}— الرابط:{' '}
                  <span dir="ltr" className="font-mono font-semibold text-[var(--color-brand)]">
                    wa.me/{normalizedPreview}
                  </span>
                </>
              ) : null}
            </p>
          </div>

          <div>
            <label
              htmlFor="store-phone"
              className="mb-1 block text-xs font-bold text-[var(--color-ink)]"
            >
              رقم هاتف للاتصال (اختياري)
            </label>
            <input
              id="store-phone"
              type="text"
              inputMode="tel"
              dir="ltr"
              value={draft.phoneNumber}
              onChange={(e) => updateField('phoneNumber', e.target.value)}
              placeholder="010xxxxxxxx"
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-start font-mono text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="store-hours"
            className="mb-1 block text-xs font-bold text-[var(--color-ink)]"
          >
            مواعيد العمل
          </label>
          <input
            id="store-hours"
            type="text"
            value={draft.openingHours}
            onChange={(e) => updateField('openingHours', e.target.value)}
            placeholder="يومياً من 8 صباحاً حتى 12 منتصف الليل"
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="store-address"
            className="mb-1 block text-xs font-bold text-[var(--color-ink)]"
          >
            عنوان الاستلام
          </label>
          <input
            id="store-address"
            type="text"
            value={draft.address}
            onChange={(e) => updateField('address', e.target.value)}
            placeholder="شارع السوق الرئيسي، بجوار المسجد"
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="store-maps-url"
            className="mb-1 block text-xs font-bold text-[var(--color-ink)]"
          >
            رابط موقع المحل على خرائط جوجل (اختياري)
          </label>
          <input
            id="store-maps-url"
            type="url"
            dir="ltr"
            value={draft.mapsUrl}
            onChange={(e) => updateField('mapsUrl', e.target.value)}
            placeholder="https://maps.google.com/..."
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-start text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-[var(--color-ink-muted)]">
            يظهر زر «موقع المحل على الخريطة» في صفحة «المزيد» فقط عند إضافة الرابط.
          </p>
        </div>
      </section>

      {/* About / Pickup Note & Complaints Prefix */}
      <section className="space-y-4 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4 sm:p-5">
        <div>
          <label
            htmlFor="store-pickup-note"
            className="mb-1 block text-xs font-bold text-[var(--color-ink)]"
          >
            نبذة عن المحل / تعليمات الاستلام (تظهر في «المزيد»)
          </label>
          <textarea
            id="store-pickup-note"
            rows={2}
            value={draft.pickupNote}
            onChange={(e) => updateField('pickupNote', e.target.value)}
            placeholder="استلام من المحل فقط — جهّز طلبك وأرسله على واتساب..."
            className="w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="store-complaints-intro"
            className="mb-1 block text-xs font-bold text-[var(--color-ink)]"
          >
            بداية رسالة الشكاوى والاقتراحات عبر واتساب
          </label>
          <input
            id="store-complaints-intro"
            type="text"
            value={draft.complaintsIntro}
            onChange={(e) => updateField('complaintsIntro', e.target.value)}
            placeholder="مرحباً، لدي استفسار أو اقتراح:"
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
          />
        </div>
      </section>

      {formError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700" role="alert">
          {formError}
        </p>
      )}

      {/* Save / Reset Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="submit"
          disabled={isCompressingLogo}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--color-brand)] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>حفظ التغييرات</span>
        </button>

        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetConfirmed}
              className="min-h-[40px] rounded-lg bg-red-600 px-3 text-xs font-semibold text-white"
            >
              تأكيد إعادة الضبط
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
            <span>إعادة ضبط البيانات الافتراضية</span>
          </button>
        )}
      </div>
    </form>
  );
}

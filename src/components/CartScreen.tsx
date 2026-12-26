import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
} from 'lucide-react';
import { STORE_CONFIG } from '../config';
import { catalogService } from '../services/catalogService';
import type {
  CartItem,
  ElectronicPaymentKey,
  OrderDetails,
  PaymentMethodKey,
  StoreSettings,
} from '../types/store';
import { copyTextSafely } from '../utils/clipboard';
import { calculateCartSummary, formatPrice } from '../utils/pricing';
import { buildWhatsAppMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import { InlinePaymentCard } from './InlinePaymentCard';
import { ProductImage } from './ProductImage';

interface CartScreenProps {
  items: CartItem[];
  orderCode: string;
  storeSettings: StoreSettings;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onUpdateNote: (cartKey: string, note: string) => void;
  onClearCart: () => void;
  onOrderSubmitted: (items: CartItem[]) => void;
  onCountOrder: (items: CartItem[], orderCode: string) => void;
  onBackToCatalog: () => void;
}

export function CartScreen({
  items,
  orderCode,
  storeSettings,
  onUpdateQty,
  onRemoveItem,
  onUpdateNote,
  onClearCart,
  onOrderSubmitted,
  onCountOrder,
  onBackToCatalog,
}: CartScreenProps) {
  const paymentSettings = storeSettings.paymentMethods;
  const storeInfo = storeSettings.storeInfo;
  const isStoreOpen = storeInfo.isOpen;

  const [order, setOrder] = useState<OrderDetails>(() => ({
    customerName: catalogService.loadCustomerName(),
    pickupTime: '',
    customPickupTime: '',
    paymentMethod: '',
    paymentAccountId: '',
    extraItemsNote: '',
    orderCode,
  }));
  const [showPreview, setShowPreview] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [orderCopied, setOrderCopied] = useState(false);

  // Sync customer name to localStorage so returning customers stay pre-filled
  useEffect(() => {
    catalogService.saveCustomerName(order.customerName);
  }, [order.customerName]);

  const enabledVodafoneAccounts = useMemo(
    () => paymentSettings.vodafoneCash.accounts.filter((acc) => acc.enabled),
    [paymentSettings.vodafoneCash.accounts],
  );
  const enabledInstaPayAccounts = useMemo(
    () => paymentSettings.instapay.accounts.filter((acc) => acc.enabled),
    [paymentSettings.instapay.accounts],
  );

  const enabledPaymentMethods = useMemo(() => {
    const list: Array<{ key: PaymentMethodKey; label: string }> = [];
    if (paymentSettings.cash.enabled) {
      list.push({ key: 'cash', label: paymentSettings.cash.label });
    }
    if (paymentSettings.vodafoneCash.enabled && enabledVodafoneAccounts.length > 0) {
      list.push({ key: 'vodafoneCash', label: paymentSettings.vodafoneCash.label });
    }
    if (paymentSettings.instapay.enabled && enabledInstaPayAccounts.length > 0) {
      list.push({ key: 'instapay', label: paymentSettings.instapay.label });
    }
    return list;
  }, [paymentSettings, enabledVodafoneAccounts.length, enabledInstaPayAccounts.length]);

  const activePaymentMethod = useMemo(() => {
    if (!order.paymentMethod) return '';
    return enabledPaymentMethods.some((m) => m.key === order.paymentMethod)
      ? order.paymentMethod
      : '';
  }, [order.paymentMethod, enabledPaymentMethods]);

  const selectedElectronicKey: ElectronicPaymentKey | null =
    activePaymentMethod && activePaymentMethod !== 'cash'
      ? activePaymentMethod
      : null;

  const activeElectronicAccounts = useMemo(() => {
    if (selectedElectronicKey === 'vodafoneCash') return enabledVodafoneAccounts;
    if (selectedElectronicKey === 'instapay') return enabledInstaPayAccounts;
    return [];
  }, [selectedElectronicKey, enabledVodafoneAccounts, enabledInstaPayAccounts]);

  const resolvedAccountId = useMemo(() => {
    if (!selectedElectronicKey || activeElectronicAccounts.length === 0) return '';
    if (activeElectronicAccounts.some((acc) => acc.id === order.paymentAccountId)) {
      return order.paymentAccountId;
    }
    return activeElectronicAccounts[0].id;
  }, [selectedElectronicKey, activeElectronicAccounts, order.paymentAccountId]);

  const effectivePickupTime = useMemo(() => {
    if (!isStoreOpen && (order.pickupTime === 'خلال 30 دقيقة' || order.pickupTime === 'خلال ساعة')) {
      return 'عند إعادة فتح المحل';
    }
    return order.pickupTime;
  }, [isStoreOpen, order.pickupTime]);

  const effectiveOrder = useMemo<OrderDetails>(
    () => ({
      ...order,
      pickupTime: effectivePickupTime,
      paymentMethod: activePaymentMethod,
      paymentAccountId: resolvedAccountId,
      orderCode,
    }),
    [order, effectivePickupTime, activePaymentMethod, resolvedAccountId, orderCode],
  );

  async function handleCopyOrder() {
    if (!canSubmit) return;
    onCountOrder(items, orderCode);
    const ok = await copyTextSafely(messagePreview);
    if (ok) {
      setOrderCopied(true);
      window.setTimeout(() => setOrderCopied(false), 2400);
    }
  }

  function handleSubmitOrder() {
    if (!canSubmit) return;
    onCountOrder(items, orderCode);
    setOrder((prev) => ({ ...prev, extraItemsNote: '' }));
    onOrderSubmitted(items);
  }

  const summary = useMemo(() => calculateCartSummary(items), [items]);

  const isNameValid = effectiveOrder.customerName.trim().length > 0;
  const isPickupTimeValid =
    effectiveOrder.pickupTime !== '' &&
    (effectiveOrder.pickupTime !== 'وقت محدد' ||
      effectiveOrder.customPickupTime.trim().length > 0);
  const isPaymentValid = effectiveOrder.paymentMethod !== '';
  const canSubmit = items.length > 0 && isNameValid && isPickupTimeValid && isPaymentValid;

  const whatsappUrl = useMemo(
    () => (canSubmit ? buildWhatsAppUrl(items, effectiveOrder, storeSettings) : '#'),
    [canSubmit, items, effectiveOrder, storeSettings],
  );

  const messagePreview = useMemo(
    () => (items.length > 0 ? buildWhatsAppMessage(items, effectiveOrder, storeSettings) : ''),
    [items, effectiveOrder, storeSettings],
  );

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <section className="flex flex-col items-center rounded-2xl border border-[var(--color-border-subtle)] bg-white px-6 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)]">
            <ShoppingBag className="h-7 w-7 stroke-[1.6]" />
          </span>
          <h1 className="mt-4 font-display text-xl font-bold text-[var(--color-ink)]">
            السلة فارغة حالياً
          </h1>
          <p className="mt-1.5 max-w-xs text-sm text-[var(--color-ink-muted)]">
            اختر المنتجات التي تحتاجها من القائمة ثم أرسل طلبك عبر واتساب للاستلام من المحل.
          </p>
          <button
            type="button"
            onClick={onBackToCatalog}
            className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[var(--color-brand)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-hover)]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>تصفح المنتجات</span>
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 pb-12 pt-5 sm:px-6 sm:pt-7">
      {/* Screen Top Bar */}
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--color-border-subtle)] bg-white px-3 text-sm font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>المنتجات</span>
          </button>
          <h1 className="font-display text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">
            السلة وتأكيد الطلب
          </h1>
        </div>

        {confirmClear ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClearCart();
                setConfirmClear(false);
              }}
              className="min-h-[38px] rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
            >
              تأكيد الإفراغ
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="min-h-[38px] rounded-lg border border-[var(--color-border-subtle)] bg-white px-3 text-xs font-semibold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
            >
              إلغاء
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-[38px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
          >
            إفراغ السلة
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Cart Items List */}
        <section className="space-y-3 lg:col-span-7" aria-label="الأصناف في السلة">
          {items.map((item) => {
            const lineTotal = Math.round(item.unitPrice * item.quantity * 100) / 100;
            return (
              <article
                key={item.key}
                className="rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4"
              >
                <div className="flex gap-3.5">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#f8f9f8] p-1">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.name}
                      category={item.category}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-[15px] font-semibold leading-snug text-[var(--color-ink)]">
                          <span>{item.name}</span>
                          {item.size && (
                            <span className="ms-1 text-xs font-medium text-[var(--color-ink-muted)]">
                              · {item.size}
                            </span>
                          )}
                        </h2>
                        <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                          <span>{item.unit}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>
                            {item.pricingType === 'weight'
                              ? 'بالوزن (سعر تقريبي)'
                              : `${formatPrice(item.unitPrice)} للوحدة`}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-red-50 hover:text-red-700"
                        aria-label={`حذف ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center overflow-hidden rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, 1)}
                          className="flex h-10 w-10 items-center justify-center text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
                          aria-label={`زيادة كمية ${item.name}`}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                        <span className="min-w-[2.25rem] text-center tabular-nums text-sm font-bold text-[var(--color-ink)]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          className="flex h-10 w-10 items-center justify-center text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
                          aria-label={`تقليل كمية ${item.name}`}
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="text-end">
                        <p className="tabular-nums text-[15px] font-bold text-[var(--color-ink)]">
                          {item.pricingType === 'weight'
                            ? `~ ${formatPrice(lineTotal)}`
                            : formatPrice(lineTotal)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Per-item replacement / note */}
                <div className="mt-3">
                  <label
                    htmlFor={`note-${item.key}`}
                    className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]"
                  >
                    بديل أو ملاحظة لو خلص
                  </label>
                  <input
                    id={`note-${item.key}`}
                    type="text"
                    value={item.note}
                    onChange={(e) => onUpdateNote(item.key, e.target.value)}
                    placeholder="مثال: لو مش موجود هات أي نوع قريب"
                    className="min-h-[42px] w-full rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/80 focus:border-[var(--color-brand)] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/15"
                  />
                </div>
              </article>
            );
          })}
        </section>

        {/* Checkout & WhatsApp Summary */}
        <section
          className="space-y-4 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-5 lg:sticky lg:top-20 lg:col-span-5"
          aria-label="بيانات الاستلام وإرسال الطلب"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-brand)]">
              <Store className="h-4 w-4 shrink-0" />
              <span>استلام من المحل فقط</span>
            </div>
            <span
              dir="ltr"
              className="rounded-lg bg-[var(--color-canvas)] px-2 py-0.5 font-mono text-xs font-extrabold text-[var(--color-ink)]"
              title="رقم مرجع الطلب"
            >
              #{orderCode}
            </span>
          </div>

          {!isStoreOpen && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50 p-3 text-xs font-semibold leading-relaxed text-amber-950"
            >
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <p>
                {storeInfo.closedMessage.trim() ||
                  'المحل مغلق مؤقتاً الآن — يمكنك إرسال طلبك وسيتم تجهيزه فور إعادة الفتح'}
              </p>
            </div>
          )}

          {/* Required Fields */}
          <div className="space-y-4">
            {/* Customer Name */}
            <div>
              <label
                htmlFor="customer-name"
                className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]"
              >
                الاسم <span className="text-red-600">*</span>
              </label>
              <input
                id="customer-name"
                type="text"
                required
                value={order.customerName}
                onChange={(e) =>
                  setOrder((prev) => ({ ...prev, customerName: e.target.value }))
                }
                placeholder="اكتب اسمك عشان نجهزلك الطلب"
                className="min-h-[46px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/80 focus:border-[var(--color-brand)] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/15"
              />
            </div>

            {/* Pickup Time */}
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-[var(--color-ink)]">
                وقت الاستلام <span className="text-red-600">*</span>
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {STORE_CONFIG.pickupTimeOptions.map((option) => {
                  const isImmediateOption =
                    option === 'خلال 30 دقيقة' || option === 'خلال ساعة';
                  const isDisabled =
                    (!isStoreOpen && isImmediateOption) ||
                    (isStoreOpen && option === 'عند إعادة فتح المحل');
                  if (isStoreOpen && option === 'عند إعادة فتح المحل') {
                    return null;
                  }
                  const selected = effectiveOrder.pickupTime === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={isDisabled}
                      onClick={() =>
                        setOrder((prev) => ({
                          ...prev,
                          pickupTime: option,
                        }))
                      }
                      aria-pressed={selected}
                      className={`min-h-[44px] rounded-xl px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                        isDisabled
                          ? 'cursor-not-allowed border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]/60 text-[var(--color-ink-muted)]/60 line-through'
                          : selected
                            ? 'border border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand-ink)]'
                            : 'border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>

              {order.pickupTime === 'وقت محدد' && (
                <div className="mt-2.5">
                  <label
                    htmlFor="custom-pickup-time"
                    className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]"
                  >
                    اكتب الوقت المناسب للاستلام
                  </label>
                  <input
                    id="custom-pickup-time"
                    type="text"
                    value={order.customPickupTime}
                    onChange={(e) =>
                      setOrder((prev) => ({
                        ...prev,
                        customPickupTime: e.target.value,
                      }))
                    }
                    placeholder="مثال: الساعة 7 مساءً"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/80 focus:border-[var(--color-brand)] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/15"
                  />
                </div>
              )}
            </fieldset>

            {/* Payment Method Selector + Inline Electronic Transfer Card */}
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-[var(--color-ink)]">
                طريقة الدفع <span className="text-red-600">*</span>
              </legend>

              {enabledPaymentMethods.length === 0 ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                  لا توجد طرق دفع مفعّلة حالياً. يمكن تفعيلها من إعدادات الأدمن.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {enabledPaymentMethods.map(({ key, label }) => {
                    const selected = activePaymentMethod === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          const nextAccounts =
                            key === 'vodafoneCash'
                              ? enabledVodafoneAccounts
                              : key === 'instapay'
                                ? enabledInstaPayAccounts
                                : [];
                          setOrder((prev) => ({
                            ...prev,
                            paymentMethod: key,
                            paymentAccountId: nextAccounts[0]?.id ?? '',
                          }));
                        }}
                        aria-pressed={selected}
                        className={`min-h-[46px] rounded-xl px-2 text-xs font-bold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                          selected
                            ? 'border border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand-ink)]'
                            : 'border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Inline Payment Card (hidden when Cash is selected) */}
              {selectedElectronicKey && activeElectronicAccounts.length > 0 && (
                <InlinePaymentCard
                  methodKey={selectedElectronicKey}
                  label={paymentSettings[selectedElectronicKey].label}
                  accentColor={paymentSettings[selectedElectronicKey].accentColor}
                  accounts={activeElectronicAccounts}
                  selectedAccountId={resolvedAccountId}
                  onSelectAccount={(accountId) =>
                    setOrder((prev) => ({ ...prev, paymentAccountId: accountId }))
                  }
                  hideEmptyQrSlots={paymentSettings.hideEmptyQrSlots}
                  transferNote={paymentSettings.transferNote}
                />
              )}
            </fieldset>
            {/* Unlisted Extra Items Note */}
            <div>
              <label
                htmlFor="extra-items-note"
                className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]"
              >
                عايز حاجة تانية مش موجودة في القائمة؟ اكتبها هنا
              </label>
              <textarea
                id="extra-items-note"
                rows={2}
                value={order.extraItemsNote}
                onChange={(e) =>
                  setOrder((prev) => ({ ...prev, extraItemsNote: e.target.value }))
                }
                placeholder="مثال: عيش بلدي، ربع كيلو فلفل أخضر، كيس ملح..."
                className="w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/80 focus:border-[var(--color-brand)] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/15"
              />
            </div>
          </div>

          {/* Price Summary */}
          <div className="space-y-2 border-t border-[var(--color-border-subtle)] pt-4">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="text-[var(--color-ink-muted)]">عدد الأصناف</span>
              <span className="tabular-nums font-semibold text-[var(--color-ink)]">
                {summary.totalCount}
              </span>
            </div>

            {summary.hasWeightItems && (
              <div className="flex items-baseline justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
                <span>قيمة تقريبية لأصناف الوزن</span>
                <span className="tabular-nums font-medium">
                  ~ {formatPrice(summary.weightEstimateTotal)}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[var(--color-border-subtle)] pt-3">
              <span className="text-base font-bold text-[var(--color-ink)]">
                الإجمالي الثابت
              </span>
              <span className="tabular-nums text-lg font-extrabold text-[var(--color-brand)]">
                {formatPrice(summary.fixedTotal)}
                {summary.hasWeightItems && (
                  <span className="ms-1.5 text-xs font-semibold text-[var(--color-ink-muted)]">
                    (+ أصناف بالوزن)
                  </span>
                )}
              </span>
            </div>

            {summary.hasWeightItems && (
              <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                الأصناف المباعة بالوزن يُحدد سعرها النهائي بدقة بعد الوزن في المحل عند الاستلام.
              </p>
            )}
          </div>

          {/* Submit & Copy Order CTAs */}
          <div className="space-y-2">
            {canSubmit ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleSubmitOrder}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-brand)] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-brand-hover)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
              >
                <MessageCircle className="h-5 w-5 shrink-0" />
                <span>إرسال الطلب على واتساب</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="flex min-h-[52px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-[var(--color-surface-muted)] px-5 text-sm font-bold text-[var(--color-ink-muted)]"
              >
                <MessageCircle className="h-5 w-5 shrink-0" />
                <span>إرسال الطلب على واتساب</span>
              </button>
            )}

            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => void handleCopyOrder()}
              className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                !canSubmit
                  ? 'cursor-not-allowed border-[var(--color-border-subtle)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)]/60'
                  : orderCopied
                    ? 'border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand-ink)]'
                    : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:bg-[var(--color-canvas)]'
              }`}
            >
              {orderCopied ? (
                <>
                  <Check className="h-4 w-4 stroke-[2.5]" />
                  <span>تم نسخ الطلب ✓</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>نسخ نص الطلب</span>
                </>
              )}
            </button>
          </div>

          {!canSubmit && (
            <p className="text-center text-xs text-[var(--color-ink-muted)]">
              أكمل الاسم ووقت الاستلام وطريقة الدفع لتفعيل زر الإرسال.
            </p>
          )}

          {/* Optional Message Preview */}
          <div className="border-t border-[var(--color-border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="flex min-h-[38px] w-full items-center justify-between text-xs font-semibold text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
            >
              <span>معاينة رسالة واتساب</span>
              {showPreview ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {showPreview && (
              <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--color-canvas)] p-3 font-sans text-xs leading-relaxed text-[var(--color-ink)]">
                {messagePreview}
              </pre>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

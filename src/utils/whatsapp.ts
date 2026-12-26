import { getAccountDisplayLabel, getPaymentMethodLabel } from '../services/settingsService';
import type {
  CartItem,
  OrderDetails,
  StoreInfo,
  StoreSettings,
} from '../types/store';
import { calculateCartSummary, formatPrice } from './pricing';
import { normalizeWhatsAppNumber } from './url';

export function resolvePickupTimeLabel(order: OrderDetails): string {
  if (order.pickupTime === 'وقت محدد') {
    return order.customPickupTime.trim();
  }
  return order.pickupTime;
}

function resolvePaymentSummaryLine(order: OrderDetails, storeSettings: StoreSettings): string {
  const baseLabel = getPaymentMethodLabel(order.paymentMethod, storeSettings.paymentMethods);
  if (!order.paymentMethod || order.paymentMethod === 'cash') {
    return baseLabel;
  }

  const enabledAccounts = storeSettings.paymentMethods[order.paymentMethod].accounts.filter(
    (acc) => acc.enabled,
  );
  if (enabledAccounts.length <= 1) {
    return baseLabel;
  }

  const idx = enabledAccounts.findIndex((acc) => acc.id === order.paymentAccountId);
  const resolvedIdx = idx >= 0 ? idx : 0;
  const selectedAccount = enabledAccounts[resolvedIdx];
  const accountLabel = getAccountDisplayLabel(
    order.paymentMethod,
    selectedAccount,
    resolvedIdx,
    true,
  );
  return `${baseLabel} (${accountLabel})`;
}

export function buildWhatsAppMessage(
  items: CartItem[],
  order: OrderDetails,
  storeSettings: StoreSettings,
): string {
  const { fixedTotal, hasWeightItems } = calculateCartSummary(items);
  const pickupLabel = resolvePickupTimeLabel(order);
  const paymentLabel = resolvePaymentSummaryLine(order, storeSettings);
  const isElectronic = Boolean(order.paymentMethod && order.paymentMethod !== 'cash');

  const codePart = order.orderCode.trim() ? ` #${order.orderCode.trim()}` : '';
  const lines: string[] = [
    `طلب استلام من المحل${codePart} - ${storeSettings.storeInfo.storeName}`,
    `الاسم: ${order.customerName.trim()}`,
    `وقت الاستلام: ${pickupLabel}`,
    `طريقة الدفع: ${paymentLabel}`,
  ];

  if (isElectronic) {
    lines.push(
      'ملاحظة الدفع: سأقوم بالتحويل وإرسال صورة الإيصال بعد تأكيد التوفر والإجمالي النهائي.',
    );
  }

  lines.push('');

  for (const item of items) {
    const lineAmount = Math.round(item.unitPrice * item.quantity * 100) / 100;
    const priceText =
      item.pricingType === 'weight'
        ? `سعر تقريبي ${formatPrice(lineAmount)}`
        : formatPrice(lineAmount);
    const sizeLabel = item.size ? ` - ${item.size}` : '';

    lines.push(`- ${item.name}${sizeLabel} (${item.unit}) × ${item.quantity} — ${priceText}`);

    const cleanNote = item.note.trim();
    if (cleanNote) {
      lines.push(`  البديل: ${cleanNote}`);
    }
  }

  const extraNote = order.extraItemsNote.trim();
  if (extraNote) {
    lines.push('');
    lines.push(`طلبات إضافية: ${extraNote}`);
  }

  lines.push('');
  const weightSuffix = hasWeightItems ? ' (+ أصناف بالوزن)' : '';
  lines.push(`الإجمالي الثابت: ${formatPrice(fixedTotal)}${weightSuffix}`);

  return lines.join('\n');
}

export function buildWhatsAppUrl(
  items: CartItem[],
  order: OrderDetails,
  storeSettings: StoreSettings,
): string {
  const message = buildWhatsAppMessage(items, order, storeSettings);
  const cleanPhone = normalizeWhatsAppNumber(storeSettings.storeInfo.whatsappNumber);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function buildFeedbackWhatsAppUrl(storeInfo: StoreInfo): string {
  const cleanPhone = normalizeWhatsAppNumber(storeInfo.whatsappNumber);
  const intro = storeInfo.complaintsIntro.trim()
    ? storeInfo.complaintsIntro.trim()
    : `مرحباً ${storeInfo.storeName}، لدي استفسار أو اقتراح:`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(intro)}`;
}

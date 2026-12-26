import { STORE_CONFIG } from '../config';
import type { CartItem, Product } from '../types/store';

export function getUnitMultiplier(product: Product, unit: string): number {
  if (product.unitMultipliers && unit in product.unitMultipliers) {
    return product.unitMultipliers[unit];
  }
  if (product.pricingType === 'weight') {
    if (unit.includes('250')) return 0.25;
    if (unit.includes('500')) return 0.5;
    if (unit.includes('100')) return 0.1;
    return 1;
  }
  return 1;
}

export function getUnitPrice(product: Product, unit: string): number {
  const raw = product.price * getUnitMultiplier(product, unit);
  return Math.round(raw * 100) / 100;
}

export function formatPrice(value: number): string {
  const formatted = Number.isInteger(value) ? value.toString() : value.toFixed(2).replace(/\.00$/, '');
  return `${formatted} ${STORE_CONFIG.currency}`;
}

export function calculateCartSummary(items: CartItem[]) {
  let fixedTotal = 0;
  let totalCount = 0;
  let hasWeightItems = false;
  let weightEstimateTotal = 0;

  for (const item of items) {
    totalCount += item.quantity;
    const lineTotal = item.unitPrice * item.quantity;
    if (item.pricingType === 'weight') {
      hasWeightItems = true;
      weightEstimateTotal += lineTotal;
    } else {
      fixedTotal += lineTotal;
    }
  }

  return {
    fixedTotal: Math.round(fixedTotal * 100) / 100,
    weightEstimateTotal: Math.round(weightEstimateTotal * 100) / 100,
    hasWeightItems,
    totalCount,
  };
}

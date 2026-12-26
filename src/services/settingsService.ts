import { STORE_CONFIG } from '../config';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ElectronicPaymentKey,
  InstaPayAccount,
  PaymentMethodKey,
  PaymentSettings,
  StoreInfo,
  StoreSettings,
  WalletAccount,
} from '../types/store';
import { sanitizeExternalUrl, sanitizeImageUrl } from '../utils/url';

export const ELECTRONIC_PAYMENT_KEYS: ElectronicPaymentKey[] = ['vodafoneCash', 'instapay'];

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function createAccountId(prefix: 'vf' | 'ip'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getDefaultStoreInfo(): StoreInfo {
  return { ...STORE_CONFIG.storeInfo };
}

export function getDefaultPaymentSettings(): PaymentSettings {
  const src = STORE_CONFIG.paymentMethods;
  return {
    hideEmptyQrSlots: src.hideEmptyQrSlots,
    transferNote: src.transferNote,
    cash: { ...src.cash },
    vodafoneCash: {
      enabled: src.vodafoneCash.enabled,
      label: src.vodafoneCash.label,
      accentColor: src.vodafoneCash.accentColor,
      accounts: src.vodafoneCash.accounts.map((acc) => ({ ...acc })),
    },
    instapay: {
      enabled: src.instapay.enabled,
      label: src.instapay.label,
      accentColor: src.instapay.accentColor,
      accounts: src.instapay.accounts.map((acc) => ({ ...acc })),
    },
  };
}

export function getDefaultStoreSettings(): StoreSettings {
  return {
    storeInfo: getDefaultStoreInfo(),
    paymentMethods: getDefaultPaymentSettings(),
  };
}

function mergeStoreInfo(raw: unknown): StoreInfo {
  const defaults = getDefaultStoreInfo();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  const cleanLogo =
    typeof obj.logoUrl === 'string' ? sanitizeImageUrl(obj.logoUrl) ?? '' : defaults.logoUrl;
  const cleanMaps =
    typeof obj.mapsUrl === 'string' ? sanitizeExternalUrl(obj.mapsUrl) ?? '' : defaults.mapsUrl;

  return {
    storeName:
      typeof obj.storeName === 'string' && obj.storeName.trim()
        ? obj.storeName.trim()
        : defaults.storeName,
    logoUrl: cleanLogo,
    showStoreNameInHeader:
      typeof obj.showStoreNameInHeader === 'boolean'
        ? obj.showStoreNameInHeader
        : defaults.showStoreNameInHeader,
    whatsappNumber:
      typeof obj.whatsappNumber === 'string' ? obj.whatsappNumber.trim() : defaults.whatsappNumber,
    phoneNumber:
      typeof obj.phoneNumber === 'string' ? obj.phoneNumber.trim() : defaults.phoneNumber,
    openingHours:
      typeof obj.openingHours === 'string' ? obj.openingHours.trim() : defaults.openingHours,
    address: typeof obj.address === 'string' ? obj.address.trim() : defaults.address,
    mapsUrl: cleanMaps,
    pickupNote: typeof obj.pickupNote === 'string' ? obj.pickupNote.trim() : defaults.pickupNote,
    complaintsIntro:
      typeof obj.complaintsIntro === 'string'
        ? obj.complaintsIntro.trim()
        : defaults.complaintsIntro,
    isOpen: typeof obj.isOpen === 'boolean' ? obj.isOpen : defaults.isOpen,
    closedMessage:
      typeof obj.closedMessage === 'string' && obj.closedMessage.trim()
        ? obj.closedMessage.trim()
        : defaults.closedMessage,
    announcementText:
      typeof obj.announcementText === 'string'
        ? obj.announcementText.trim()
        : defaults.announcementText,
  };
}

function sanitizeWalletAccount(raw: unknown, fallbackIndex: number): WalletAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const id =
    typeof rec.id === 'string' && rec.id.trim()
      ? rec.id.trim()
      : `vf-migrated-${fallbackIndex + 1}`;
  return {
    id,
    label: typeof rec.label === 'string' ? rec.label.trim() : '',
    enabled: typeof rec.enabled === 'boolean' ? rec.enabled : true,
    number: typeof rec.number === 'string' ? rec.number.trim() : '',
    accountName: typeof rec.accountName === 'string' ? rec.accountName.trim() : '',
    qrImageUrl:
      typeof rec.qrImageUrl === 'string' ? sanitizeImageUrl(rec.qrImageUrl) ?? '' : '',
  };
}

function sanitizeInstaPayAccount(raw: unknown, fallbackIndex: number): InstaPayAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const id =
    typeof rec.id === 'string' && rec.id.trim()
      ? rec.id.trim()
      : `ip-migrated-${fallbackIndex + 1}`;
  const explicitPhone = typeof rec.phoneNumber === 'string' ? rec.phoneNumber.trim() : '';
  const legacyNumber = typeof rec.number === 'string' ? rec.number.trim() : '';
  return {
    id,
    label: typeof rec.label === 'string' ? rec.label.trim() : '',
    enabled: typeof rec.enabled === 'boolean' ? rec.enabled : true,
    handle: typeof rec.handle === 'string' ? rec.handle.trim() : '',
    phoneNumber: explicitPhone || legacyNumber,
    accountName: typeof rec.accountName === 'string' ? rec.accountName.trim() : '',
    qrImageUrl:
      typeof rec.qrImageUrl === 'string' ? sanitizeImageUrl(rec.qrImageUrl) ?? '' : '',
  };
}

function mergePaymentSettings(raw: unknown): PaymentSettings {
  const defaults = getDefaultPaymentSettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  // Support migrating legacy showEmptyQrPlaceholder -> hideEmptyQrSlots
  const hideEmptyQrSlots =
    typeof obj.hideEmptyQrSlots === 'boolean'
      ? obj.hideEmptyQrSlots
      : typeof obj.showEmptyQrPlaceholder === 'boolean'
        ? !obj.showEmptyQrPlaceholder
        : defaults.hideEmptyQrSlots;

  const cashRaw =
    obj.cash && typeof obj.cash === 'object' ? (obj.cash as Record<string, unknown>) : null;

  // Vodafone Cash: support new multi-account array OR migrate old single-object shape
  let vodafoneCash = defaults.vodafoneCash;
  if (obj.vodafoneCash && typeof obj.vodafoneCash === 'object') {
    const rec = obj.vodafoneCash as Record<string, unknown>;
    const enabled = typeof rec.enabled === 'boolean' ? rec.enabled : defaults.vodafoneCash.enabled;
    const label =
      typeof rec.label === 'string' && rec.label.trim()
        ? rec.label.trim()
        : defaults.vodafoneCash.label;

    let accounts: WalletAccount[];
    if (Array.isArray(rec.accounts)) {
      accounts = rec.accounts
        .map((entry, idx) => sanitizeWalletAccount(entry, idx))
        .filter((x): x is WalletAccount => x !== null);
    } else {
      // Legacy single-object migration
      const migrated = sanitizeWalletAccount(
        {
          id: 'vf-primary',
          label: 'الرقم الأساسي',
          enabled: true,
          number: rec.number,
          accountName: rec.accountName,
          qrImageUrl: rec.qrImageUrl,
        },
        0,
      );
      accounts = migrated ? [migrated] : defaults.vodafoneCash.accounts;
    }

    vodafoneCash = {
      enabled,
      label,
      accentColor: defaults.vodafoneCash.accentColor,
      accounts,
    };
  }

  // InstaPay: support new multi-account array OR migrate old single-object shape (also supports legacy camelCase instaPay)
  let instapay = defaults.instapay;
  const rawInstapay = obj.instapay ?? obj.instaPay;
  if (rawInstapay && typeof rawInstapay === 'object') {
    const rec = rawInstapay as Record<string, unknown>;
    const enabled = typeof rec.enabled === 'boolean' ? rec.enabled : defaults.instapay.enabled;
    const label =
      typeof rec.label === 'string' && rec.label.trim()
        ? rec.label.trim()
        : defaults.instapay.label;

    let accounts: InstaPayAccount[];
    if (Array.isArray(rec.accounts)) {
      accounts = rec.accounts
        .map((entry, idx) => sanitizeInstaPayAccount(entry, idx))
        .filter((x): x is InstaPayAccount => x !== null);
    } else {
      // Legacy single-object migration
      const migrated = sanitizeInstaPayAccount(
        {
          id: 'ip-primary',
          label: 'الحساب الأساسي',
          enabled: true,
          handle: rec.handle,
          phoneNumber: rec.phoneNumber ?? rec.number,
          accountName: rec.accountName,
          qrImageUrl: rec.qrImageUrl,
        },
        0,
      );
      accounts = migrated ? [migrated] : defaults.instapay.accounts;
    }

    instapay = {
      enabled,
      label,
      accentColor: defaults.instapay.accentColor,
      accounts,
    };
  }

  // Notice: any leftover orangeCash / etisalatCash / wePay keys are intentionally ignored & stripped
  return {
    hideEmptyQrSlots,
    transferNote:
      typeof obj.transferNote === 'string' ? obj.transferNote.trim() : defaults.transferNote,
    cash: {
      enabled:
        cashRaw && typeof cashRaw.enabled === 'boolean'
          ? cashRaw.enabled
          : defaults.cash.enabled,
      label:
        cashRaw && typeof cashRaw.label === 'string' && cashRaw.label.trim()
          ? cashRaw.label.trim()
          : defaults.cash.label,
    },
    vodafoneCash,
    instapay,
  };
}

function mergeStoreSettings(raw: unknown): StoreSettings {
  if (!raw || typeof raw !== 'object') return getDefaultStoreSettings();
  const obj = raw as Record<string, unknown>;
  return {
    storeInfo: mergeStoreInfo(obj.storeInfo),
    paymentMethods: mergePaymentSettings(obj.paymentMethods),
  };
}

export function getPaymentMethodLabel(
  key: PaymentMethodKey | '',
  settings: PaymentSettings,
): string {
  if (!key) return '';
  if (key === 'cash') return settings.cash.label;
  return settings[key]?.label ?? '';
}

export function getAccountDisplayLabel(
  methodKey: ElectronicPaymentKey,
  account: WalletAccount | InstaPayAccount,
  index: number,
  includeHandleOrDigits = false,
): string {
  const custom = account.label.trim();
  if (custom) return custom;

  if (includeHandleOrDigits) {
    if (methodKey === 'instapay') {
      const ip = account as InstaPayAccount;
      if (ip.handle.trim()) return ip.handle.trim();
      const digits = ip.phoneNumber.replace(/[^\d]/g, '');
      if (digits.length >= 4) return `آخر 4 أرقام ${digits.slice(-4)}`;
    } else {
      const vf = account as WalletAccount;
      const digits = vf.number.replace(/[^\d]/g, '');
      if (digits.length >= 4) return `آخر 4 أرقام ${digits.slice(-4)}`;
    }
  }

  return methodKey === 'instapay' ? `حساب ${index + 1}` : `رقم ${index + 1}`;
}

/**
 * طبقة موحدة لحفظ إعدادات المتجر بالكامل (بيانات المحل + طرق الدفع متعددة الحسابات وQR) في localStorage.
 * مصممة بنفس البنية ليسهل ربطها لاحقاً بجدول store_settings في Supabase و Supabase Storage للصور.
 */
export const settingsService = {
  loadStoreSettings(): StoreSettings {
    if (!isBrowser()) return getDefaultStoreSettings();
    try {
      const raw = window.localStorage.getItem(STORE_CONFIG.storageKeys.storeSettings);
      if (raw) {
        return mergeStoreSettings(JSON.parse(raw));
      }
      // Graceful migration if user previously saved legacy paymentSettings key
      const legacyPayments = window.localStorage.getItem(
        STORE_CONFIG.storageKeys.legacyPaymentSettings,
      );
      if (legacyPayments) {
        return {
          storeInfo: getDefaultStoreInfo(),
          paymentMethods: mergePaymentSettings(JSON.parse(legacyPayments)),
        };
      }
      return getDefaultStoreSettings();
    } catch {
      return getDefaultStoreSettings();
    }
  },

  saveStoreSettings(settings: StoreSettings): StoreSettings {
    const sanitized = mergeStoreSettings(settings);
    if (isBrowser()) {
      try {
        window.localStorage.setItem(
          STORE_CONFIG.storageKeys.storeSettings,
          JSON.stringify(sanitized),
        );
      } catch {
        throw new Error(
          'مساحة التخزين المحلي ممتلئة. جرّب استخدام صورة أصغر حجماً أو الصق رابط صورة بدلاً من الرفع.',
        );
      }
    }
    return sanitized;
  },

  saveStoreInfo(current: StoreSettings, nextInfo: StoreInfo): StoreSettings {
    return this.saveStoreSettings({
      ...current,
      storeInfo: nextInfo,
    });
  },

  savePaymentMethods(current: StoreSettings, nextPayments: PaymentSettings): StoreSettings {
    return this.saveStoreSettings({
      ...current,
      paymentMethods: nextPayments,
    });
  },

  resetStoreInfo(current: StoreSettings): StoreSettings {
    return this.saveStoreSettings({
      ...current,
      storeInfo: getDefaultStoreInfo(),
    });
  },

  resetPaymentMethods(current: StoreSettings): StoreSettings {
    return this.saveStoreSettings({
      ...current,
      paymentMethods: getDefaultPaymentSettings(),
    });
  },

  // ----- Async Supabase operations -----
  async loadStoreSettingsRemote(): Promise<StoreSettings> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('supabase client غير مهيّأ — تأكد من إعداد متغيرات Supabase في .env');
    }
    const { data, error } = await supabase
      .from('store_settings')
      .select('store_info, payment_methods')
      .eq('id', 'default')
      .single();
    if (error) {
      throw new Error(error.message || 'تعذّر تحميل إعدادات المتجر من الخادم.');
    }
    return mergeStoreSettings({
      storeInfo: data?.store_info ?? {},
      paymentMethods: data?.payment_methods ?? {},
    });
  },

  async saveStoreSettingsRemote(settings: StoreSettings): Promise<StoreSettings> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('supabase client غير مهيّأ — تأكد من إعداد متغيرات Supabase في .env');
    }
    const sanitized = mergeStoreSettings(settings);
    const { error } = await supabase
      .from('store_settings')
      .upsert(
        { id: 'default', store_info: sanitized.storeInfo, payment_methods: sanitized.paymentMethods },
        { onConflict: 'id' },
      );
    if (error) {
      throw new Error(error.message || 'تعذّر حفظ إعدادات المتجر.');
    }
    return sanitized;
  },

  async saveStoreInfoRemote(current: StoreSettings, nextInfo: StoreInfo): Promise<StoreSettings> {
    return this.saveStoreSettingsRemote({ ...current, storeInfo: nextInfo });
  },

  async savePaymentMethodsRemote(
    current: StoreSettings,
    nextPayments: PaymentSettings,
  ): Promise<StoreSettings> {
    return this.saveStoreSettingsRemote({ ...current, paymentMethods: nextPayments });
  },
};

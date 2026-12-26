import type { PickupTimeOption, ProductCategory } from '../config';

export type PricingType = 'fixed' | 'weight';

export interface Product {
  id: string;
  name: string;
  /** الحجم أو العبوة (مثال: "500 مل"، "1 لتر"، "250 جم") */
  size?: string;
  category: ProductCategory;
  /** القسم الفرعي داخل القسم الرئيسي (مثال: "سائل أطباق" داخل "منظفات") */
  subCategory?: string;
  pricingType: PricingType;
  /**
   * للمنتجات الثابتة: سعر الوحدة الأساسية (أول وحدة في القائمة).
   * لمنتجات الوزن: سعر الكيلو الواحد (1 كجم) لحساب السعر التقريبي تلقائياً.
   */
  price: number;
  units: string[];
  /** معاملات حساب السعر حسب الوحدة المختارة */
  unitMultipliers?: Record<string, number>;
  inStock: boolean;
  /** لإبراز المنتج في قسم "المنتجات الأكثر طلباً" */
  isPopular?: boolean;
  /** رابط صورة المنتج (أو صورة مضغوطة محلياً في وضع المعاينة قبل ربط Supabase Storage) */
  imageUrl?: string;
  /** كلمات بحث بديلة مفصولة بفاصلة (مثال: "مواعين، فيري، بريل") */
  searchKeywords?: string;
  /** عدد الطلبات المميزة التي ظهر فيها المنتج (تُحدّث تلقائياً +1 لكل طلب) */
  orderCount?: number;
}

export interface CartItem {
  /** مفتاح فريد يجمع معرف المنتج مع الوحدة المختارة */
  key: string;
  productId: string;
  name: string;
  size?: string;
  category: ProductCategory;
  pricingType: PricingType;
  unit: string;
  /** سعر الوحدة الواحدة المختارة (أو سعرها التقريبي لمنتجات الوزن) */
  unitPrice: number;
  quantity: number;
  note: string;
  imageUrl?: string;
}

export interface RecentOrderRecord {
  productId: string;
  name: string;
  unit: string;
  orderedAt: number;
}

export interface StoreInfo {
  storeName: string;
  logoUrl: string;
  /** إظهار اسم المحل بجانب الشعار في الهيدر (يُعرض الاسم تلقائياً إذا لم يوجد شعار) */
  showStoreNameInHeader: boolean;
  whatsappNumber: string;
  phoneNumber: string;
  openingHours: string;
  address: string;
  mapsUrl: string;
  pickupNote: string;
  complaintsIntro: string;
  /** حالة المحل الآن (مفتوح / مغلق مؤقتاً) */
  isOpen: boolean;
  /** رسالة تظهر للعميل عند إغلاق المحل مؤقتاً */
  closedMessage: string;
  /** ملاحظة تشغيلية مختصرة اختيارية أعلى الرئيسية (وليست قسم عروض) */
  announcementText: string;
}

export type ElectronicPaymentKey = 'vodafoneCash' | 'instapay';

export type PaymentMethodKey = 'cash' | ElectronicPaymentKey;

export interface WalletAccount {
  id: string;
  label: string;
  enabled: boolean;
  number: string;
  accountName: string;
  qrImageUrl: string;
}

export interface InstaPayAccount {
  id: string;
  label: string;
  enabled: boolean;
  handle: string;
  phoneNumber: string;
  accountName: string;
  qrImageUrl: string;
}

export interface PaymentSettings {
  /** إخفاء خانات QR الفارغة للعملاء — اجعلها true قبل الإطلاق إن لم تُرفع الأكواد */
  hideEmptyQrSlots: boolean;
  /** ملاحظة التذكير التي تظهر داخل بطاقة التحويل الإلكتروني في السلة */
  transferNote: string;
  cash: {
    enabled: boolean;
    label: string;
  };
  vodafoneCash: {
    enabled: boolean;
    label: string;
    accentColor: string;
    accounts: WalletAccount[];
  };
  instapay: {
    enabled: boolean;
    label: string;
    accentColor: string;
    accounts: InstaPayAccount[];
  };
}

export interface StoreSettings {
  storeInfo: StoreInfo;
  paymentMethods: PaymentSettings;
}

export interface OrderDetails {
  customerName: string;
  pickupTime: PickupTimeOption | '';
  customPickupTime: string;
  paymentMethod: PaymentMethodKey | '';
  paymentAccountId: string;
  extraItemsNote: string;
  orderCode: string;
}

export interface SubCategoryItem {
  id: string;
  name: string;
  imageUrl?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  imageUrl?: string;
  subCategories: SubCategoryItem[];
}

export interface SaveCategoryPayload {
  id?: string;
  originalName?: string;
  name: string;
  imageUrl?: string;
  subCategories: Array<{
    id: string;
    originalName?: string;
    name: string;
    imageUrl?: string;
  }>;
  removedSubNames: string[];
}

export type AppScreen = 'home' | 'categories' | 'category' | 'more' | 'cart' | 'admin';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

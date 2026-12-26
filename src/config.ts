/**
 * ملف الإعدادات الافتراضية للمتجر — بقالة أبو حبيبة
 * تُستخدم هذه القيم كقيمة مبدئية فقط، ويمكن تعديل جميع بيانات المحل وطرق الدفع
 * وأكواد QR مباشرة من لوحة الإدارة المخفية مع حفظ فوري في localStorage.
 */
export const STORE_CONFIG = {
  // تفعيل/تعطيل شاشة تسجيل الدخول للإدارة مؤقتاً أثناء التعديل
  // اجعلها true قبل النشر الفعلي لإعادة تفعيل الحماية (Supabase Auth / PIN)
  requireAdminAuth: true,
  // الرقم السري للوضع المحلي (يُستخدم عند تفعيل requireAdminAuth بدون Supabase)
  adminPin: '1234',
  currency: 'ج.م',
  mode: 'pickup-only' as const,
  // البيانات الافتراضية للمحل (تُحمّل في storeSettings.storeInfo)
  storeInfo: {
    storeName: 'بقالة أبو حبيبة',
    logoUrl: '',
    showStoreNameInHeader: false,
    whatsappNumber: '201000000000',
    phoneNumber: '',
    openingHours: 'يومياً من 8 صباحاً حتى 12 منتصف الليل',
    address: 'شارع السوق الرئيسي، بجوار المسجد',
    mapsUrl: '',
    pickupNote: 'استلام من المحل فقط — جهّز طلبك وأرسله على واتساب وهنحضّره لك في الموعد المناسب.',
    complaintsIntro: 'مرحباً، لدي استفسار أو اقتراح:',
    isOpen: true,
    closedMessage: 'المحل مغلق مؤقتاً الآن — يمكنك إرسال طلبك وسيتم تجهيزه فور إعادة الفتح',
    announcementText: '',
  },
  // إعدادات طرق الدفع الافتراضية (تُحمّل في storeSettings.paymentMethods)
  paymentMethods: {
    hideEmptyQrSlots: false,
    transferNote:
      'لو طلبك فيه أصناف بالوزن، انتظر تأكيد التوفر والإجمالي النهائي على واتساب قبل التحويل، ثم أرسل صورة الإيصال (Screenshot) في نفس المحادثة.',
    cash: {
      enabled: true,
      label: 'كاش عند الاستلام',
    },
    vodafoneCash: {
      enabled: true,
      label: 'فودافون كاش',
      accentColor: '#E60000',
      accounts: [
        {
          id: 'vf-primary',
          label: 'الرقم الأساسي',
          enabled: true,
          number: '010XXXXXXXX',
          accountName: 'اسم صاحب الحساب',
          qrImageUrl: '',
        },
      ],
    },
    instapay: {
      enabled: true,
      label: 'إنستاباي',
      accentColor: '#5B2D90',
      accounts: [
        {
          id: 'ip-primary',
          label: 'الحساب الأساسي',
          enabled: true,
          handle: 'abuhabiba@instapay',
          phoneNumber: '010XXXXXXXX',
          accountName: 'اسم صاحب الحساب',
          qrImageUrl: '',
        },
      ],
    },
  },
  categories: [
    'الكل',
    'ألبان وأجبان',
    'معلبات',
    'مشروبات',
    'منظفات',
    'أساسيات',
  ] as const,
  categoryMeta: {
    'ألبان وأجبان': {
      image: '/src/assets/images/cat_dairy_cheese_1797640225416.jpg',
      subCategories: ['أجبان بالكيلو', 'حليب وزبادي', 'لانشون ومصنعات'],
    },
    'معلبات': {
      image: '/src/assets/images/cat_canned_goods_1797640223180.jpg',
      subCategories: ['فول وبقوليات', 'تونة وأسماك', 'صلصة ومخللات'],
    },
    'مشروبات': {
      image: '/src/assets/images/cat_beverages_1797640224737.jpg',
      subCategories: ['شاي وبن', 'عصائر', 'مياه'],
    },
    'منظفات': {
      image: '/src/assets/images/cat_detergents_1797640225184.jpg',
      subCategories: ['سائل أطباق', 'مساحيق غسيل', 'مناديل وورقيات'],
    },
    'أساسيات': {
      image: '/src/assets/images/cat_staples_1797640225210.jpg',
      subCategories: ['أرز ومكرونة', 'سكر ودقيق', 'زيوت وسمن'],
    },
  },
  pickupTimeOptions: [
    'خلال 30 دقيقة',
    'خلال ساعة',
    'عند إعادة فتح المحل',
    'وقت محدد',
  ] as const,
  storageKeys: {
    products: 'abu_habiba_products_v2',
    cart: 'abu_habiba_cart_v1',
    recentOrders: 'abu_habiba_recent_orders_v1',
    storeSettings: 'abu_habiba_store_settings_v1',
    legacyPaymentSettings: 'abu_habiba_payment_settings_v1',
    adminSession: 'abu_habiba_admin_session_v1',
    customerName: 'abu_habiba_customer_name_v1',
    orderRefCode: 'abu_habiba_order_ref_v1',
    countedOrderCodes: 'abu_habiba_counted_order_codes_v1',
    categories: 'abu_habiba_categories_v1',
    pwaInstallDismissed: 'abu_habiba_pwa_banner_dismissed_v1',
  },
};

export type StoreCategory = string;
export type ProductCategory = string;
export type PickupTimeOption = (typeof STORE_CONFIG.pickupTimeOptions)[number];

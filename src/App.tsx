/**
- @license
- SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminScreen } from './components/AdminScreen';
import { BottomNav } from './components/BottomNav';
import { CartScreen } from './components/CartScreen';
import { CategoriesScreen } from './components/CategoriesScreen';
import { CategoryViewScreen } from './components/CategoryViewScreen';
import { FloatingCartPill } from './components/FloatingCartPill';
import { Header } from './components/Header';
import { HomeScreen } from './components/HomeScreen';
import { MoreScreen } from './components/MoreScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { Toast } from './components/Toast';
import { STORE_CONFIG, type ProductCategory } from './config';
import { popTopOverlay } from './hooks/useBackButtonOverlay';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { catalogService } from './services/catalogService';
import { categoryService } from './services/categoryService';
import { settingsService } from './services/settingsService';
import type {
  AppScreen,
  CartItem,
  CategoryItem,
  PaymentSettings,
  Product,
  RecentOrderRecord,
  SaveCategoryPayload,
  StoreInfo,
  StoreSettings,
  ToastMessage,
} from './types/store';
import { normalizeArabic } from './utils/arabicSearch';
import { calculateCartSummary, getUnitPrice } from './utils/pricing';

function isAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return pathname === '/admin' || hash === '#admin' || hash === '#/admin';
}

function getInitialScreen(): AppScreen {
  return isAdminUrl() ? 'admin' : 'home';
}

export default function App() {
  const isRemote = catalogService.isRemote();

  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(
    isSupabaseConfigured && STORE_CONFIG.requireAdminAuth,
  );

  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    catalogService.loadCart(),
  );
  const [recentOrders, setRecentOrders] = useState<RecentOrderRecord[]>(() =>
    catalogService.loadRecentOrders(),
  );
  const [orderCode, setOrderCode] = useState<string>(() =>
    catalogService.loadOrCreateOrderRefCode(),
  );
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() =>
    settingsService.loadStoreSettings(),
  );
  const [activeScreen, setActiveScreen] = useState<AppScreen>(getInitialScreen);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<ProductCategory>(
    () => categories[0]?.name ?? 'ألبان وأجبان',
  );
  const activeScreenRef = useRef<AppScreen>(activeScreen);
  const activeCategoryRef = useRef<ProductCategory>(activeCategory);

  useEffect(() => {
    activeScreenRef.current = activeScreen;
  }, [activeScreen]);
  useEffect(() => {
    activeCategoryRef.current = activeCategory;
  }, [activeCategory]);

  // Persisted owner session (localStorage for PIN mode, Supabase Auth session for remote mode)
  const [isLocalAdminUnlocked, setIsLocalAdminUnlocked] = useState<boolean>(() =>
    catalogService.loadLocalAdminSession(),
  );
  const [remoteOwnerEmail, setRemoteOwnerEmail] = useState<string | null>(null);
  const [isRemoteAdminUnlocked, setIsRemoteAdminUnlocked] = useState<boolean>(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), type, text });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const productsData = await catalogService.fetchProducts();

      let categoriesData: CategoryItem[];
      let settingsData: StoreSettings;

      if (isSupabaseConfigured) {
        categoriesData = await categoryService.fetchCategoriesRemote();
        settingsData = await settingsService.loadStoreSettingsRemote();
      } else {
        categoriesData = categoryService.loadCategories(productsData);
        settingsData = settingsService.loadStoreSettings();
      }

      setProducts(productsData);
      setCategories(categoriesData);
      setStoreSettings(settingsData);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء تحميل البيانات. تأكد من الاتصال وإعدادات Supabase.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Supabase Auth session: restore on startup and listen for auth state changes.
  // authLoading delays the admin login screen so a refresh while logged in
  // waits for session restoration instead of flashing the login screen.
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !STORE_CONFIG.requireAdminAuth) {
      setAuthLoading(false);
      return;
    }

    // Capture the client so TypeScript narrows it to non-null before the await boundary
    const client = supabase;
    let isMounted = true;
    const initAuth = async () => {
      try {
        const { data } = await client.auth.getSession();
        if (!isMounted) return;
        setIsRemoteAdminUnlocked(Boolean(data.session));
        setRemoteOwnerEmail(data.session?.user?.email ?? null);
      } catch {
        // Session check failed; treat as not authenticated.
      } finally {
        if (isMounted) {
          setAuthLoading(false);
        }
      }
    };
    void initAuth();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      setIsRemoteAdminUnlocked(Boolean(session));
      setRemoteOwnerEmail(session?.user?.email ?? null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Seed initial history entry and handle mobile Back/Forward buttons (popstate / hashchange)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const initialScreen = getInitialScreen();
    window.history.replaceState(
      {
        ...(window.history.state ?? {}),
        __appScreen: initialScreen,
        __appCategory: activeCategoryRef.current,
      },
      '',
      window.location.pathname + window.location.search + window.location.hash,
    );

    const handlePopState = (event: PopStateEvent) => {
      // Priority 1: close topmost open overlay (QR fullscreen zoom, Admin Edit modal, etc.)
      if (popTopOverlay()) {
        return;
      }

      const stateScreen = event.state?.__appScreen as AppScreen | undefined;
      const stateCategory = event.state?.__appCategory as ProductCategory | undefined;
      if (stateCategory) {
        setActiveCategory(stateCategory);
      }

      if (isAdminUrl()) {
        setActiveScreen('admin');
        return;
      }

      if (stateScreen && stateScreen !== 'admin') {
        setActiveScreen(stateScreen);
        return;
      }

      // Safe fallback stepping up the navigation hierarchy
      const current = activeScreenRef.current;
      if (current === 'category') {
        setActiveScreen('categories');
      } else {
        setActiveScreen('home');
      }
    };

    const handleHashChange = () => {
      if (isAdminUrl()) {
        setActiveScreen('admin');
      } else {
        setActiveScreen((prev) => (prev === 'admin' ? 'home' : prev));
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  // Persist cart changes locally
  useEffect(() => {
    catalogService.saveCart(cartItems);
  }, [cartItems]);

  // Keep browser tab title synced with editable store name
  useEffect(() => {
    if (storeSettings.storeInfo.storeName.trim()) {
      document.title = storeSettings.storeInfo.storeName.trim();
    }
  }, [storeSettings.storeInfo.storeName]);

  // Cleanup toast timer
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const navigateTo = useCallback((screen: AppScreen, nextCategory?: ProductCategory) => {
    const resolvedCategory = nextCategory ?? activeCategoryRef.current;
    const prevScreen = activeScreenRef.current;
    const isSameScreen = prevScreen === screen;
    const isSameCategory = activeCategoryRef.current === resolvedCategory;

    setActiveScreen(screen);
    if (nextCategory) {
      setActiveCategory(nextCategory);
    }

    if (typeof window !== 'undefined' && (!isSameScreen || !isSameCategory)) {
      const targetUrl =
        screen === 'admin'
          ? '/admin'
          : `/${window.location.search}`;
      const nextState = {
        __appScreen: screen,
        __appCategory: resolvedCategory,
      };

      if (screen === 'home' && prevScreen !== 'home' && prevScreen !== 'admin') {
        window.history.replaceState(nextState, '', targetUrl);
      } else {
        window.history.pushState(nextState, '', targetUrl);
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenCategory = useCallback(
    (category: ProductCategory) => {
      navigateTo('category', category);
    },
    [navigateTo],
  );

  const syncCartWithProduct = useCallback((updated: Product) => {
    setCartItems((cartPrev) => {
      const next: CartItem[] = [];
      for (const item of cartPrev) {
        if (item.productId !== updated.id) {
          next.push(item);
          continue;
        }
        const resolvedUnit = updated.units.includes(item.unit)
          ? item.unit
          : updated.units[0] ?? item.unit;
        const resolvedKey = `${updated.id}__${resolvedUnit}`;
        const updatedItem: CartItem = {
          ...item,
          key: resolvedKey,
          name: updated.name,
          size: updated.size,
          category: updated.category,
          pricingType: updated.pricingType,
          unit: resolvedUnit,
          unitPrice: getUnitPrice(updated, resolvedUnit),
          imageUrl: updated.imageUrl,
        };
        const duplicateIndex = next.findIndex((x) => x.key === resolvedKey);
        if (duplicateIndex >= 0) {
          next[duplicateIndex] = {
            ...next[duplicateIndex],
            quantity: next[duplicateIndex].quantity + updatedItem.quantity,
            note: next[duplicateIndex].note || updatedItem.note,
          };
        } else {
          next.push(updatedItem);
        }
      }
      return next;
    });
  }, []);

  const handleAddToCart = useCallback((product: Product, unit: string) => {
    if (!product.inStock) return;
    const cartKey = `${product.id}__${unit}`;
    const unitPrice = getUnitPrice(product, unit);

    if (cartItems.length === 0) {
      setOrderCode(catalogService.resetOrderRefCode());
    }

    setCartItems((prev) => {
      const existing = prev.find((item) => item.key === cartKey);
      if (existing) {
        return prev.map((item) =>
          item.key === cartKey
            ? { ...item, quantity: item.quantity + 1, unitPrice }
            : item,
        );
      }
      const nextItem: CartItem = {
        key: cartKey,
        productId: product.id,
        name: product.name,
        size: product.size,
        category: product.category,
        pricingType: product.pricingType,
        unit,
        unitPrice,
        quantity: 1,
        note: '',
        imageUrl: product.imageUrl,
      };
      return [...prev, nextItem];
    });
  }, [cartItems.length]);

  const handleUpdateQty = useCallback((cartKey: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.key === cartKey
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const handleRemoveCartItem = useCallback((cartKey: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== cartKey));
  }, []);

  const handleUpdateCartNote = useCallback((cartKey: string, note: string) => {
    setCartItems((prev) =>
      prev.map((item) => (item.key === cartKey ? { ...item, note } : item)),
    );
  }, []);

  const handleClearCart = useCallback(() => {
    setCartItems([]);
    setOrderCode(catalogService.resetOrderRefCode());
  }, []);

  const handleCountOrder = useCallback(
    async (items: CartItem[], code: string) => {
      const productIds = items.map((item) => item.productId);
      try {
        const result = await catalogService.incrementProductOrderCounts(
          productIds,
          code,
        );
        if (result.updatedProducts) {
          setProducts(result.updatedProducts);
        }
        // Never block WhatsApp checkout on order-popularity failure.
      } catch {
        // Silent failure — WhatsApp checkout must never be blocked.
      }
    },
    [],
  );

  const handleOrderSubmitted = useCallback(
    (orderedItems: CartItem[]) => {
      const updatedRecent = catalogService.recordRecentOrder(orderedItems);
      setRecentOrders(updatedRecent);
      showToast('success', 'تم حفظ الطلب في «اطلبهم تاني» وفتح واتساب.');
    },
    [showToast],
  );

  const handlePinUnlock = useCallback(() => {
    catalogService.saveLocalAdminSession(true);
    setIsLocalAdminUnlocked(true);
    showToast('success', 'تم تسجيل الدخول للوحة الإدارة.');
  }, [showToast]);

  const handleSupabaseSignIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) {
        throw new Error('لم يتم تهيئة اتصال Supabase.');
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        throw new Error(error.message || 'تعذّر تسجيل الدخول. تحقق من البيانات.');
      }
      showToast('success', 'تم تسجيل الدخول بنجاح.');
    },
    [showToast],
  );

  const handleAdminLock = useCallback(async () => {
    if (isRemote && supabase) {
      await supabase.auth.signOut();
    } else {
      catalogService.saveLocalAdminSession(false);
      setIsLocalAdminUnlocked(false);
    }
    showToast('success', 'تم تسجيل الخروج من لوحة الإدارة.');
  }, [isRemote, showToast]);

  const handleToggleStock = useCallback(
    async (id: string, nextInStock: boolean) => {
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, inStock: nextInStock } : p)),
      );
      try {
        const updated = await catalogService.toggleStock(id, nextInStock);
        setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
        showToast(
          'success',
          updated.inStock
            ? `تم تفعيل «${updated.name}» كمتاح.`
            : `تم تحويل «${updated.name}» إلى غير متاح.`,
        );
      } catch (err) {
        setProducts((prev) =>
          prev.map((p) => (p.id === id ? { ...p, inStock: !nextInStock } : p)),
        );
        showToast(
          'error',
          err instanceof Error ? err.message : 'تعذّر تحديث حالة الصنف.',
        );
      }
    },
    [showToast],
  );

  const handleTogglePopular = useCallback(
    async (id: string, nextIsPopular: boolean) => {
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, isPopular: nextIsPopular } : p)),
      );
      try {
        const updated = await catalogService.togglePopular(id, nextIsPopular);
        setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
        showToast(
          'success',
          updated.isPopular
            ? `تم إبراز «${updated.name}» في الأكثر طلباً.`
            : `تمت إزالة «${updated.name}» من الأكثر طلباً.`,
        );
      } catch (err) {
        setProducts((prev) =>
          prev.map((p) => (p.id === id ? { ...p, isPopular: !nextIsPopular } : p)),
        );
        showToast(
          'error',
          err instanceof Error ? err.message : 'تعذّر تحديث حالة الصنف.',
        );
      }
    },
    [showToast],
  );

  const handleUpdatePrice = useCallback(
    async (id: string, price: number) => {
      try {
        const updated = await catalogService.updatePrice(id, price);
        setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
        syncCartWithProduct(updated);
        showToast('success', `تم حفظ سعر «${updated.name}» بنجاح.`);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'تعذّر حفظ السعر الجديد.',
        );
        throw err;
      }
    },
    [showToast, syncCartWithProduct],
  );

  const handleAddProduct = useCallback(
    async (input: Omit<Product, 'id'>) => {
      try {
        const created = await catalogService.createProduct(input);
        setProducts((prev) => [created, ...prev]);
        showToast('success', `تمت إضافة «${created.name}» بنجاح.`);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'تعذّر إضافة المنتج.',
        );
        throw err;
      }
    },
    [showToast],
  );

  const handleUpdateProduct = useCallback(
    async (product: Product) => {
      try {
        const updated = await catalogService.updateProduct(product);
        setProducts((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p)),
        );
        syncCartWithProduct(updated);
        showToast('success', `تم تحديث «${updated.name}» بنجاح.`);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'تعذّر حفظ تعديلات المنتج.',
        );
        throw err;
      }
    },
    [showToast, syncCartWithProduct],
  );

  const handleDeleteProduct = useCallback(
    async (id: string) => {
      const target = products.find((p) => p.id === id);
      try {
        await catalogService.deleteProduct(id);
        setProducts((prev) => prev.filter((p) => p.id !== id));
        setCartItems((prev) => prev.filter((item) => item.productId !== id));
        showToast(
          'success',
          target ? `تم حذف «${target.name}».` : 'تم حذف المنتج.',
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'تعذّر حذف المنتج.',
        );
      }
    },
    [products, showToast],
  );

  const handleResetLocalCatalog = useCallback(() => {
    if (isRemote) return;
    const seeded = catalogService.resetLocalProducts();
    setProducts(seeded);
    showToast('success', 'تمت استعادة القائمة الافتراضية المحلية.');
  }, [isRemote, showToast]);

  const handleResetOrderCounts = useCallback(async () => {
    try {
      const reset = await catalogService.resetAllOrderCounts();
      setProducts(reset);
      showToast('success', 'تم تصفير عداد الطلبات بنجاح ✓');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'تعذّر تصفير عداد الطلبات.',
      );
    }
  }, [showToast]);

  /**
- يرفع البيانات المحلية / التجريبية إلى جداول Supabase (الأقسام، المنتجات، إعدادات المحل).
- المنتجات تُرفع دون معرّف id حتى يُولّد Postgres معرّفات UUID جديدة تلقائياً.
- بعد الرفع تُعاد تحميل البيانات مباشرة من Supabase.
   */
  const handleUploadLocalData = useCallback(async () => {
    if (!isSupabaseConfigured) {
      showToast('error', ' Supabase غير مهيّأ. تأكد من إعداد متغيرات .env.');
      return;
    }
    const confirmed = window.confirm(
      'هل أنت متأكد من رفع البيانات المحلية / التجريبية إلى Supabase؟\n\nسيتم رفع:\n• الأقسام (categories)\n• المنتجات (products) — مع معرّفات جديدة يُولّدها الخادم\n• إعدادات المحل (store_settings) بالمعرّف default\n\nهذه العملية تُضِف سجلات إلى جداول Supabase الحالية.',
    );
    if (!confirmed) return;

    try {
      let uploadedCategories = 0;
      let uploadedProducts = 0;

      // 1. رفع الأقسام
      try {
        await categoryService.saveCategoriesRemote(categories);
        uploadedCategories = categories.length;
      } catch (err) {
        throw new Error(
          err instanceof Error
            ? err.message
            : 'تعذّر رفع الأقسام إلى Supabase.',
        );
      }

      // 2. رفع المنتجات (بدون معرّف id حتى يُولّد Postgres UUID جديدة)
      try {
        await catalogService.saveProductsRemote(products);
        uploadedProducts = products.length;
      } catch (err) {
        throw new Error(
          err instanceof Error
            ? err.message
            : 'تعذّر رفع المنتجات إلى Supabase.',
        );
      }

      // 3. رفع إعدادات المحل بالمعرّف default
      try {
        await settingsService.saveStoreSettingsRemote(storeSettings);
      } catch (err) {
        throw new Error(
          err instanceof Error
            ? err.message
            : 'تعذّر رفع إعدادات المحل إلى Supabase.',
        );
      }

      // إعادة تحميل البيانات مباشرة من Supabase بعد الرفع
      await loadData();

      showToast(
        'success',
        `تم رفع البيانات إلى Supabase بنجاح ✓ (الأقسام: ${uploadedCategories}, المنتجات: ${uploadedProducts}, الإعدادات: 1)`,
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'تعذّر رفع البيانات المحلية إلى Supabase.',
      );
    }
  }, [categories, products, storeSettings, loadData, showToast]);

  const handleSaveCategory = useCallback(
    async (payload: SaveCategoryPayload) => {
      const isEdit = Boolean(payload.id);
      const nextSubItems = payload.subCategories.map((sub) => ({
        id: sub.id,
        name: sub.name.trim(),
        imageUrl: sub.imageUrl,
      }));

      let nextCategories: CategoryItem[];
      if (isEdit && payload.id) {
        nextCategories = categories.map((cat) =>
          cat.id === payload.id
            ? {
                ...cat,
                name: payload.name.trim(),
                imageUrl: payload.imageUrl,
                subCategories: nextSubItems,
              }
            : cat,
        );
      } else {
        const newCat: CategoryItem = {
          id: `cat-${Date.now()}`,
          name: payload.name.trim(),
          imageUrl: payload.imageUrl,
          subCategories: nextSubItems,
        };
        nextCategories = [...categories, newCat];
      }

      // When Supabase is configured, persist to Supabase and never fall back to local storage silently.
      if (isSupabaseConfigured) {
        try {
          await categoryService.saveCategoriesRemote(nextCategories);
          setCategories(nextCategories);
          showToast('success', `تم حفظ قسم «${payload.name.trim()}» في Supabase بنجاح ✓`);
        } catch (err) {
          showToast(
            'error',
            err instanceof Error
              ? err.message
              : 'تعذّر حفظ القسم في Supabase. تحقق من الاتصال وصلاحيات الإدارة.',
          );
        }
        return;
      }

      // Persist categories first — throws clear Arabic error if localStorage quota exceeded
      const savedCategories = categoryService.saveCategories(nextCategories);
      setCategories(savedCategories);

      // Automatically update matching products when renaming category or renaming/removing sub-categories
      if (isEdit && payload.originalName) {
        const oldCatNorm = normalizeArabic(payload.originalName);
        const newCatName = payload.name.trim();
        const isCatRenamed = oldCatNorm !== normalizeArabic(newCatName);

        const subRenameMap = new Map<string, string>();
        for (const sub of payload.subCategories) {
          if (
            sub.originalName &&
            normalizeArabic(sub.originalName) !== normalizeArabic(sub.name)
          ) {
            subRenameMap.set(normalizeArabic(sub.originalName), sub.name.trim());
          }
        }
        const removedSubNorms = new Set(payload.removedSubNames.map(normalizeArabic));

        let productsChanged = false;
        const nextProducts = products.map((p) => {
          if (normalizeArabic(p.category) !== oldCatNorm) return p;

          let nextCat = p.category;
          let nextSub = p.subCategory;
          let itemChanged = false;

          if (isCatRenamed || p.category !== newCatName) {
            nextCat = newCatName;
            itemChanged = true;
          }

          if (nextSub) {
            const subNorm = normalizeArabic(nextSub);
            if (removedSubNorms.has(subNorm)) {
              nextSub = undefined;
              itemChanged = true;
            } else if (subRenameMap.has(subNorm)) {
              nextSub = subRenameMap.get(subNorm);
              itemChanged = true;
            }
          }

          if (!itemChanged) return p;
          productsChanged = true;
          return { ...p, category: nextCat, subCategory: nextSub };
        });

        if (productsChanged) {
          if (!isRemote) {
            catalogService.replaceLocalProducts(nextProducts);
          }
          setProducts(nextProducts);
        }

        if (isCatRenamed) {
          setCartItems((prev) =>
            prev.map((item) =>
              normalizeArabic(item.category) === oldCatNorm
                ? { ...item, category: newCatName }
                : item,
            ),
          );
          if (normalizeArabic(activeCategoryRef.current) === oldCatNorm) {
            setActiveCategory(newCatName);
          }
        }

        showToast('success', `تم تحديث قسم «${newCatName}» بنجاح ✓`);
      } else {
        showToast('success', `تمت إضافة قسم «${payload.name.trim()}» بنجاح ✓`);
      }
    },
    [categories, products, isRemote, showToast],
  );

  const handleDeleteCategory = useCallback(
    async (
      categoryId: string,
      action: 'move' | 'delete',
      targetCategoryName?: string,
    ) => {
      const targetCat = categories.find((c) => c.id === categoryId);
      if (!targetCat) return;

      const nextCategories = categories.filter((c) => c.id !== categoryId);
      const oldCatNorm = normalizeArabic(targetCat.name);
      const removedProductIds = new Set<string>();

      let nextProducts: Product[];
      if (action === 'move' && targetCategoryName) {
        nextProducts = products.map((p) =>
          normalizeArabic(p.category) === oldCatNorm
            ? { ...p, category: targetCategoryName, subCategory: undefined }
            : p,
        );
      } else {
        nextProducts = products.filter((p) => {
          const match = normalizeArabic(p.category) === oldCatNorm;
          if (match) removedProductIds.add(p.id);
          return !match;
        });
      }

      // When Supabase is configured, delete the category remotely and never fall back silently.
      if (isSupabaseConfigured) {
        try {
          await categoryService.deleteCategoryRemote(categoryId);
          setCategories(nextCategories);
          setProducts(nextProducts);
          if (removedProductIds.size > 0) {
            setCartItems((prev) =>
              prev.filter((item) => !removedProductIds.has(item.productId)),
            );
          } else if (action === 'move' && targetCategoryName) {
            setCartItems((prev) =>
              prev.map((item) =>
                normalizeArabic(item.category) === oldCatNorm
                  ? { ...item, category: targetCategoryName }
                  : item,
              ),
            );
          }
          if (normalizeArabic(activeCategoryRef.current) === oldCatNorm) {
            setActiveCategory(nextCategories[0]?.name ?? 'ألبان وأجبان');
          }
          showToast(
            'success',
            action === 'move' && targetCategoryName
              ? `تم نقل المنتجات إلى «${targetCategoryName}» وحذف قسم «${targetCat.name}» من Supabase ✓`
              : `تم حذف قسم «${targetCat.name}» من Supabase بنجاح ✓`,
          );
        } catch (err) {
          showToast(
            'error',
            err instanceof Error
              ? err.message
              : 'تعذّر حذف القسم من Supabase. تحقق من الاتصال وصلاحيات الإدارة.',
          );
        }
        return;
      }

      let savedCategories: CategoryItem[];
      try {
        savedCategories = categoryService.saveCategories(nextCategories);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'تعذّر حذف القسم من التخزين المحلي.',
        );
        return;
      }

      if (!isRemote) {
        try {
          catalogService.replaceLocalProducts(nextProducts);
        } catch (err) {
          showToast(
            'error',
            err instanceof Error ? err.message : 'تعذّر تحديث المنتجات بعد حذف القسم.',
          );
          return;
        }
      }

      setCategories(savedCategories);
      setProducts(nextProducts);

      if (removedProductIds.size > 0) {
        setCartItems((prev) =>
          prev.filter((item) => !removedProductIds.has(item.productId)),
        );
      } else if (action === 'move' && targetCategoryName) {
        setCartItems((prev) =>
          prev.map((item) =>
            normalizeArabic(item.category) === oldCatNorm
              ? { ...item, category: targetCategoryName }
              : item,
          ),
        );
      }

      if (normalizeArabic(activeCategoryRef.current) === oldCatNorm) {
        setActiveCategory(savedCategories[0]?.name ?? 'ألبان وأجبان');
      }

      showToast(
        'success',
        action === 'move' && targetCategoryName
          ? `تم نقل المنتجات إلى «${targetCategoryName}» وحذف قسم «${targetCat.name}» بنجاح ✓`
          : `تم حذف قسم «${targetCat.name}» بنجاح ✓`,
      );
    },
    [categories, products, isRemote, showToast],
  );

  const handleReorderCategories = useCallback(
    async (nextCategories: CategoryItem[]) => {
      // When Supabase is configured, persist sort_order remotely and never fall back silently.
      if (isSupabaseConfigured) {
        try {
          const orderedIds = nextCategories.map((c) => c.id);
          await categoryService.reorderCategoriesRemote(orderedIds);
          setCategories(nextCategories);
          showToast('success', 'تم تحديث ترتيب الأقسام في Supabase بنجاح ✓');
        } catch (err) {
          showToast(
            'error',
            err instanceof Error
              ? err.message
              : 'تعذّر حفظ ترتيب الأقسام في Supabase. تحقق من الاتصال وصلاحيات الإدارة.',
          );
        }
        return;
      }

      try {
        const saved = categoryService.saveCategories(nextCategories);
        setCategories(saved);
        showToast('success', 'تم تحديث ترتيب الأقسام ✓');
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'تعذّر حفظ ترتيب الأقسام.',
        );
      }
    },
    [showToast],
  );

  const handleSaveStoreInfo = useCallback(
    async (nextInfo: StoreInfo) => {
      // When Supabase is configured, persist store info remotely and never fall back silently.
      if (isSupabaseConfigured) {
        try {
          const saved = await settingsService.saveStoreInfoRemote(
            storeSettings,
            nextInfo,
          );
          setStoreSettings(saved);
          showToast('success', 'تم حفظ بيانات المحل في Supabase بنجاح ✓');
        } catch (err) {
          showToast(
            'error',
            err instanceof Error
              ? err.message
              : 'تعذّر حفظ بيانات المحل في Supabase. تحقق من الاتصال وصلاحيات الإدارة.',
          );
        }
        return;
      }

      try {
        const saved = settingsService.saveStoreInfo(storeSettings, nextInfo);
        setStoreSettings(saved);
        showToast('success', 'تم حفظ التعديلات بنجاح ✓');
      } catch (err) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'تعذّر حفظ بيانات المحل. جرّب صورة أصغر حجماً أو استخدم رابط صورة.',
        );
      }
    },
    [storeSettings, showToast],
  );

  const handleResetStoreInfo = useCallback(() => {
    try {
      const saved = settingsService.resetStoreInfo(storeSettings);
      setStoreSettings(saved);
      showToast('success', 'تمت إعادة ضبط بيانات المحل الافتراضية ✓');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'تعذّر إعادة ضبط بيانات المحل.',
      );
    }
  }, [storeSettings, showToast]);

  const handleSavePaymentMethods = useCallback(
    async (nextPayments: PaymentSettings) => {
      // When Supabase is configured, persist payment methods remotely and never fall back silently.
      if (isSupabaseConfigured) {
        try {
          const saved = await settingsService.savePaymentMethodsRemote(
            storeSettings,
            nextPayments,
          );
          setStoreSettings(saved);
          showToast('success', 'تم حفظ إعدادات الدفع في Supabase بنجاح ✓');
        } catch (err) {
          showToast(
            'error',
            err instanceof Error
              ? err.message
              : 'تعذّر حفظ إعدادات الدفع في Supabase. تحقق من الاتصال وصلاحيات الإدارة.',
          );
        }
        return;
      }

      try {
        const saved = settingsService.savePaymentMethods(
          storeSettings,
          nextPayments,
        );
        setStoreSettings(saved);
        showToast('success', 'تم حفظ التعديلات بنجاح ✓');
      } catch (err) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'تعذّر حفظ إعدادات الدفع. جرّب استخدام صورة QR أصغر حجماً أو الصق رابط صورة.',
        );
      }
    },
    [storeSettings, showToast],
  );

  const handleResetPaymentMethods = useCallback(() => {
    try {
      const saved = settingsService.resetPaymentMethods(storeSettings);
      setStoreSettings(saved);
      showToast('success', 'تمت استعادة إعدادات الدفع الافتراضية ✓');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'تعذّر استعادة إعدادات الدفع.',
      );
    }
  }, [storeSettings, showToast]);

  const { totalCount, fixedTotal, hasWeightItems } = useMemo(
    () => calculateCartSummary(cartItems),
    [cartItems],
  );

  const recentProductIds = useMemo(
    () => new Set(recentOrders.map((r) => r.productId)),
    [recentOrders],
  );

  const showBottomChrome =
    activeScreen === 'home' ||
    activeScreen === 'categories' ||
    activeScreen === 'category' ||
    activeScreen === 'more';

  const isAdminUnlocked = STORE_CONFIG.requireAdminAuth
    ? isRemote
      ? isRemoteAdminUnlocked
      : isLocalAdminUnlocked
    : true;

  return (
    <div className="min-h-dvh bg-[var(--color-canvas)] text-[var(--color-ink)]">
      {activeScreen !== 'admin' && (
        <Header
          storeInfo={storeSettings.storeInfo}
          activeScreen={activeScreen}
          cartCount={totalCount}
          onNavigate={navigateTo}
        />
      )}

      {showBottomChrome && (
        <PWAInstallBanner storeName={storeSettings.storeInfo.storeName} />
      )}

      {activeScreen === 'home' && (
        <HomeScreen
          storeInfo={storeSettings.storeInfo}
          categories={categories}
          products={products}
          recentOrders={recentOrders}
          isLoading={isLoading}
          loadError={loadError}
          onRetry={() => void loadData()}
          cartItems={cartItems}
          onAdd={handleAddToCart}
          onUpdateQty={handleUpdateQty}
          onOpenCategories={() => navigateTo('categories')}
        />
      )}

      {activeScreen === 'categories' && (
        <CategoriesScreen
          categories={categories}
          products={products}
          onSelectCategory={handleOpenCategory}
        />
      )}

      {activeScreen === 'category' && (
        <CategoryViewScreen
          category={activeCategory}
          categories={categories}
          products={products}
          recentProductIds={recentProductIds}
          cartItems={cartItems}
          onAdd={handleAddToCart}
          onUpdateQty={handleUpdateQty}
          onBack={() => navigateTo('categories')}
        />
      )}

      {activeScreen === 'more' && <MoreScreen storeInfo={storeSettings.storeInfo} />}

      {activeScreen === 'cart' && (
        <CartScreen
          items={cartItems}
          orderCode={orderCode}
          storeSettings={storeSettings}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveCartItem}
          onUpdateNote={handleUpdateCartNote}
          onClearCart={handleClearCart}
          onCountOrder={handleCountOrder}
          onOrderSubmitted={handleOrderSubmitted}
          onBackToCatalog={() => navigateTo('home')}
        />
      )}

      {activeScreen === 'admin' &&
        (authLoading ? (
          <main className="mx-auto flex min-h-[70dvh] max-w-md items-center px-4 py-10">
            <p className="text-sm text-[var(--color-ink-muted)]">
              جاري استعادة جلسة الإدارة…
            </p>
          </main>
        ) : (
          <AdminScreen
            products={products}
            categories={categories}
            isLoading={isLoading}
            loadError={loadError}
            onRetry={() => void loadData()}
            isRemote={isRemote}
            isSupabaseConfigured={isSupabaseConfigured}
            isUnlocked={isAdminUnlocked}
            ownerEmail={remoteOwnerEmail}
            onPinUnlock={handlePinUnlock}
            onSupabaseSignIn={handleSupabaseSignIn}
            onLock={handleAdminLock}
            onToggleStock={handleToggleStock}
            onTogglePopular={handleTogglePopular}
            onUpdatePrice={handleUpdatePrice}
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            onResetLocalCatalog={handleResetLocalCatalog}
            onResetOrderCounts={handleResetOrderCounts}
            onUploadLocalData={handleUploadLocalData}
            onSaveCategory={handleSaveCategory}
            onDeleteCategory={handleDeleteCategory}
            onReorderCategories={handleReorderCategories}
            storeSettings={storeSettings}
            onSaveStoreInfo={handleSaveStoreInfo}
            onResetStoreInfo={handleResetStoreInfo}
            onSavePaymentMethods={handleSavePaymentMethods}
            onResetPaymentMethods={handleResetPaymentMethods}
            onBackToHome={() => navigateTo('home')}
          />
        ))}

      {showBottomChrome && (
        <>
          <FloatingCartPill
            totalCount={totalCount}
            fixedTotal={fixedTotal}
            hasWeightItems={hasWeightItems}
            onOpenCart={() => navigateTo('cart')}
          />
          <BottomNav activeScreen={activeScreen} onNavigate={navigateTo} />
        </>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <OfflineIndicator />
    </div>
  );
}
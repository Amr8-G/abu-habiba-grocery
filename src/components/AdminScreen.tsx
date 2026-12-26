import { type ChangeEvent, type FormEvent, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CreditCard,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import {
  STORE_CONFIG,
  type ProductCategory,
  type StoreCategory,
} from '../config';
import type {
  CategoryItem,
  PaymentSettings,
  PricingType,
  Product,
  SaveCategoryPayload,
  StoreInfo,
  StoreSettings,
} from '../types/store';
import { useBackButtonOverlay } from '../hooks/useBackButtonOverlay';
import { matchesProductSearch, normalizeArabic } from '../utils/arabicSearch';
import { compressImageFile } from '../utils/image';
import { AdminCategoriesSettings } from './AdminCategoriesSettings';
import { AdminPaymentSettings } from './AdminPaymentSettings';
import { AdminStoreInfoSettings } from './AdminStoreInfoSettings';
import { ProductImage } from './ProductImage';

interface AdminScreenProps {
  products: Product[];
  categories: CategoryItem[];
  isLoading: boolean;
  loadError: string | null;
  onRetry: () => void;
  isRemote: boolean;
  isSupabaseConfigured?: boolean;
  isUnlocked: boolean;
  ownerEmail?: string | null;
  onPinUnlock: () => void;
  onSupabaseSignIn: (email: string, password: string) => Promise<void>;
  onLock: () => Promise<void>;
  onToggleStock: (id: string, nextInStock: boolean) => Promise<void>;
  onTogglePopular: (id: string, nextIsPopular: boolean) => Promise<void>;
  onUpdatePrice: (id: string, price: number) => Promise<void>;
  onAddProduct: (input: Omit<Product, 'id'>) => Promise<void>;
  onUpdateProduct: (product: Product) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onResetLocalCatalog: () => void;
  onResetOrderCounts: () => Promise<void>;
  onUploadLocalData?: () => Promise<void>;
  onSaveCategory: (payload: SaveCategoryPayload) => Promise<void>;
  onDeleteCategory: (
    categoryId: string,
    action: 'move' | 'delete',
    targetCategoryName?: string,
  ) => Promise<void>;
  onReorderCategories: (nextCategories: CategoryItem[]) => Promise<void>;
  storeSettings: StoreSettings;
  onSaveStoreInfo: (next: StoreInfo) => Promise<void>;
  onResetStoreInfo: () => void;
  onSavePaymentMethods: (next: PaymentSettings) => Promise<void>;
  onResetPaymentMethods: () => void;
  onBackToHome: () => void;
}

const DEFAULT_FIXED_UNITS = 'قطعة، كرتونة';
const DEFAULT_WEIGHT_UNITS = '250 جم، 500 جم، 1 كجم';

function computeMultipliers(
  units: string[],
  pricingType: PricingType,
  previous?: Record<string, number>,
  preservePrevious?: boolean,
): Record<string, number> | undefined {
  const result: Record<string, number> = {};
  for (const u of units) {
    if (preservePrevious && previous && u in previous) {
      result[u] = previous[u];
    } else if (pricingType === 'weight') {
      if (u.includes('250')) result[u] = 0.25;
      else if (u.includes('500')) result[u] = 0.5;
      else if (u.includes('100')) result[u] = 0.1;
      else result[u] = 1;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

interface ProductFormState {
  name: string;
  size: string;
  category: ProductCategory;
  subCategory: string;
  pricingType: PricingType;
  price: string;
  units: string;
  imageUrl: string;
  inStock: boolean;
  isPopular: boolean;
  searchKeywords: string;
}

const EMPTY_FORM_STATE: ProductFormState = {
  name: '',
  size: '',
  category: 'أساسيات',
  subCategory: '',
  pricingType: 'fixed',
  price: '',
  units: DEFAULT_FIXED_UNITS,
  imageUrl: '',
  inStock: true,
  isPopular: false,
  searchKeywords: '',
};

interface ProductFieldsEditorProps {
  idPrefix: string;
  categories: CategoryItem[];
  form: ProductFormState;
  setForm: (updater: (prev: ProductFormState) => ProductFormState) => void;
  isCompressing: boolean;
  onPickImageFile: (file: File) => void;
  onPricingTypeSwitch?: (type: PricingType) => void;
}

function ProductFieldsEditor({
  idPrefix,
  categories,
  form,
  setForm,
  isCompressing,
  onPickImageFile,
  onPricingTypeSwitch,
}: ProductFieldsEditorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const matchedCategory = categories.find(
    (c) => normalizeArabic(c.name) === normalizeArabic(form.category),
  );
  const subSuggestions = matchedCategory?.subCategories.map((s) => s.name) ?? [];
  const categoryNames = useMemo(() => {
    const names = categories.map((c) => c.name);
    if (
      form.category &&
      !names.some((n) => normalizeArabic(n) === normalizeArabic(form.category))
    ) {
      return [form.category, ...names];
    }
    return names;
  }, [categories, form.category]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      onPickImageFile(file);
    }
    e.target.value = '';
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {/* Image picker (URL or compressed local upload) */}
      <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] p-3 sm:col-span-2 sm:flex-row sm:items-center">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-white p-1">
          <ProductImage
            src={form.imageUrl}
            alt={form.name || 'صورة المنتج'}
            category={form.category}
            className="h-full w-full object-contain"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={isCompressing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs font-bold text-[var(--color-ink)] transition-colors hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] disabled:opacity-60"
            >
              {isCompressing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" />
              )}
              <span>{isCompressing ? 'جاري ضغط الصورة...' : 'رفع صورة من الجهاز'}</span>
            </button>

            {form.imageUrl && (
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, imageUrl: '' }))}
                className="min-h-[38px] rounded-lg px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                إزالة الصورة
              </button>
            )}
          </div>

          <input
            id={`${idPrefix}-image-url`}
            type="text"
            dir="ltr"
            value={form.imageUrl.startsWith('data:') ? '' : form.imageUrl}
            onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
            placeholder={
              form.imageUrl.startsWith('data:')
                ? 'تم تحميل صورة مضغوطة — أو الصق رابطاً جديداً'
                : 'أو الصق رابط صورة https://...'
            }
            aria-label="رابط صورة المنتج"
            className="min-h-[38px] w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-start text-xs text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
          />
        </div>
      </div>

      {/* Product Name */}
      <div>
        <label
          htmlFor={`${idPrefix}-name`}
          className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
        >
          اسم المنتج <span className="text-red-600">*</span>
        </label>
        <input
          id={`${idPrefix}-name`}
          type="text"
          value={form.name}
          onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="مثال: سائل غسيل أطباق ليمون"
          className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
        />
      </div>

      {/* Size / Volume */}
      <div>
        <label
          htmlFor={`${idPrefix}-size`}
          className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
        >
          الحجم / الوزن
        </label>
        <input
          id={`${idPrefix}-size`}
          type="text"
          value={form.size}
          onChange={(e) => setForm((prev) => ({ ...prev, size: e.target.value }))}
          placeholder="مثال: 500 مل، 1 لتر، 1 كجم"
          className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
        />
      </div>

      {/* Category */}
      <div>
        <label
          htmlFor={`${idPrefix}-category`}
          className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
        >
          القسم الرئيسي
        </label>
        <select
          id={`${idPrefix}-category`}
          value={form.category}
          onChange={(e) =>
            setForm((prev) => ({
              ...prev,
              category: e.target.value as ProductCategory,
            }))
          }
          className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
        >
          {categoryNames.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Sub-category */}
      <div>
        <label
          htmlFor={`${idPrefix}-sub-category`}
          className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
        >
          القسم الفرعي (اختياري)
        </label>
        <input
          id={`${idPrefix}-sub-category`}
          type="text"
          list={`${idPrefix}-sub-list`}
          value={form.subCategory}
          onChange={(e) => setForm((prev) => ({ ...prev, subCategory: e.target.value }))}
          placeholder={subSuggestions[0] ?? 'مثال: سائل أطباق'}
          className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
        />
        <datalist id={`${idPrefix}-sub-list`}>
          {subSuggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>

      {/* Pricing Type */}
      <div>
        <span className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
          طريقة التسعير
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onPricingTypeSwitch
                ? onPricingTypeSwitch('fixed')
                : setForm((prev) => ({ ...prev, pricingType: 'fixed' }))
            }
            className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
              form.pricingType === 'fixed'
                ? 'border border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand-ink)]'
                : 'border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)]'
            }`}
          >
            سعر ثابت
          </button>
          <button
            type="button"
            onClick={() =>
              onPricingTypeSwitch
                ? onPricingTypeSwitch('weight')
                : setForm((prev) => ({ ...prev, pricingType: 'weight' }))
            }
            className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
              form.pricingType === 'weight'
                ? 'border border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand-ink)]'
                : 'border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)]'
            }`}
          >
            بالوزن (تقريبي)
          </button>
        </div>
      </div>

      {/* Price */}
      <div>
        <label
          htmlFor={`${idPrefix}-price`}
          className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
        >
          {form.pricingType === 'weight'
            ? `سعر الكيلو (${STORE_CONFIG.currency})`
            : `السعر (${STORE_CONFIG.currency})`}{' '}
          <span className="text-red-600">*</span>
        </label>
        <input
          id={`${idPrefix}-price`}
          type="number"
          inputMode="decimal"
          step="0.5"
          min="0"
          value={form.price}
          onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
          placeholder="مثال: 45"
          className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 tabular-nums text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
        />
      </div>

      {/* Units */}
      <div className="sm:col-span-2">
        <label
          htmlFor={`${idPrefix}-units`}
          className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
        >
          الوحدة / الوحدات (افصل بفاصلة)
        </label>
        <input
          id={`${idPrefix}-units`}
          type="text"
          value={form.units}
          onChange={(e) => setForm((prev) => ({ ...prev, units: e.target.value }))}
          placeholder="زجاجة، كرتونة (6)"
          className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
        />
      </div>

      {/* Alternative Search Keywords */}
      <div className="sm:col-span-2">
        <label
          htmlFor={`${idPrefix}-keywords`}
          className="mb-1 block text-xs font-semibold text-[var(--color-ink)]"
        >
          كلمات بحث بديلة (اختياري)
        </label>
        <input
          id={`${idPrefix}-keywords`}
          type="text"
          value={form.searchKeywords}
          onChange={(e) => setForm((prev) => ({ ...prev, searchKeywords: e.target.value }))}
          placeholder="كلمات بحث بديلة مفصولة بفاصلة، مثل: مواعين، فيري، بريل"
          className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
        />
      </div>

      {/* InStock + IsPopular switches */}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <label className="inline-flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={form.inStock}
            onChange={(e) => setForm((prev) => ({ ...prev, inStock: e.target.checked }))}
            className="h-5 w-5 rounded accent-[var(--color-brand)]"
          />
          <span className="text-sm font-medium text-[var(--color-ink)]">
            متاح الآن في المحل
          </span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={form.isPopular}
            onChange={(e) => setForm((prev) => ({ ...prev, isPopular: e.target.checked }))}
            className="h-5 w-5 rounded accent-amber-500"
          />
          <span className="inline-flex items-center gap-1 text-sm font-medium text-[var(--color-ink)]">
            <Star className="h-4 w-4 shrink-0 text-amber-500" />
            <span>تثبيت في الأكثر طلباً (اختياري / أولوية عند قلة الطلبات)</span>
          </span>
        </label>
      </div>
    </div>
  );
}

export function AdminScreen({
  products,
  categories,
  isLoading,
  loadError,
  onRetry,
  isRemote,
  isSupabaseConfigured,
  isUnlocked,
  ownerEmail,
  onPinUnlock,
  onSupabaseSignIn,
  onLock,
  onToggleStock,
  onTogglePopular,
  onUpdatePrice,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onResetLocalCatalog,
  onResetOrderCounts,
  onUploadLocalData,
  onSaveCategory,
  onDeleteCategory,
  onReorderCategories,
  storeSettings,
  onSaveStoreInfo,
  onResetStoreInfo,
  onSavePaymentMethods,
  onResetPaymentMethods,
  onBackToHome,
}: AdminScreenProps) {
  // Active admin tab (4 standalone tabs)
  const [adminTab, setAdminTab] = useState<
    'products' | 'categories' | 'store' | 'payments'
  >('products');

  // Auth state
  const [pinInput, setPinInput] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Filter / row action states
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<StoreCategory>('الكل');
  const [sortMode, setSortMode] = useState<'default' | 'popular'>('default');
  const [showResetCountsModal, setShowResetCountsModal] = useState(false);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [busyStockIds, setBusyStockIds] = useState<Record<string, boolean>>({});
  const [busyPopularIds, setBusyPopularIds] = useState<Record<string, boolean>>({});
  const [busyPriceIds, setBusyPriceIds] = useState<Record<string, boolean>>({});
  const [busyDeleteIds, setBusyDeleteIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Add product form
  const [showAddForm, setShowAddForm] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isCompressingAdd, setIsCompressingAdd] = useState(false);
  const [addForm, setAddForm] = useState<ProductFormState>(EMPTY_FORM_STATE);
  const [formError, setFormError] = useState('');

  // Edit modal state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isCompressingEdit, setIsCompressingEdit] = useState(false);
  const [editForm, setEditForm] = useState<ProductFormState>(EMPTY_FORM_STATE);
  const [editError, setEditError] = useState('');

  useBackButtonOverlay(Boolean(editingProduct), () => {
    if (!isSavingEdit) {
      setEditingProduct(null);
      setEditError('');
    }
  });

  useBackButtonOverlay(showResetCountsModal, () => {
    setShowResetCountsModal(false);
  });

  const stats = useMemo(() => {
    const inStockCount = products.filter((p) => p.inStock).length;
    const popularCount = products.filter((p) => p.isPopular).length;
    return {
      total: products.length,
      inStock: inStockCount,
      outOfStock: products.length - inStockCount,
      popular: popularCount,
    };
  }, [products]);

  const effectiveCategoryFilter = useMemo(() => {
    if (categoryFilter === 'الكل') return 'الكل';
    const exists = categories.some(
      (c) => normalizeArabic(c.name) === normalizeArabic(categoryFilter),
    );
    return exists ? categoryFilter : 'الكل';
  }, [categories, categoryFilter]);

  const filteredProducts = useMemo(() => {
    const filtered = products
      .map((product, index) => ({ product, index }))
      .filter(({ product }) => {
        const matchesCat =
          effectiveCategoryFilter === 'الكل' ||
          normalizeArabic(product.category) === normalizeArabic(effectiveCategoryFilter);
        return matchesCat && matchesProductSearch(product, searchQuery);
      });

    if (sortMode === 'popular') {
      filtered.sort((a, b) => {
        const diff = (b.product.orderCount ?? 0) - (a.product.orderCount ?? 0);
        if (diff !== 0) return diff;
        const pinDiff = Number(Boolean(b.product.isPopular)) - Number(Boolean(a.product.isPopular));
        if (pinDiff !== 0) return pinDiff;
        return a.index - b.index;
      });
    }

    return filtered.map(({ product }) => product);
  }, [products, searchQuery, categoryFilter, sortMode]);

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError('');

    if (isRemote) {
      if (!authEmail.trim() || !authPassword) {
        setAuthError('أدخل البريد الإلكتروني وكلمة المرور.');
        return;
      }
      setIsAuthenticating(true);
      try {
        await onSupabaseSignIn(authEmail.trim(), authPassword);
        setAuthPassword('');
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'بيانات الدخول غير صحيحة. تأكد من البريد وكلمة المرور.',
        );
      } finally {
        setIsAuthenticating(false);
      }
      return;
    }

    if (pinInput.trim() === STORE_CONFIG.adminPin) {
      setPinInput('');
      onPinUnlock();
    } else {
      setAuthError('الرقم السري غير صحيح. حاول مرة أخرى.');
    }
  }

  async function handleSaveInlinePrice(product: Product) {
    const raw = priceDrafts[product.id];
    if (raw === undefined) return;
    const parsed = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(parsed) || parsed <= 0) {
      setPriceDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      return;
    }
    const rounded = Math.round(parsed * 100) / 100;
    if (rounded === product.price) {
      setPriceDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      return;
    }

    setBusyPriceIds((prev) => ({ ...prev, [product.id]: true }));
    try {
      await onUpdatePrice(product.id, rounded);
      setPriceDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
    } catch {
      // Keep draft so owner can retry
    } finally {
      setBusyPriceIds((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
    }
  }

  async function handleToggle(product: Product) {
    setBusyStockIds((prev) => ({ ...prev, [product.id]: true }));
    try {
      await onToggleStock(product.id, !product.inStock);
    } finally {
      setBusyStockIds((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
    }
  }

  async function handleTogglePopular(product: Product) {
    setBusyPopularIds((prev) => ({ ...prev, [product.id]: true }));
    try {
      await onTogglePopular(product.id, !product.isPopular);
    } finally {
      setBusyPopularIds((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
    }
  }

  async function handleConfirmDelete(productId: string) {
    setBusyDeleteIds((prev) => ({ ...prev, [productId]: true }));
    try {
      await onDeleteProduct(productId);
      setConfirmDeleteId(null);
    } finally {
      setBusyDeleteIds((prev) => {
        const next = { ...prev };
        delete next[productId];
        return next;
      });
    }
  }

  async function handlePickAddImage(file: File) {
    setFormError('');
    setIsCompressingAdd(true);
    try {
      const compressed = await compressImageFile(file);
      setAddForm((prev) => ({ ...prev, imageUrl: compressed }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذّر معالجة الصورة.');
    } finally {
      setIsCompressingAdd(false);
    }
  }

  async function handlePickEditImage(file: File) {
    setEditError('');
    setIsCompressingEdit(true);
    try {
      const compressed = await compressImageFile(file);
      setEditForm((prev) => ({ ...prev, imageUrl: compressed }));
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'تعذّر معالجة الصورة.');
    } finally {
      setIsCompressingEdit(false);
    }
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    const cleanName = addForm.name.trim();
    const parsedPrice = Number(addForm.price);
    const parsedUnits = addForm.units
      .split(/[,،]/)
      .map((u) => u.trim())
      .filter(Boolean);

    if (!cleanName) {
      setFormError('اكتب اسم المنتج.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError('أدخل سعراً صحيحاً أكبر من صفر.');
      return;
    }
    if (parsedUnits.length === 0) {
      setFormError('أضف وحدة واحدة على الأقل (مثال: قطعة، كرتونة).');
      return;
    }

    setFormError('');
    setIsCreating(true);
    try {
      await onAddProduct({
        name: cleanName,
        size: addForm.size.trim() || undefined,
        category: addForm.category,
        subCategory: addForm.subCategory.trim() || undefined,
        pricingType: addForm.pricingType,
        price: Math.round(parsedPrice * 100) / 100,
        units: parsedUnits,
        unitMultipliers: computeMultipliers(parsedUnits, addForm.pricingType),
        inStock: addForm.inStock,
        isPopular: addForm.isPopular,
        imageUrl: addForm.imageUrl.trim() || undefined,
        searchKeywords: addForm.searchKeywords.trim() || undefined,
      });

      setAddForm(EMPTY_FORM_STATE);
      setShowAddForm(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'تعذّر إضافة المنتج. حاول مرة أخرى.',
      );
    } finally {
      setIsCreating(false);
    }
  }

  function openEditModal(product: Product) {
    setEditingProduct(product);
    setEditForm({
      name: product.name,
      size: product.size ?? '',
      category: product.category,
      subCategory: product.subCategory ?? '',
      pricingType: product.pricingType,
      price: String(product.price),
      units: product.units.join('، '),
      imageUrl: product.imageUrl ?? '',
      inStock: product.inStock,
      isPopular: Boolean(product.isPopular),
      searchKeywords: product.searchKeywords ?? '',
    });
    setEditError('');
  }

  function closeEditModal() {
    if (isSavingEdit) return;
    setEditingProduct(null);
    setEditError('');
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingProduct) return;

    const cleanName = editForm.name.trim();
    const parsedPrice = Number(editForm.price);
    const parsedUnits = editForm.units
      .split(/[,،]/)
      .map((u) => u.trim())
      .filter(Boolean);

    if (!cleanName) {
      setEditError('اكتب اسم المنتج.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setEditError('أدخل سعراً صحيحاً أكبر من صفر.');
      return;
    }
    if (parsedUnits.length === 0) {
      setEditError('أضف وحدة واحدة على الأقل (مثال: قطعة، كرتونة).');
      return;
    }

    setEditError('');
    setIsSavingEdit(true);
    try {
      const updatedProduct: Product = {
        ...editingProduct,
        name: cleanName,
        size: editForm.size.trim() || undefined,
        category: editForm.category,
        subCategory: editForm.subCategory.trim() || undefined,
        pricingType: editForm.pricingType,
        price: Math.round(parsedPrice * 100) / 100,
        units: parsedUnits,
        unitMultipliers: computeMultipliers(
          parsedUnits,
          editForm.pricingType,
          editingProduct.unitMultipliers,
          editingProduct.pricingType === editForm.pricingType,
        ),
        inStock: editForm.inStock,
        isPopular: editForm.isPopular,
        imageUrl: editForm.imageUrl.trim() || undefined,
        searchKeywords: editForm.searchKeywords.trim() || undefined,
      };

      await onUpdateProduct(updatedProduct);
      setPriceDrafts((prev) => {
        const next = { ...prev };
        delete next[updatedProduct.id];
        return next;
      });
      setEditingProduct(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : 'تعذّر حفظ التعديلات. حاول مرة أخرى.',
      );
    } finally {
      setIsSavingEdit(false);
    }
  }

  if (!isUnlocked) {
    return (
      <main className="mx-auto flex min-h-[70dvh] max-w-md items-center px-4 py-10">
        <section className="w-full rounded-2xl border border-[var(--color-border-subtle)] bg-white p-6 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-brand-soft)] text-[var(--color-brand)]">
              <Lock className="h-6 w-6" />
            </span>
            <h1 className="mt-4 font-display text-xl font-extrabold text-[var(--color-ink)]">
              إدارة المحل
            </h1>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              {isRemote
                ? 'سجّل الدخول بحساب صاحب المحل لإدارة الأسعار وتوفر الأصناف.'
                : 'أدخل الرقم السري لإدارة الأسعار وتوفر الأصناف.'}
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
            {isRemote ? (
              <>
                <div>
                  <label
                    htmlFor="admin-email"
                    className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]"
                  >
                    البريد الإلكتروني
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    dir="ltr"
                    value={authEmail}
                    onChange={(e) => {
                      setAuthEmail(e.target.value);
                      setAuthError('');
                    }}
                    placeholder="owner@example.com"
                    className="min-h-[46px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-start text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-password"
                    className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]"
                  >
                    كلمة المرور
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    autoComplete="current-password"
                    dir="ltr"
                    value={authPassword}
                    onChange={(e) => {
                      setAuthPassword(e.target.value);
                      setAuthError('');
                    }}
                    placeholder="••••••••"
                    className="min-h-[46px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-start text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
                  />
                </div>
              </>
            ) : (
              <div>
                <label
                  htmlFor="admin-pin"
                  className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]"
                >
                  الرقم السري (PIN)
                </label>
                <input
                  id="admin-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="current-password"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setAuthError('');
                  }}
                  placeholder="••••"
                  className="min-h-[48px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-4 text-center text-lg font-bold tracking-[0.4em] text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {authError && (
              <p className="text-xs font-semibold text-red-700" role="alert">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={isAuthenticating}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-brand)] text-sm font-bold text-white transition-colors hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
            >
              {isAuthenticating && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isAuthenticating ? 'جاري التحقق...' : 'دخول'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={onBackToHome}
            className="mt-5 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة للمتجر</span>
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-5 sm:px-6 sm:pt-7">
      {/* Header Row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">
            {adminTab === 'products'
              ? 'إدارة المنتجات'
              : adminTab === 'categories'
                ? 'الأقسام'
                : adminTab === 'store'
                  ? 'بيانات المحل والمزيد'
                  : 'طرق الدفع والـ QR'}
          </h1>
          {adminTab === 'products' ? (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[var(--color-ink-muted)] tabular-nums">
              <span>الإجمالي: {stats.total}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[var(--color-brand)]">متاح: {stats.inStock}</span>
              <span aria-hidden="true">·</span>
              <span>غير متاح: {stats.outOfStock}</span>
              <span aria-hidden="true">·</span>
              <span>الأكثر طلباً: {stats.popular}</span>
              <span aria-hidden="true">·</span>
              <span>
                {isRemote ? (ownerEmail ? `Supabase (${ownerEmail})` : 'Supabase') : 'وضع محلي'}
              </span>
            </p>
          ) : adminTab === 'categories' ? (
            <p className="mt-1 text-xs font-medium text-[var(--color-ink-muted)]">
              أضف وعدّل ورتّب الأقسام والأقسام الفرعية وتنعكس فوراً في المتجر ونموذج المنتجات.
            </p>
          ) : adminTab === 'store' ? (
            <p className="mt-1 text-xs font-medium text-[var(--color-ink-muted)]">
              أي تعديل هنا يُحدّث الهيدر وصفحة «المزيد» وروابط واتساب فوراً.
            </p>
          ) : (
            <p className="mt-1 text-xs font-medium text-[var(--color-ink-muted)]">
              تظهر تفاصيل التحويل وأكواد QR داخل صفحة السلة وإتمام الطلب فقط.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--color-border-subtle)] bg-white px-3 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة للمتجر</span>
          </button>
          {adminTab === 'products' && (
            <>
              <button
                type="button"
                onClick={() => setShowResetCountsModal(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--color-border-subtle)] bg-white px-3 text-xs font-semibold text-[var(--color-ink-muted)] hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>تصفير عداد الطلبات</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm((v) => {
                    const nextOpen = !v;
                    if (nextOpen && categories.length > 0) {
                      setAddForm((prev) => ({
                        ...prev,
                        category: categories.some(
                          (c) => normalizeArabic(c.name) === normalizeArabic(prev.category),
                        )
                          ? prev.category
                          : categories[0].name,
                      }));
                    }
                    return nextOpen;
                  });
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--color-brand)] px-4 text-sm font-semibold text-white hover:bg-[var(--color-brand-hover)]"
              >
                {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                <span>{showAddForm ? 'إغلاق' : 'منتج جديد'}</span>
              </button>
            </>
          )}
          {STORE_CONFIG.requireAdminAuth && (
            <button
              type="button"
              onClick={() => void onLock()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--color-border-subtle)] bg-white px-3 text-xs font-semibold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
              aria-label="تسجيل الخروج"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Tab Admin Section Switcher */}
      <div
        role="tablist"
        aria-label="أقسام لوحة الإدارة"
        className="mb-5 grid grid-cols-4 gap-1 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-1.5 sm:gap-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={adminTab === 'products'}
          onClick={() => setAdminTab('products')}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10.5px] font-bold leading-tight transition-colors sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
            adminTab === 'products'
              ? 'bg-[var(--color-brand)] text-white shadow-sm'
              : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]'
          }`}
        >
          <Package className="h-4 w-4 shrink-0" />
          <span>المنتجات</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={adminTab === 'categories'}
          onClick={() => setAdminTab('categories')}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10.5px] font-bold leading-tight transition-colors sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
            adminTab === 'categories'
              ? 'bg-[var(--color-brand)] text-white shadow-sm'
              : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]'
          }`}
        >
          <LayoutGrid className="h-4 w-4 shrink-0" />
          <span>الأقسام</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={adminTab === 'store'}
          onClick={() => setAdminTab('store')}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10.5px] font-bold leading-tight transition-colors sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
            adminTab === 'store'
              ? 'bg-[var(--color-brand)] text-white shadow-sm'
              : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]'
          }`}
        >
          <Store className="h-4 w-4 shrink-0" />
          <span className="sm:hidden">المحل</span>
          <span className="hidden sm:inline">بيانات المحل والمزيد</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={adminTab === 'payments'}
          onClick={() => setAdminTab('payments')}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10.5px] font-bold leading-tight transition-colors sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
            adminTab === 'payments'
              ? 'bg-[var(--color-brand)] text-white shadow-sm'
              : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]'
          }`}
        >
          <CreditCard className="h-4 w-4 shrink-0" />
          <span className="sm:hidden">الدفع</span>
          <span className="hidden sm:inline">طرق الدفع والـ QR</span>
        </button>
      </div>

      {adminTab === 'categories' ? (
        <AdminCategoriesSettings
          categories={categories}
          products={products}
          onSaveCategory={onSaveCategory}
          onDeleteCategory={onDeleteCategory}
          onReorderCategories={onReorderCategories}
        />
      ) : adminTab === 'store' ? (
        <AdminStoreInfoSettings
          storeInfo={storeSettings.storeInfo}
          onSave={onSaveStoreInfo}
          onReset={onResetStoreInfo}
        />
      ) : adminTab === 'payments' ? (
        <AdminPaymentSettings
          settings={storeSettings.paymentMethods}
          onSave={onSavePaymentMethods}
          onReset={onResetPaymentMethods}
        />
      ) : (
        <>
      {/* Add Product Form */}
      {showAddForm && (
        <section className="mb-6 rounded-2xl border border-[var(--color-border-strong)] bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-display text-lg font-bold text-[var(--color-ink)]">
            إضافة منتج جديد
          </h2>
          <form onSubmit={handleCreateProduct} className="space-y-4">
            <ProductFieldsEditor
              idPrefix="add-product"
              categories={categories}
              form={addForm}
              setForm={setAddForm}
              isCompressing={isCompressingAdd}
              onPickImageFile={(file) => void handlePickAddImage(file)}
              onPricingTypeSwitch={(nextType) =>
                setAddForm((prev) => ({
                  ...prev,
                  pricingType: nextType,
                  units:
                    nextType === 'weight' && prev.units === DEFAULT_FIXED_UNITS
                      ? DEFAULT_WEIGHT_UNITS
                      : nextType === 'fixed' && prev.units === DEFAULT_WEIGHT_UNITS
                        ? DEFAULT_FIXED_UNITS
                        : prev.units,
                }))
              }
            />

            {formError && (
              <p className="text-xs font-semibold text-red-700" role="alert">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isCreating || isCompressingAdd}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--color-brand)] px-6 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
              >
                {isCreating && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isCreating ? 'جاري الإضافة...' : 'حفظ المنتج'}</span>
              </button>
              <button
                type="button"
                disabled={isCreating}
                onClick={() => {
                  setShowAddForm(false);
                  setFormError('');
                }}
                className="min-h-[46px] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-5 text-sm font-semibold text-[var(--color-ink-muted)]"
              >
                إلغاء
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Category Filter */}
      <section className="mb-4 space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم أو الحجم أو القسم الفرعي..."
            aria-label="ابحث داخل قائمة الإدارة"
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-border-subtle)] bg-white pe-10 ps-10 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/15"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
              aria-label="مسح البحث"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0">
            {['الكل', ...categories.map((c) => c.name)].map((cat) => {
              const active = normalizeArabic(effectiveCategoryFilter) === normalizeArabic(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[36px] whitespace-nowrap shrink-0 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'border border-[var(--color-border-subtle)] bg-white text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="ترتيب المنتجات"
            className="inline-flex shrink-0 items-center self-start rounded-xl border border-[var(--color-border-subtle)] bg-white p-1"
          >
            <button
              type="button"
              onClick={() => setSortMode('default')}
              className={`min-h-[30px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                sortMode === 'default'
                  ? 'bg-[var(--color-brand)] text-white'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              الافتراضي
            </button>
            <button
              type="button"
              onClick={() => setSortMode('popular')}
              className={`min-h-[30px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                sortMode === 'popular'
                  ? 'bg-[var(--color-brand)] text-white'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              الأكثر طلباً
            </button>
          </div>
        </div>
      </section>

      {/* Product Rows */}
      <section className="divide-y divide-[var(--color-border-subtle)] overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-white">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-12 text-sm text-[var(--color-ink-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-brand)]" />
            <span>جاري تحميل الأصناف...</span>
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="text-sm font-medium text-red-700">{loadError}</p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--color-brand)] px-4 text-xs font-semibold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[var(--color-ink-muted)]">
            {products.length === 0
              ? 'القائمة فارغة حالياً. اضغط «منتج جديد» لإضافة أول صنف.'
              : 'لا توجد أصناف مطابقة لبحثك.'}
          </div>
        ) : (
          filteredProducts.map((product) => {
            const draftValue = priceDrafts[product.id];
            const displayPrice =
              draftValue !== undefined ? draftValue : String(product.price);
            const hasDirtyPrice =
              draftValue !== undefined &&
              draftValue.trim() !== '' &&
              Number(draftValue) !== product.price &&
              Number.isFinite(Number(draftValue)) &&
              Number(draftValue) > 0;
            const isStockBusy = Boolean(busyStockIds[product.id]);
            const isPopularBusy = Boolean(busyPopularIds[product.id]);
            const isPriceBusy = Boolean(busyPriceIds[product.id]);
            const isDeleteBusy = Boolean(busyDeleteIds[product.id]);

            return (
              <div
                key={product.id}
                className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[#f8f9f8] p-1">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      category={product.category}
                      dimmed={!product.inStock}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`truncate text-sm font-semibold ${
                        product.inStock
                          ? 'text-[var(--color-ink)]'
                          : 'text-[var(--color-ink-muted)]'
                      }`}
                    >
                      <span>{product.name}</span>
                      {product.size && (
                        <span className="ms-1 text-xs font-medium text-[var(--color-ink-muted)]">
                          · {product.size}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-y-1 text-xs text-[var(--color-ink-muted)]">
                      <span>{product.category}</span>
                      {product.subCategory && (
                        <>
                          <span className="mx-1" aria-hidden="true">/</span>
                          <span>{product.subCategory}</span>
                        </>
                      )}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>
                        {product.pricingType === 'weight'
                          ? 'بالوزن (للكيلو)'
                          : `ثابت (${product.units[0] ?? 'قطعة'})`}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                          (product.orderCount ?? 0) > 0
                            ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
                            : 'bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)]'
                        }`}
                      >
                        {product.orderCount ?? 0} طلب
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:justify-end">
                  {/* Inline Price Editor */}
                  <div className="flex items-center gap-1">
                    <div className="relative flex items-center">
                      <label htmlFor={`price-${product.id}`} className="sr-only">
                        سعر {product.name}
                      </label>
                      <input
                        id={`price-${product.id}`}
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        value={displayPrice}
                        disabled={isPriceBusy}
                        onChange={(e) =>
                          setPriceDrafts((prev) => ({
                            ...prev,
                            [product.id]: e.target.value,
                          }))
                        }
                        onBlur={() => void handleSaveInlinePrice(product)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSaveInlinePrice(product);
                          }
                        }}
                        className="min-h-[42px] w-24 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] pe-2.5 ps-9 tabular-nums text-sm font-bold text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none disabled:opacity-60"
                      />
                      <span className="pointer-events-none absolute left-2 text-[11px] font-medium text-[var(--color-ink-muted)]">
                        {STORE_CONFIG.currency}
                      </span>
                    </div>

                    {hasDirtyPrice && (
                      <button
                        type="button"
                        disabled={isPriceBusy}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => void handleSaveInlinePrice(product)}
                        className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand)] text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
                        aria-label={`حفظ سعر ${product.name}`}
                      >
                        {isPriceBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4 stroke-[2.5]" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Popular Toggle */}
                  <button
                    type="button"
                    disabled={isPopularBusy}
                    onClick={() => void handleTogglePopular(product)}
                    aria-pressed={Boolean(product.isPopular)}
                    title={product.isPopular ? 'إزالة من الأكثر طلباً' : 'إضافة للأكثر طلباً'}
                    aria-label={product.isPopular ? `إزالة ${product.name} من الأكثر طلباً` : `إضافة ${product.name} إلى الأكثر طلباً`}
                    className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border transition-colors disabled:opacity-60 ${
                      product.isPopular
                        ? 'border-amber-300 bg-amber-50 text-amber-500'
                        : 'border-[var(--color-border-subtle)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)] hover:text-amber-500'
                    }`}
                  >
                    <Star className={`h-4 w-4 ${product.isPopular ? 'fill-amber-400' : ''}`} />
                  </button>

                  {/* InStock Toggle Switch */}
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-2.5 py-1.5">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={product.inStock}
                      aria-label={`حالة توفر ${product.name}`}
                      disabled={isStockBusy}
                      onClick={() => void handleToggle(product)}
                      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-60 ${
                        product.inStock ? 'bg-[var(--color-brand)]' : 'bg-[#bcc5bf]'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                          product.inStock ? '-translate-x-1' : '-translate-x-6'
                        }`}
                      />
                    </button>
                    <span
                      className={`min-w-[44px] text-xs font-bold ${
                        product.inStock
                          ? 'text-[var(--color-brand-ink)]'
                          : 'text-[var(--color-ink-muted)]'
                      }`}
                    >
                      {product.inStock ? 'متاح' : 'غير متاح'}
                    </span>
                  </div>

                  {/* Edit Button */}
                  <button
                    type="button"
                    onClick={() => openEditModal(product)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-3 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand)] hover:bg-[var(--color-brand-soft)] hover:text-[var(--color-brand-ink)]"
                    aria-label={`تعديل ${product.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>تعديل</span>
                  </button>

                  {/* Delete */}
                  {confirmDeleteId === product.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isDeleteBusy}
                        onClick={() => void handleConfirmDelete(product.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        {isDeleteBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                        <span>حذف</span>
                      </button>
                      <button
                        type="button"
                        disabled={isDeleteBusy}
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] rounded-lg bg-[var(--color-surface-muted)] px-2 text-xs font-semibold text-[var(--color-ink-muted)]"
                      >
                        لا
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(product.id)}
                      className="flex h-[42px] w-[42px] items-center justify-center rounded-xl text-[var(--color-ink-muted)] hover:bg-red-50 hover:text-red-700"
                      aria-label={`حذف ${product.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Footer Utilities */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--color-ink-muted)]">
        <p>
          {isRemote
            ? 'جميع التغييرات تُحفظ مباشرة في قاعدة بيانات Supabase.'
            : 'التغييرات والصور المضغوطة تُحفظ محلياً في localStorage حتى يتم ربط Supabase.'}
          {!STORE_CONFIG.requireAdminAuth && (
            <span className="block pt-1 text-[var(--color-ink-muted)]">
              دخول الإدارة مفتوح مؤقتاً للمعاينة — لتفعيل الحماية قبل النشر غيّر{' '}
              <span dir="ltr" className="font-semibold text-[var(--color-ink)]">
                requireAdminAuth: true
              </span>{' '}
              في <span dir="ltr">src/config.ts</span>.
            </span>
          )}
        </p>

        {!isRemote &&
          (confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetLocalCatalog();
                  setPriceDrafts({});
                  setConfirmReset(false);
                }}
                className="min-h-[36px] rounded-lg bg-red-600 px-3 font-semibold text-white"
              >
                تأكيد إعادة الضبط
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[36px] rounded-lg border border-[var(--color-border-subtle)] bg-white px-3 font-semibold text-[var(--color-ink-muted)]"
              >
                إلغاء
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 font-semibold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>استعادة القائمة الافتراضية</span>
            </button>
          ))}
      </div>
        </>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-product-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeEditModal();
          }}
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--color-border-subtle)] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-3">
              <h2
                id="edit-product-title"
                className="font-display text-lg font-bold text-[var(--color-ink)]"
              >
                تعديل بيانات المنتج
              </h2>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={isSavingEdit}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <ProductFieldsEditor
                idPrefix="edit-product"
                categories={categories}
                form={editForm}
                setForm={setEditForm}
                isCompressing={isCompressingEdit}
                onPickImageFile={(file) => void handlePickEditImage(file)}
              />

              {editError && (
                <p className="text-xs font-semibold text-red-700" role="alert">
                  {editError}
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isSavingEdit || isCompressingEdit}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-brand)] px-6 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
                >
                  {isSavingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isSavingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
                </button>
                <button
                  type="button"
                  disabled={isSavingEdit}
                  onClick={closeEditModal}
                  className="min-h-[46px] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-5 text-sm font-semibold text-[var(--color-ink-muted)]"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Reset Order Counts Confirmation Modal */}
      {showResetCountsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-counts-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowResetCountsModal(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--color-border-subtle)] bg-white p-5 shadow-xl">
            <h2
              id="reset-counts-title"
              className="font-display text-lg font-bold text-[var(--color-ink)]"
            >
              تصفير عداد الطلبات
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              هل أنت متأكد من تصفير عداد الطلبات لجميع المنتجات إلى 0؟ سيبدأ ترتيب
              «الأكثر طلباً» من جديد حسب الطلبات القادمة.
            </p>
            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetOrderCounts();
                  setShowResetCountsModal(false);
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700"
              >
                نعم، تصفير العداد
              </button>
              <button
                type="button"
                onClick={() => setShowResetCountsModal(false)}
                className="min-h-[44px] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-4 text-sm font-semibold text-[var(--color-ink-muted)]"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

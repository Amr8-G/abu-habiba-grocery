import { type ChangeEvent, type FormEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { CategoryItem, Product, SaveCategoryPayload } from '../types/store';
import { useBackButtonOverlay } from '../hooks/useBackButtonOverlay';
import { normalizeArabic } from '../utils/arabicSearch';
import { compressImageFile } from '../utils/image';
import { ProductImage } from './ProductImage';

interface AdminCategoriesSettingsProps {
  categories: CategoryItem[];
  products: Product[];
  onSaveCategory: (payload: SaveCategoryPayload) => void;
  onDeleteCategory: (
    categoryId: string,
    action: 'move' | 'delete',
    targetCategoryName?: string,
  ) => void;
  onReorderCategories: (nextCategories: CategoryItem[]) => void;
}

interface SubCategoryDraft {
  id: string;
  originalName?: string;
  name: string;
  imageUrl: string;
}

type ViewMode = 'list' | 'create' | 'edit';

export function AdminCategoriesSettings({
  categories,
  products,
  onSaveCategory,
  onDeleteCategory,
  onReorderCategories,
}: AdminCategoriesSettingsProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [originalName, setOriginalName] = useState<string>('');
  const [catName, setCatName] = useState<string>('');
  const [catImageUrl, setCatImageUrl] = useState<string>('');
  const [isCompressingMain, setIsCompressingMain] = useState(false);

  const [subDrafts, setSubDrafts] = useState<SubCategoryDraft[]>([]);
  const [removedSubNames, setRemovedSubNames] = useState<string[]>([]);
  const [newSubName, setNewSubName] = useState('');
  const [openSubImageId, setOpenSubImageId] = useState<string | null>(null);
  const [busySubImageId, setBusySubImageId] = useState<string | null>(null);

  const [formError, setFormError] = useState('');

  // Inline safe-delete state
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteAction, setDeleteAction] = useState<'move' | 'delete'>('move');
  const [moveTargetName, setMoveTargetName] = useState<string>('');

  const mainFileInputRef = useRef<HTMLInputElement | null>(null);
  const subFileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useBackButtonOverlay(viewMode !== 'list', () => {
    resetToList();
  });

  const productCountsByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      const key = normalizeArabic(p.category);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  function getProductCount(categoryName: string): number {
    return productCountsByCategory[normalizeArabic(categoryName)] ?? 0;
  }

  function resetToList() {
    setViewMode('list');
    setEditingId(null);
    setOriginalName('');
    setCatName('');
    setCatImageUrl('');
    setSubDrafts([]);
    setRemovedSubNames([]);
    setNewSubName('');
    setOpenSubImageId(null);
    setFormError('');
  }

  function openCreateForm() {
    setViewMode('create');
    setEditingId(null);
    setOriginalName('');
    setCatName('');
    setCatImageUrl('');
    setSubDrafts([]);
    setRemovedSubNames([]);
    setNewSubName('');
    setOpenSubImageId(null);
    setFormError('');
    setDeletingId(null);
  }

  function openEditForm(cat: CategoryItem) {
    setViewMode('edit');
    setEditingId(cat.id);
    setOriginalName(cat.name);
    setCatName(cat.name);
    setCatImageUrl(cat.imageUrl ?? '');
    setSubDrafts(
      cat.subCategories.map((sub) => ({
        id: sub.id,
        originalName: sub.name,
        name: sub.name,
        imageUrl: sub.imageUrl ?? '',
      })),
    );
    setRemovedSubNames([]);
    setNewSubName('');
    setOpenSubImageId(null);
    setFormError('');
    setDeletingId(null);
  }

  function startDelete(cat: CategoryItem) {
    if (deletingId === cat.id) {
      setDeletingId(null);
      return;
    }
    const otherCategories = categories.filter((c) => c.id !== cat.id);
    setDeletingId(cat.id);
    if (otherCategories.length > 0) {
      setDeleteAction('move');
      setMoveTargetName(otherCategories[0].name);
    } else {
      setDeleteAction('delete');
      setMoveTargetName('');
    }
  }

  function handleMoveCategory(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= categories.length) return;
    const next = [...categories];
    const [moved] = next.splice(index, 1);
    next.splice(nextIndex, 0, moved);
    onReorderCategories(next);
  }

  async function handlePickMainImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setIsCompressingMain(true);
    try {
      const compressed = await compressImageFile(file);
      setCatImageUrl(compressed);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذّر معالجة صورة القسم.');
    } finally {
      setIsCompressingMain(false);
    }
  }

  async function handlePickSubImage(subId: string, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setBusySubImageId(subId);
    try {
      const compressed = await compressImageFile(file, 320, 0.7);
      setSubDrafts((prev) =>
        prev.map((sub) => (sub.id === subId ? { ...sub, imageUrl: compressed } : sub)),
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذّر معالجة صورة القسم الفرعي.');
    } finally {
      setBusySubImageId(null);
    }
  }

  function handleAddSubDraft() {
    const clean = newSubName.trim();
    if (!clean) return;

    const norm = normalizeArabic(clean);
    if (norm === normalizeArabic('الكل')) {
      setFormError('لا يمكن تسمية قسم فرعي باسم «الكل».');
      return;
    }
    if (subDrafts.some((s) => normalizeArabic(s.name) === norm)) {
      setFormError('هذا القسم الفرعي موجود بالفعل داخل نفس القسم.');
      return;
    }

    setFormError('');
    setSubDrafts((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}-${prev.length}`,
        name: clean,
        imageUrl: '',
      },
    ]);
    setNewSubName('');
  }

  function handleRemoveSubDraft(sub: SubCategoryDraft) {
    if (sub.originalName) {
      setRemovedSubNames((prev) =>
        prev.includes(sub.originalName!) ? prev : [...prev, sub.originalName!],
      );
    }
    setSubDrafts((prev) => prev.filter((item) => item.id !== sub.id));
    if (openSubImageId === sub.id) {
      setOpenSubImageId(null);
    }
  }

  function handleSubmitForm(e: FormEvent) {
    e.preventDefault();
    setFormError('');

    const cleanName = catName.trim();
    if (!cleanName) {
      setFormError('اكتب اسم القسم أولاً.');
      return;
    }

    const normName = normalizeArabic(cleanName);
    if (normName === normalizeArabic('الكل')) {
      setFormError('«الكل» فلتر ثابت للعملاء ولا يمكن استخدامه كاسم قسم.');
      return;
    }

    const duplicate = categories.find(
      (c) => c.id !== editingId && normalizeArabic(c.name) === normName,
    );
    if (duplicate) {
      setFormError(`يوجد قسم آخر بنفس الاسم («${duplicate.name}»). اختر اسماً مختلفاً.`);
      return;
    }

    // Validate sub-categories
    const seenSubs = new Set<string>();
    const cleanSubs: SaveCategoryPayload['subCategories'] = [];
    for (const sub of subDrafts) {
      const sName = sub.name.trim();
      if (!sName) {
        setFormError('أزل الأقسام الفرعية الفارغة أو اكتب اسماً لكل قسم فرعي.');
        return;
      }
      const sNorm = normalizeArabic(sName);
      if (sNorm === normalizeArabic('الكل')) {
        setFormError('لا يمكن تسمية قسم فرعي باسم «الكل».');
        return;
      }
      if (seenSubs.has(sNorm)) {
        setFormError(`القسم الفرعي «${sName}» مكرر داخل نفس القسم.`);
        return;
      }
      seenSubs.add(sNorm);
      cleanSubs.push({
        id: sub.id,
        originalName: sub.originalName,
        name: sName,
        imageUrl: sub.imageUrl.trim() || undefined,
      });
    }

    try {
      onSaveCategory({
        id: viewMode === 'edit' && editingId ? editingId : undefined,
        originalName: viewMode === 'edit' ? originalName : undefined,
        name: cleanName,
        imageUrl: catImageUrl.trim() || undefined,
        subCategories: cleanSubs,
        removedSubNames,
      });
      resetToList();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'تعذّر حفظ القسم. جرّب تقليل حجم الصور أو استخدام رابط خارجي.',
      );
    }
  }

  // Inline Create / Edit View (NO nested pop-up modal)
  if (viewMode === 'create' || viewMode === 'edit') {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={resetToList}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--color-border-subtle)] bg-white px-3.5 text-xs font-bold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة للأقسام</span>
          </button>
          <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
            {viewMode === 'edit' ? `تعديل القسم: ${originalName}` : 'إضافة قسم جديد'}
          </h2>
        </div>

        <form
          onSubmit={handleSubmitForm}
          className="space-y-5 rounded-2xl border border-[var(--color-border-subtle)] bg-white p-4 shadow-sm sm:p-6"
        >
          {/* Category Name */}
          <div>
            <label
              htmlFor="cat-name-input"
              className="mb-1.5 block text-xs font-bold text-[var(--color-ink)]"
            >
              اسم القسم <span className="text-red-600">*</span>
            </label>
            <input
              id="cat-name-input"
              type="text"
              value={catName}
              onChange={(e) => {
                setCatName(e.target.value);
                setFormError('');
              }}
              placeholder="مثال: ألبان وأجبان، مخبوزات، تسالي..."
              className="min-h-[46px] w-full rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3.5 text-sm font-medium text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Category Image */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-[var(--color-ink)]">
              صورة القسم (اختياري)
            </span>
            <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] p-3 sm:flex-row sm:items-center">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-white">
                <ProductImage
                  src={catImageUrl}
                  alt={catName || 'صورة القسم'}
                  category={catName || 'قسم'}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={mainFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handlePickMainImage(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isCompressingMain}
                    onClick={() => mainFileInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs font-bold text-[var(--color-ink)] transition-colors hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] disabled:opacity-60"
                  >
                    {isCompressingMain ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5" />
                    )}
                    <span>{isCompressingMain ? 'جاري ضغط الصورة...' : 'رفع صورة من الجهاز'}</span>
                  </button>

                  {catImageUrl && (
                    <button
                      type="button"
                      onClick={() => setCatImageUrl('')}
                      className="min-h-[40px] rounded-lg px-2.5 text-xs font-bold text-red-700 hover:bg-red-50"
                    >
                      حذف الصورة
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  dir="ltr"
                  value={catImageUrl.startsWith('data:') ? '' : catImageUrl}
                  onChange={(e) => setCatImageUrl(e.target.value)}
                  placeholder={
                    catImageUrl.startsWith('data:')
                      ? 'تم تحميل صورة مضغوطة — أو الصق رابطاً جديداً'
                      : 'أو الصق رابط صورة https://...'
                  }
                  aria-label="رابط صورة القسم"
                  className="min-h-[40px] w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-start text-xs text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Optional Sub-Categories */}
          <div className="space-y-3 border-t border-[var(--color-border-subtle)] pt-4">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--color-ink)]">
                الأقسام الفرعية (اختياري)
              </h3>
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                تغيير اسم أو حذف قسم فرعي يُحدّث المنتجات المرتبطة به تلقائياً.
              </p>
            </div>

            {subDrafts.length > 0 && (
              <div className="space-y-2">
                {subDrafts.map((sub) => {
                  const isImgOpen = openSubImageId === sub.id;
                  const isSubBusy = busySubImageId === sub.id;
                  return (
                    <div
                      key={sub.id}
                      className="space-y-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setOpenSubImageId(isImgOpen ? null : sub.id)}
                          title="صورة القسم الفرعي"
                          aria-label={`تعديل صورة ${sub.name || 'القسم الفرعي'}`}
                          className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[var(--color-border-strong)] bg-white hover:border-[var(--color-brand)]"
                        >
                          {sub.imageUrl ? (
                            <img
                              src={sub.imageUrl}
                              alt={sub.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[var(--color-ink-muted)]">
                              <ImagePlus className="h-4 w-4" />
                            </span>
                          )}
                        </button>

                        <input
                          type="text"
                          value={sub.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSubDrafts((prev) =>
                              prev.map((item) =>
                                item.id === sub.id ? { ...item, name: val } : item,
                              ),
                            );
                            setFormError('');
                          }}
                          placeholder="اسم القسم الفرعي"
                          aria-label="اسم القسم الفرعي"
                          className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                        />

                        <button
                          type="button"
                          onClick={() => setOpenSubImageId(isImgOpen ? null : sub.id)}
                          className={`min-h-[40px] shrink-0 rounded-lg border px-2.5 text-[11px] font-bold transition-colors ${
                            isImgOpen
                              ? 'border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand-ink)]'
                              : 'border-[var(--color-border-subtle)] bg-white text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                          }`}
                        >
                          صورة
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveSubDraft(sub)}
                          aria-label={`إزالة ${sub.name || 'القسم الفرعي'}`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--color-ink-muted)] hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {isImgOpen && (
                        <div className="flex flex-col gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-white p-2.5 sm:flex-row sm:items-center">
                          <input
                            ref={(el) => {
                              subFileInputRefs.current[sub.id] = el;
                            }}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => void handlePickSubImage(sub.id, e)}
                            className="hidden"
                          />
                          <button
                            type="button"
                            disabled={isSubBusy}
                            onClick={() => subFileInputRefs.current[sub.id]?.click()}
                            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-xs font-bold text-[var(--color-ink)] hover:border-[var(--color-brand)] disabled:opacity-60"
                          >
                            {isSubBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <ImagePlus className="h-3.5 w-3.5" />
                            )}
                            <span>{isSubBusy ? 'جاري الضغط...' : 'رفع صورة'}</span>
                          </button>

                          <input
                            type="text"
                            dir="ltr"
                            value={sub.imageUrl.startsWith('data:') ? '' : sub.imageUrl}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSubDrafts((prev) =>
                                prev.map((item) =>
                                  item.id === sub.id ? { ...item, imageUrl: val } : item,
                                ),
                              );
                            }}
                            placeholder={
                              sub.imageUrl.startsWith('data:')
                                ? 'صورة مضغوطة — أو الصق رابطاً جديداً'
                                : 'رابط صورة https://...'
                            }
                            aria-label={`رابط صورة ${sub.name || 'القسم الفرعي'}`}
                            className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-[var(--color-border-strong)] bg-white px-2.5 text-start text-xs text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                          />

                          {sub.imageUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setSubDrafts((prev) =>
                                  prev.map((item) =>
                                    item.id === sub.id ? { ...item, imageUrl: '' } : item,
                                  ),
                                )
                              }
                              className="min-h-[36px] shrink-0 rounded-lg px-2 text-xs font-bold text-red-700 hover:bg-red-50"
                            >
                              حذف الصورة
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubDraft();
                  }
                }}
                placeholder="أضف قسماً فرعياً جديداً..."
                aria-label="اسم قسم فرعي جديد"
                className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddSubDraft}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl border border-[var(--color-brand)] bg-[var(--color-brand-soft)] px-3.5 text-xs font-bold text-[var(--color-brand-ink)] hover:bg-[var(--color-brand)] hover:text-white"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة</span>
              </button>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <p>{formError}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--color-border-subtle)] pt-4">
            <button
              type="submit"
              disabled={isCompressingMain || busySubImageId !== null}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-[var(--color-brand)] px-6 text-sm font-bold text-white transition-colors hover:bg-[var(--color-brand-hover)] disabled:opacity-60 sm:flex-initial"
            >
              {viewMode === 'edit' ? 'حفظ التعديلات' : 'حفظ القسم'}
            </button>
            <button
              type="button"
              onClick={resetToList}
              className="min-h-[46px] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-5 text-sm font-semibold text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
            >
              إلغاء
            </button>
          </div>
        </form>
      </section>
    );
  }

  // Inline List View
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[var(--color-ink-muted)] tabular-nums">
            إجمالي الأقسام: {categories.length} — قسم «الكل» فلتر ثابت للعملاء ولا يمكن تعديله أو حذفه.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--color-brand)] px-4 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة قسم جديد</span>
        </button>
      </div>

      {categories.length === 0 ? (
        <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-white px-6 py-12 text-center text-sm text-[var(--color-ink-muted)]">
          لا توجد أقسام حالياً. اضغط «إضافة قسم جديد» لإنشاء أول قسم.
        </div>
      ) : (
        <div className="divide-y divide-[var(--color-border-subtle)] overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-white">
          {categories.map((cat, index) => {
            const productCount = getProductCount(cat.name);
            const subCount = cat.subCategories.length;
            const isDeleting = deletingId === cat.id;
            const otherCategories = categories.filter((c) => c.id !== cat.id);

            return (
              <div key={cat.id} className="p-3.5 sm:p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {/* Thumbnail + Meta */}
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[#f4f6f4]">
                      <ProductImage
                        src={cat.imageUrl}
                        alt={cat.name}
                        category={cat.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-extrabold text-[var(--color-ink)]">
                        {cat.name}
                      </h3>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[var(--color-ink-muted)] tabular-nums">
                        <span>{productCount} منتج</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {subCount === 0
                            ? 'بدون أقسام فرعية'
                            : `${subCount} قسم فرعي`}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
                    <div className="inline-flex items-center overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMoveCategory(index, -1)}
                        aria-label={`تحريك قسم ${cat.name} للأعلى`}
                        title="تحريك للأعلى"
                        className="flex h-10 w-10 items-center justify-center text-[var(--color-ink)] hover:bg-white disabled:opacity-35"
                      >
                        <ChevronUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={index === categories.length - 1}
                        onClick={() => handleMoveCategory(index, 1)}
                        aria-label={`تحريك قسم ${cat.name} للأسفل`}
                        title="تحريك للأسفل"
                        className="flex h-10 w-10 items-center justify-center border-s border-[var(--color-border-subtle)] text-[var(--color-ink)] hover:bg-white disabled:opacity-35"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditForm(cat)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-3 text-xs font-bold text-[var(--color-ink)] hover:border-[var(--color-brand)] hover:bg-[var(--color-brand-soft)] hover:text-[var(--color-brand-ink)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>تعديل</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startDelete(cat)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                        isDeleting
                          ? 'border-red-300 bg-red-50 text-red-700'
                          : 'border-[var(--color-border-subtle)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)] hover:border-red-200 hover:bg-red-50 hover:text-red-700'
                      }`}
                    >
                      {isDeleting ? (
                        <X className="h-3.5 w-3.5" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span>{isDeleting ? 'إغلاق' : 'حذف'}</span>
                    </button>
                  </div>
                </div>

                {/* Inline Safe Delete Confirmation */}
                {isDeleting && (
                  <div className="mt-3 space-y-3 rounded-xl border border-red-200 bg-red-50/70 p-3.5">
                    {productCount === 0 ? (
                      <p className="text-xs font-bold text-red-900">
                        هل أنت متأكد من حذف قسم «{cat.name}»؟ (لا توجد منتجات بداخله)
                      </p>
                    ) : (
                      <>
                        <div className="flex items-start gap-2 text-xs font-bold text-red-900">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                          <p>
                            يحتوي قسم «{cat.name}» على {productCount} منتج. اختر ما تريد فعله بها قبل الحذف:
                          </p>
                        </div>

                        <div className="space-y-2">
                          {otherCategories.length > 0 && (
                            <label className="flex cursor-pointer flex-col gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-white p-2.5 sm:flex-row sm:items-center sm:justify-between">
                              <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--color-ink)]">
                                <input
                                  type="radio"
                                  name={`delete-action-${cat.id}`}
                                  checked={deleteAction === 'move'}
                                  onChange={() => setDeleteAction('move')}
                                  className="h-4 w-4 accent-[var(--color-brand)]"
                                />
                                <span>نقل المنتجات إلى قسم آخر (موصى به)</span>
                              </span>

                              <select
                                value={moveTargetName}
                                onChange={(e) => {
                                  setMoveTargetName(e.target.value);
                                  setDeleteAction('move');
                                }}
                                aria-label="القسم الهدف لنقل المنتجات"
                                className="min-h-[38px] rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-2.5 text-xs font-semibold text-[var(--color-ink)] focus:border-[var(--color-brand)] focus:outline-none"
                              >
                                {otherCategories.map((other) => (
                                  <option key={other.id} value={other.name}>
                                    {other.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}

                          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-red-200 bg-white p-2.5 text-xs font-bold text-red-800">
                            <input
                              type="radio"
                              name={`delete-action-${cat.id}`}
                              checked={deleteAction === 'delete'}
                              onChange={() => setDeleteAction('delete')}
                              className="h-4 w-4 accent-red-600"
                            />
                            <span>حذف المنتجات مع القسم نهائياً ({productCount} منتج)</span>
                          </label>
                        </div>
                      </>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCategory(
                            cat.id,
                            productCount === 0 ? 'delete' : deleteAction,
                            deleteAction === 'move' ? moveTargetName : undefined,
                          );
                          setDeletingId(null);
                        }}
                        className="min-h-[40px] rounded-xl bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700"
                      >
                        {productCount === 0
                          ? 'تأكيد حذف القسم'
                          : deleteAction === 'move'
                            ? `نقل المنتجات وحذف «${cat.name}»`
                            : `حذف القسم والمنتجات (${productCount})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="min-h-[40px] rounded-xl border border-[var(--color-border-subtle)] bg-white px-4 text-xs font-semibold text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

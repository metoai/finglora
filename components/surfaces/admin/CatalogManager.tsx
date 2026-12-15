'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { EXPLORE_CATEGORIES, EXPLORE_CATEGORY_MAP } from '@/constants/explore-categories';
import {
  IMAGE_ONLY_ERROR,
  extractImageFileFromDataTransfer,
  validateImageUploadFile,
} from '@/lib/imageUpload';
import type { NailFinish, NailShape } from '@/types/nail';

export interface AdminManicureSet {
  id: string;
  title: string;
  category: string;
  photo_url: string;
  passport_code: string;
  is_curated: boolean;
  is_public?: boolean;
  likes_count: number;
  created_at: string;
  nails?: Record<string, { shape?: string; finish?: string }>;
}

interface CatalogManagerProps {
  sets: AdminManicureSet[];
  setSets: React.Dispatch<React.SetStateAction<AdminManicureSet[]>>;
  onUnauthorized: () => void;
  onRefresh: () => void;
}

const VALID_SHAPES: NailShape[] = ['almond', 'coffin', 'oval', 'square', 'stiletto'];
const VALID_FINISHES: NailFinish[] = ['glossy', 'matte', 'chrome', 'glitter'];
const PAGE_BATCH_SIZE = 48;
const MAX_DIRECT_UPLOAD_BYTES = 4.5 * 1024 * 1024;
const DIRECT_STORAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function inferShapeFromSet(set: AdminManicureSet): NailShape {
  const firstFinger = set.nails?.index || set.nails?.thumb || Object.values(set.nails || {})[0];
  const candidate = firstFinger?.shape as NailShape | undefined;
  return candidate && VALID_SHAPES.includes(candidate) ? candidate : 'almond';
}

function inferFinishFromSet(set: AdminManicureSet): NailFinish {
  const firstFinger = set.nails?.index || set.nails?.thumb || Object.values(set.nails || {})[0];
  const candidate = firstFinger?.finish as NailFinish | undefined;
  return candidate && VALID_FINISHES.includes(candidate) ? candidate : 'glossy';
}

/** Ensures uploaded image matches the 5MB / JPG|PNG|WEBP constraints of the designs bucket. */
async function prepareCatalogUploadFile(file: File): Promise<File> {
  if (DIRECT_STORAGE_MIMES.has(file.type) && file.size <= MAX_DIRECT_UPLOAD_BYTES) {
    return file;
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxSide = 1200;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight, 1));
        const width = Math.max(1, Math.round(img.naturalWidth * scale));
        const height = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Could not initialize image compressor'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error('Could not optimize image for upload'));
              return;
            }
            const cleanBase = file.name.replace(/\.[^.]+$/, '') || 'design';
            resolve(new File([blob], `${cleanBase}.jpg`, { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.88
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read selected image file'));
    };

    img.src = objectUrl;
  });
}

export function CatalogManager({
  sets,
  setSets,
  onUnauthorized,
  onRefresh,
}: CatalogManagerProps) {
  const [scopeFilter, setScopeFilter] = useState<'all' | 'curated' | 'user'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_BATCH_SIZE);

  // Selection + Bulk actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [togglingSetId, setTogglingSetId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Unified Add / Edit modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('quiet-luxury-soap');
  const [formPhotoUrl, setFormPhotoUrl] = useState('');
  const [formPassportCode, setFormPassportCode] = useState('');
  const [formLikes, setFormLikes] = useState(150);
  const [formShape, setFormShape] = useState<NailShape>('almond');
  const [formFinish, setFormFinish] = useState<NailFinish>('glossy');
  const [formIsCurated, setFormIsCurated] = useState(true);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [isSubmittingSet, setIsSubmittingSet] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const curatedCount = useMemo(() => sets.filter((s) => s.is_curated).length, [sets]);
  const userCount = useMemo(() => sets.filter((s) => !s.is_curated).length, [sets]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of sets) {
      if (scopeFilter === 'curated' && !item.is_curated) continue;
      if (scopeFilter === 'user' && item.is_curated) continue;
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [sets, scopeFilter]);

  const filteredSets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sets.filter((s) => {
      if (scopeFilter === 'curated' && !s.is_curated) return false;
      if (scopeFilter === 'user' && s.is_curated) return false;
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.passport_code.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [sets, scopeFilter, categoryFilter, searchQuery]);

  const visibleSets = useMemo(
    () => filteredSets.slice(0, visibleLimit),
    [filteredSets, visibleLimit]
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const editorialCategories = useMemo(
    () => EXPLORE_CATEGORIES.filter((c) => c.group === 'editorial'),
    []
  );
  const classicCategories = useMemo(
    () => EXPLORE_CATEGORIES.filter((c) => c.group === 'classic'),
    []
  );

  const openCreateModal = () => {
    setEditingSetId(null);
    setFormTitle('');
    setFormCategory(categoryFilter !== 'all' && categoryFilter !== 'Custom' ? categoryFilter : 'quiet-luxury-soap');
    setFormPhotoUrl('');
    setFormPassportCode('');
    setFormLikes(150);
    setFormShape('almond');
    setFormFinish('glossy');
    setFormIsCurated(true);
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (set: AdminManicureSet) => {
    setEditingSetId(set.id);
    setFormTitle(set.title);
    setFormCategory(set.category || 'glazed');
    setFormPhotoUrl(set.photo_url || '');
    setFormPassportCode(set.passport_code || '');
    setFormLikes(set.likes_count ?? 150);
    setFormShape(inferShapeFromSet(set));
    setFormFinish(inferFinishFromSet(set));
    setFormIsCurated(Boolean(set.is_curated));
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleImageFile = async (file: File) => {
    setModalError(null);
    const validation = await validateImageUploadFile(file, { minDimension: 120, subject: 'nail look photo' });
    if (!validation.valid) {
      setModalError(validation.reason);
      return;
    }

    setIsUploadingImage(true);
    try {
      const uploadableFile = await prepareCatalogUploadFile(file);
      const body = new FormData();
      body.append('file', uploadableFile);
      body.append('category', formCategory);

      const res = await fetch('/api/admin/sets/upload', {
        method: 'POST',
        body,
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.photoUrl) {
        setModalError(data?.error || 'Could not upload image.');
        return;
      }

      setFormPhotoUrl(data.photoUrl);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleModalDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingImage(false);
    const { file, rejectedNonImage } = extractImageFileFromDataTransfer(e.dataTransfer, {
      rejectTextWithoutFiles: true,
    });
    if (file) {
      void handleImageFile(file);
    } else if (rejectedNonImage) {
      setModalError(IMAGE_ONLY_ERROR);
    }
  };

  const handleModalPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const { file, rejectedNonImage } = extractImageFileFromDataTransfer(e.clipboardData);
    if (file) {
      e.preventDefault();
      void handleImageFile(file);
    } else if (rejectedNonImage) {
      e.preventDefault();
      setModalError(IMAGE_ONLY_ERROR);
    }
  };

  const handleSaveSet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formPhotoUrl.trim()) {
      setModalError('Title and photo URL (or uploaded image) are required.');
      return;
    }

    setIsSubmittingSet(true);
    setModalError(null);
    setFeedback(null);

    try {
      const res = await fetch('/api/admin/sets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingSetId || undefined,
          title: formTitle.trim(),
          category: formCategory,
          photoUrl: formPhotoUrl.trim(),
          passportCode: formPassportCode.trim() || undefined,
          likesCount: formLikes,
          shape: formShape,
          finish: formFinish,
          isCurated: formIsCurated,
        }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.set) {
        setModalError(data?.error || 'Could not save look.');
        return;
      }

      const savedSet = data.set as AdminManicureSet;
      setSets((prev) => {
        if (editingSetId) {
          return prev.map((item) => (item.id === editingSetId ? savedSet : item));
        }
        return [savedSet, ...prev];
      });
      setIsModalOpen(false);
      setFeedback({
        type: 'success',
        text: editingSetId ? `Updated "${savedSet.title}".` : `Added "${savedSet.title}" (${savedSet.passport_code}).`,
      });
    } catch {
      setModalError('Network error while saving look.');
    } finally {
      setIsSubmittingSet(false);
    }
  };

  const handleToggleCurated = async (set: AdminManicureSet) => {
    setTogglingSetId(set.id);
    setFeedback(null);

    try {
      const nextCurated = !set.is_curated;
      const res = await fetch('/api/admin/sets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: set.id, isCurated: nextCurated }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.set) {
        setFeedback({ type: 'error', text: data?.error || 'Could not update Explore visibility.' });
        return;
      }

      setSets((prev) => prev.map((item) => (item.id === set.id ? (data.set as AdminManicureSet) : item)));
      setFeedback({
        type: 'success',
        text: nextCurated ? `"${set.title}" published to Explore.` : `"${set.title}" hidden from Explore.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'Failed to update visibility.' });
    } finally {
      setTogglingSetId(null);
    }
  };

  const handleDeleteIds = async (idsToDelete: string[], confirmLabel: string) => {
    if (idsToDelete.length === 0) return;
    if (!confirm(confirmLabel)) return;

    setIsBulkDeleting(true);
    setFeedback(null);

    try {
      const isSingle = idsToDelete.length === 1;
      const res = await fetch(
        isSingle ? `/api/admin/sets?id=${encodeURIComponent(idsToDelete[0])}` : '/api/admin/sets',
        isSingle
          ? { method: 'DELETE' }
          : {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ids: idsToDelete }),
            }
      );

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Could not delete selected looks.' });
        return;
      }

      const deletedSet = new Set(idsToDelete);
      setSets((prev) => prev.filter((item) => !deletedSet.has(item.id)));
      setSelectedIds((prev) => prev.filter((id) => !deletedSet.has(id)));
      setFeedback({
        type: 'success',
        text: `Removed ${idsToDelete.length} ${idsToDelete.length === 1 ? 'look' : 'looks'} from catalog.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'Network error while deleting.' });
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const toggleSelectVisible = () => {
    const visibleIds = visibleSets.map((s) => s.id);
    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl text-stone-900 font-normal">
            Explore &amp; Catalog ({sets.length})
          </h2>
          <p className="text-xs text-stone-500">
            Upload new editorial looks, edit metadata, toggle Explore visibility, or remove designs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="h-9 px-3 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="h-9 px-3.5 rounded-xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition active:scale-95 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Look</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center justify-between border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="p-0.5 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Scope Tabs + Search + Category Select */}
      <div className="bg-white p-3 rounded-2xl border border-stone-200/80 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
            {[
              { id: 'all', label: `All (${sets.length})` },
              { id: 'curated', label: `Explore Curated (${curatedCount})` },
              { id: 'user', label: `User Custom (${userCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setScopeFilter(tab.id as 'all' | 'curated' | 'user');
                  setVisibleLimit(PAGE_BATCH_SIZE);
                }}
                className={`h-8 px-3 rounded-lg text-xs font-medium shrink-0 transition cursor-pointer ${
                  scopeFilter === tab.id
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleLimit(PAGE_BATCH_SIZE);
                }}
                placeholder="Search title, FGL code, category..."
                className="w-full h-9 pl-8 pr-3 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-[#E0246A]"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setVisibleLimit(PAGE_BATCH_SIZE);
              }}
              aria-label="Filter by category"
              className="h-9 px-3 rounded-xl border border-stone-200 text-xs bg-white text-stone-700 focus:outline-none focus:border-[#E0246A] cursor-pointer"
            >
              <option value="all">All Categories ({filteredSets.length} shown)</option>
              <optgroup label="Editorial Collection">
                {editorialCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label} ({categoryCounts[cat.id] || 0})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Classic Explore">
                {classicCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label} ({categoryCounts[cat.id] || 0})
                  </option>
                ))}
              </optgroup>
              <option value="Custom">User Custom ({categoryCounts.Custom || 0})</option>
            </select>
          </div>
        </div>

        {/* Selection / Bulk Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-xs">
          <div className="flex items-center gap-2 text-stone-500">
            <button
              type="button"
              onClick={toggleSelectVisible}
              className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium transition cursor-pointer"
            >
              {visibleSets.length > 0 && visibleSets.every((s) => selectedSet.has(s.id))
                ? 'Unselect Visible'
                : `Select Visible (${visibleSets.length})`}
            </button>
            <span>
              Showing {visibleSets.length} of {filteredSets.length} matching looks
            </span>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2.5 py-1 rounded-lg text-stone-500 hover:bg-stone-100 transition cursor-pointer"
              >
                Clear ({selectedIds.length})
              </button>
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={() =>
                  void handleDeleteIds(
                    selectedIds,
                    `Permanently delete ${selectedIds.length} selected manicure looks?`
                  )
                }
                className="h-7 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
              >
                {isBulkDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                <span>Delete Selected ({selectedIds.length})</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sets Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {visibleSets.map((s) => {
          const isSelected = selectedSet.has(s.id);
          const categoryLabel = EXPLORE_CATEGORY_MAP[s.category]?.label || s.category;
          const isToggling = togglingSetId === s.id;

          return (
            <div
              key={s.id}
              className={`bg-white rounded-2xl border overflow-hidden shadow-2xs flex flex-col justify-between group transition ${
                isSelected ? 'border-[#E0246A] ring-2 ring-[#E0246A]/20' : 'border-stone-200/80'
              }`}
            >
              <div className="relative aspect-[3/4] bg-stone-100 overflow-hidden">
                {s.photo_url ? (
                  <img
                    src={s.photo_url}
                    alt={s.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-102 transition duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs">
                    No image
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => toggleSelect(s.id)}
                  aria-label={`Select ${s.title}`}
                  className={`absolute top-2 left-2 w-6 h-6 rounded-lg flex items-center justify-center border transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#E0246A] border-[#E0246A] text-white'
                      : 'bg-black/45 border-white/40 text-transparent hover:bg-black/70'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                </button>

                <button
                  type="button"
                  disabled={isToggling}
                  onClick={() => void handleToggleCurated(s)}
                  title={s.is_curated ? 'Visible in Explore — click to hide' : 'Hidden from Explore — click to publish'}
                  className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                    s.is_curated
                      ? 'bg-[#E0246A] text-white hover:bg-[#BE185D]'
                      : 'bg-black/65 text-white/90 hover:bg-black/80'
                  }`}
                >
                  {isToggling ? (
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                  ) : s.is_curated ? (
                    <Eye className="w-2.5 h-2.5" />
                  ) : (
                    <EyeOff className="w-2.5 h-2.5" />
                  )}
                  <span>{s.is_curated ? 'Explore' : 'Hidden'}</span>
                </button>

                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-white text-[10px] font-mono">
                  {s.passport_code}
                </span>
              </div>

              <div className="p-3 space-y-2">
                <div>
                  <h4 className="font-semibold text-xs text-stone-900 truncate" title={s.title}>
                    {s.title}
                  </h4>
                  <p className="text-[11px] text-stone-400 truncate">
                    {categoryLabel} • {s.likes_count} likes
                  </p>
                </div>

                <div className="pt-1 flex items-center justify-between border-t border-stone-100">
                  <Link
                    href={`/p/${encodeURIComponent(s.passport_code)}`}
                    target="_blank"
                    className="text-[11px] text-stone-500 hover:text-stone-900 inline-flex items-center gap-1"
                  >
                    Preview <ArrowUpRight className="w-3 h-3" />
                  </Link>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(s)}
                      className="text-stone-400 hover:text-stone-900 transition p-1 cursor-pointer"
                      title="Edit look"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBulkDeleting}
                      onClick={() =>
                        void handleDeleteIds([s.id], `Remove "${s.title}" (${s.passport_code})?`)
                      }
                      className="text-stone-400 hover:text-red-600 transition p-1 cursor-pointer"
                      title="Delete look"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredSets.length === 0 && (
        <div className="bg-white rounded-2xl border border-stone-200/80 p-10 text-center text-xs text-stone-500">
          No manicure sets match this filter.
        </div>
      )}

      {visibleSets.length < filteredSets.length && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE)}
            className="h-9 px-5 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-semibold transition cursor-pointer"
          >
            Load More ({filteredSets.length - visibleSets.length} remaining)
          </button>
        </div>
      )}

      {/* ADD / EDIT LOOK MODAL */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onPaste={handleModalPaste}
        >
          <div className="bg-white rounded-2xl border border-stone-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg text-stone-900 font-semibold">
                {editingSetId ? 'Edit Catalog Look' : 'Add Explore Look'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveSet} className="space-y-3.5">
              {/* Image Upload Dropzone + Preview */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Look Photo (Upload, Drop, or Paste)
                </label>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingImage(true);
                  }}
                  onDragLeave={() => setIsDraggingImage(false)}
                  onDrop={handleModalDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`rounded-xl border-2 border-dashed p-3 transition cursor-pointer flex items-center gap-3 ${
                    isDraggingImage
                      ? 'border-[#E0246A] bg-[#FFF5F8]'
                      : 'border-stone-200 hover:border-stone-300 bg-stone-50/70'
                  }`}
                >
                  <div className="w-16 h-20 rounded-lg bg-stone-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {formPhotoUrl ? (
                      <img src={formPhotoUrl} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <Upload className="w-4 h-4 text-stone-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    {isUploadingImage ? (
                      <div className="flex items-center gap-2 text-xs text-[#E0246A] font-medium">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Uploading to Storage...</span>
                      </div>
                    ) : (
                      <>
                        <p className="text-xs font-medium text-stone-800">
                          Click to upload, drag image here, or Ctrl/Cmd+V paste
                        </p>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          Auto-optimized under 5 MB in the <code className="text-stone-700">designs</code> bucket
                        </p>
                      </>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleImageFile(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Photo URL
                </label>
                <input
                  type="url"
                  required
                  value={formPhotoUrl}
                  onChange={(e) => setFormPhotoUrl(e.target.value)}
                  placeholder="https://xwfazcaxniogiyyaovau.supabase.co/storage/v1/object/public/designs/..."
                  className="w-full h-9 px-3 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-[#E0246A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Design Title
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Sheer Rose Soap Milk"
                    className="w-full h-9 px-3 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-[#E0246A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Explore Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-stone-300 text-xs bg-white focus:outline-none focus:border-[#E0246A]"
                  >
                    <optgroup label="Editorial Collection">
                      {editorialCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Classic Explore">
                      {classicCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </optgroup>
                    <option value="Custom">Custom</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Shape
                  </label>
                  <select
                    value={formShape}
                    onChange={(e) => setFormShape(e.target.value as NailShape)}
                    className="w-full h-9 px-2.5 rounded-xl border border-stone-300 text-xs bg-white capitalize focus:outline-none focus:border-[#E0246A]"
                  >
                    {VALID_SHAPES.map((shape) => (
                      <option key={shape} value={shape}>
                        {shape}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Finish
                  </label>
                  <select
                    value={formFinish}
                    onChange={(e) => setFormFinish(e.target.value as NailFinish)}
                    className="w-full h-9 px-2.5 rounded-xl border border-stone-300 text-xs bg-white capitalize focus:outline-none focus:border-[#E0246A]"
                  >
                    {VALID_FINISHES.map((finish) => (
                      <option key={finish} value={finish}>
                        {finish}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Likes
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formLikes}
                    onChange={(e) => setFormLikes(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full h-9 px-3 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-[#E0246A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Passport Code
                  </label>
                  <input
                    type="text"
                    value={formPassportCode}
                    onChange={(e) => setFormPassportCode(e.target.value)}
                    placeholder="Auto FGL-..."
                    className="w-full h-9 px-2.5 rounded-xl border border-stone-300 text-xs font-mono uppercase focus:outline-none focus:border-[#E0246A]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formIsCurated}
                  onChange={(e) => setFormIsCurated(e.target.checked)}
                  className="rounded border-stone-300 text-[#E0246A] focus:ring-[#E0246A]"
                />
                <span className="text-xs font-medium text-stone-700">
                  Publish in Explore Feed (Curated)
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-9 px-4 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingSet || isUploadingImage}
                  className="h-9 px-5 rounded-xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingSet ? 'Saving...' : editingSetId ? 'Save Changes' : 'Add to Explore'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

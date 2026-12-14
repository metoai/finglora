'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, Hand, ImagePlus, Loader2, UploadCloud } from 'lucide-react';
import { ExploreDesignSet } from '@/types/nail';
import { CURATED_EDITORIAL_DESIGNS } from '@/constants/nail-data';
import { HandCameraCaptureModal } from '@/components/common/HandCameraCaptureModal';
import { IMAGE_ONLY_ERROR, extractImageFileFromDataTransfer, validateImageUploadFile } from '@/lib/imageUpload';

const CATEGORY_TABS = ['All', 'French', 'Glazed', 'Aura', 'Minimal'];

export function UploadInspirationView({
  isAnalyzing,
  extractionError,
  exploreDesigns,
  onSelectExploreDesign,
  onImageSelected,
  onSampleDemoClick,
  onCancel,
}: {
  isAnalyzing: boolean;
  extractionError?: string | null;
  exploreDesigns?: ExploreDesignSet[];
  onSelectExploreDesign: (id: string) => void;
  onImageSelected: (file: File) => void;
  onSampleDemoClick: () => void;
  onCancel?: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [captureError, setCaptureError] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    if (!isAnalyzing || !selectedPhoto) return;
    const url = URL.createObjectURL(selectedPhoto);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [isAnalyzing, selectedPhoto]);

  const designs = exploreDesigns?.length ? exploreDesigns : CURATED_EDITORIAL_DESIGNS;
  const filteredDesigns = React.useMemo(() => {
    if (selectedCategory === 'All') return designs.slice(0, 8);
    const target = selectedCategory.toLowerCase();
    return designs.filter(
      (design) => design.category?.toLowerCase() === target || design.title?.toLowerCase().includes(target)
    ).slice(0, 8);
  }, [designs, selectedCategory]);

  const pickPhoto = async (file: File) => {
    setCaptureError('');
    const validation = await validateImageUploadFile(file, {
      minDimension: 120,
      subject: 'nail photo',
    });
    if (!validation.valid) {
      setCaptureError(validation.reason);
      return;
    }
    setPreviewUrl('');
    setSelectedPhoto(file);
    onImageSelected(file);
  };

  useEffect(() => {
    const handleWindowPaste = (event: ClipboardEvent) => {
      if (isAnalyzing || isCameraModalOpen) return;
      const targetEl = event.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.tagName === 'SELECT' ||
          targetEl.isContentEditable)
      ) {
        return;
      }
      const { file, rejectedNonImage } = extractImageFileFromDataTransfer(event.clipboardData, {
        rejectTextWithoutFiles: false,
      });
      if (file) {
        event.preventDefault();
        void pickPhoto(file);
      } else if (rejectedNonImage) {
        event.preventDefault();
        setCaptureError(IMAGE_ONLY_ERROR);
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  });

  const handleCameraCapture = async (dataUrl: string) => {
    setIsCameraModalOpen(false);
    try {
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      void pickPhoto(new File([blob], 'nail-inspiration.jpg', { type: 'image/jpeg' }));
    } catch {
      setCaptureError('Could not read the camera photo. Take another photo or choose one from your device.');
    }
  };

  if (isAnalyzing) {
    return (
      <div className="mx-auto w-full max-w-lg space-y-5 px-4 py-8 sm:py-12">
        <div role="status" className="space-y-2 text-center">
          <Loader2 aria-hidden="true" className="mx-auto size-5 text-berry motion-safe:animate-spin" />
          <h1 className="font-serif text-2xl font-medium text-stone-900 sm:text-3xl">
            Reading your nail photo
          </h1>
          <p className="text-sm text-stone-600">We’re looking at the colors and details before opening Try On.</p>
        </div>

        <div aria-hidden="true" className="grid grid-cols-2 gap-3 rounded-3xl border border-stone-200 bg-white p-2.5">
          <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-stone-100">
            {previewUrl && <img src={previewUrl} alt="" className="h-full w-full object-cover" />}
          </div>
          <div className="aspect-[3/4] rounded-2xl bg-pink-50 motion-safe:animate-pulse" />
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="mx-auto block min-h-11 rounded-xl px-4 text-sm font-semibold text-stone-700 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
          >
            Cancel
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:py-10 lg:max-w-4xl">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void pickPhoto(file);
        }}
        className="hidden"
      />

      <div className="space-y-2 text-center">
        <h1 className="font-serif text-3xl font-medium tracking-tight text-stone-900 sm:text-4xl">
          Upload Nail Inspiration
        </h1>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-stone-600">
          Pick a photo or screenshot of nails you like. You can preview the look on your hand next.
        </p>
      </div>

      <div
        tabIndex={0}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          const { file, rejectedNonImage } = extractImageFileFromDataTransfer(event.dataTransfer, {
            rejectTextWithoutFiles: true,
          });
          if (file) void pickPhoto(file);
          else if (rejectedNonImage) setCaptureError(IMAGE_ONLY_ERROR);
        }}
        onPaste={(event) => {
          event.stopPropagation();
          const { file, rejectedNonImage } = extractImageFileFromDataTransfer(event.clipboardData, {
            rejectTextWithoutFiles: true,
          });
          if (file) {
            event.preventDefault();
            void pickPhoto(file);
          } else if (rejectedNonImage) {
            event.preventDefault();
            setCaptureError(IMAGE_ONLY_ERROR);
          }
        }}
        className={`flex flex-col items-center gap-4 rounded-3xl border-2 border-dashed p-6 text-center outline-none focus-visible:ring-2 focus-visible:ring-berry sm:p-10 ${
          isDragging ? 'border-berry bg-berry-soft' : 'border-stone-300 bg-white'
        }`}
      >
        <div className="grid size-14 place-items-center rounded-2xl bg-berry-soft text-berry-dark">
          <ImagePlus aria-hidden="true" className="size-6" strokeWidth={1.5} />
        </div>
        <p className="text-sm text-stone-600">Drag &amp; drop, paste, or choose a nail photo.</p>
        <div className="grid w-full max-w-sm grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-berry px-2 text-xs font-semibold text-white hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry sm:text-sm"
          >
            <UploadCloud aria-hidden="true" className="size-4 shrink-0" />
            Choose Photo
          </button>
          <button
            type="button"
            onClick={() => setIsCameraModalOpen(true)}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry sm:text-sm"
          >
            <Camera aria-hidden="true" className="size-4 shrink-0" />
            Take Photo
          </button>
        </div>
      </div>

      {(captureError || extractionError) && (
        <p role="alert" className="mx-auto max-w-md rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {captureError || extractionError}
        </p>
      )}

      <div className="space-y-4 border-t border-stone-200 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-medium text-stone-900 sm:text-2xl">Trending Looks</h2>
          <button type="button" onClick={onSampleDemoClick} className="min-h-10 px-2 text-sm font-semibold text-berry-dark hover:underline">
            Try a Sample
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORY_TABS.map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
              className={`min-h-9 rounded-xl border px-3 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry ${
                selectedCategory === category ? 'border-berry bg-berry text-white' : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {filteredDesigns.length === 0 && <p className="text-sm text-stone-600">No looks in this category yet.</p>}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filteredDesigns.map((design, index) => {
            const hideClass = index >= 6 ? 'hidden lg:block' : index >= 4 ? 'hidden sm:block' : '';
            return (
              <button
                key={design.id}
                type="button"
                onClick={() => onSelectExploreDesign(exploreDesigns?.length ? design.id : design.photoUrl || design.id)}
                className={`group relative aspect-[3/4] overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry ${hideClass}`}
              >
                <img
                  src={design.photoUrl || '/assets/showcase/inspo-bordeaux.webp'}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute inset-x-2.5 bottom-2.5 space-y-1.5">
                  <span className="block truncate text-xs font-semibold text-white">{design.title}</span>
                  <span className="flex h-8 items-center justify-center gap-1.5 rounded-xl bg-white text-xs font-semibold text-stone-900">
                    <Hand aria-hidden="true" className="size-3.5 text-berry" />
                    Try On
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {isCameraModalOpen && (
        <HandCameraCaptureModal
          isOpen
          purpose="inspiration"
          onClose={() => setIsCameraModalOpen(false)}
          onCaptureHand={handleCameraCapture}
          onUploadFileFallback={(file) => {
            setIsCameraModalOpen(false);
            pickPhoto(file);
          }}
        />
      )}
    </div>
  );
}

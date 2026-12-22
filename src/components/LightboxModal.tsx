import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FlipHorizontal2,
  Grid3X3,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CarViewItem } from '../data/carViews';
import { clampZoomLevel, mapLightboxKey } from '../utils/turnaround';
import { StudioImage } from './StudioImage';
import { TurnaroundGridOverlay } from './TurnaroundGridOverlay';

interface LightboxModalProps {
  view: CarViewItem | null;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onDownload: (view: CarViewItem) => void;
}

export function LightboxModal({
  view,
  onClose,
  onPrev,
  onNext,
  onDownload,
}: LightboxModalProps) {
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(false);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setZoom(1);
  }, [view?.id]);

  useEffect(() => {
    if (!view) return;

    const handleKey = (event: KeyboardEvent) => {
      const action = mapLightboxKey(event.key);
      if (action === 'close') {
        onClose();
      } else if (action === 'next') {
        onNext();
      } else if (action === 'prev') {
        onPrev();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [view, onClose, onNext, onPrev]);

  if (!view) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#161113]/95 text-white backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`بزرگ‌نمایی ${view.title}`}
    >
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span
            dir="ltr"
            className="inline-block font-mono text-xs font-semibold text-[#F472B6] tabular-nums"
          >
            {view.angleCode}
          </span>
          <h2 className="truncate text-sm font-semibold text-white">{view.title}</h2>
          <span className="hidden text-xs text-white/60 sm:inline">
            — {view.subtitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoomLevel(z - 0.5))}
            disabled={zoom <= 1}
            aria-label="کوچک‌نمایی"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white transition-colors hover:bg-white/15 disabled:opacity-35"
          >
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="w-12 text-center font-mono text-xs tabular-nums text-white/80">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoomLevel(z + 0.5))}
            disabled={zoom >= 3}
            aria-label="بزرگ‌نمایی بیشتر"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white transition-colors hover:bg-white/15 disabled:opacity-35"
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="بازنشانی اندازه تصویر"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white transition-colors hover:bg-white/15"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowGrid((prev) => !prev)}
            aria-pressed={showGrid}
            aria-label="شبکه مرجع در بزرگ‌نمایی"
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              showGrid
                ? 'border-[#F472B6] bg-[#C2185B] text-white'
                : 'border-white/15 bg-white/5 text-white hover:bg-white/15'
            }`}
          >
            <Grid3X3 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setFlipped((prev) => !prev)}
            aria-pressed={flipped}
            aria-label="برعکس کردن افقی در بزرگ‌نمایی"
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              flipped
                ? 'border-[#F472B6] bg-[#C2185B] text-white'
                : 'border-white/15 bg-white/5 text-white hover:bg-white/15'
            }`}
          >
            <FlipHorizontal2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDownload(view)}
            aria-label={`دانلود ${view.title}`}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-white transition-colors hover:bg-white/15"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">دانلود</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پیش‌نمایش تمام‌صفحه"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#1F181B] transition-colors hover:bg-white/90"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Zoom Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8">
        <div className="relative max-h-full max-w-6xl overflow-hidden rounded-xl border border-white/10">
          <StudioImage
            src={view.imageUrl}
            alt={view.title}
            title={view.title}
            flipped={flipped}
            zoom={zoom}
            objectFit="contain"
            className="max-h-[76vh] w-full"
            imgClassName="max-h-[76vh] w-auto"
          />
          <TurnaroundGridOverlay visible={showGrid} />
        </div>

        <button
          type="button"
          onClick={onPrev}
          aria-label="نمای قبلی در بزرگ‌نمایی"
          className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1F181B] shadow-lg transition-colors hover:bg-white"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="نمای بعدی در بزرگ‌نمایی"
          className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1F181B] shadow-lg transition-colors hover:bg-white"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Bottom Note */}
      <div className="border-t border-white/12 px-6 py-3 text-center text-xs text-white/70">
        {view.notes}
      </div>
    </div>
  );
}

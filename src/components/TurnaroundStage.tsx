import {
  ChevronLeft,
  ChevronRight,
  Download,
  FlipHorizontal2,
  Grid3X3,
  Maximize2,
  SplitSquareHorizontal,
} from 'lucide-react';
import type { CarViewItem, ViewCategory } from '../data/carViews';
import { ORIGINAL_REFERENCE_URL } from '../data/carViews';
import { clampComparePercent, formatFaNumber } from '../utils/turnaround';
import { StudioImage } from './StudioImage';
import { TurnaroundGridOverlay } from './TurnaroundGridOverlay';

interface TurnaroundStageProps {
  views: CarViewItem[];
  allViews: CarViewItem[];
  activeView: CarViewItem;
  category: ViewCategory;
  onCategoryChange: (cat: ViewCategory) => void;
  onSelectView: (id: string) => void;
  onPrev: () => void;
  onNext: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  flipped: boolean;
  onToggleFlip: () => void;
  compareMode: boolean;
  onToggleCompare: () => void;
  comparePercent: number;
  onComparePercentChange: (pct: number) => void;
  onOpenLightbox: (id: string) => void;
  onDownload: (view: CarViewItem) => void;
}

const FILTER_OPTIONS: { id: ViewCategory; label: string }[] = [
  { id: 'all', label: 'همه نماها' },
  { id: 'orthographic', label: 'ارتوگرافیک' },
  { id: 'perspective', label: 'پرسپکتیو' },
];

export function TurnaroundStage({
  views,
  allViews,
  activeView,
  category,
  onCategoryChange,
  onSelectView,
  onPrev,
  onNext,
  showGrid,
  onToggleGrid,
  flipped,
  onToggleFlip,
  compareMode,
  onToggleCompare,
  comparePercent,
  onComparePercentChange,
  onOpenLightbox,
  onDownload,
}: TurnaroundStageProps) {
  const activeIndexInAll = allViews.findIndex((item) => item.id === activeView.id);
  const canCompare = !activeView.isOriginal;
  const effectiveCompare = compareMode && canCompare;

  return (
    <section id="interactive-stage" className="scroll-mt-24">
      {/* Compact editorial intro */}
      <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[#E7DEDA] pb-4 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <p className="mb-2 text-xs font-medium text-[#65575D]">
            مرجع مدل‌سازی سه‌بعدی
            <span className="mx-2 text-[#C2185B]" aria-hidden="true">
              ·
            </span>
            ۶ نمای جدید بدون فضای داخل
            <span className="mx-2 text-[#C2185B]" aria-hidden="true">
              ·
            </span>
            امکان‌سنجی Three.js
          </p>
          <h1
            className="text-3xl font-bold leading-tight tracking-tight text-[#1F181B] md:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            نمای کامل چندجهته لورایدر ۶۴ گل‌دار
          </h1>
        </div>

        {/* Category segmented control */}
        <div
          className="flex w-fit items-center gap-1 rounded-lg bg-[#F3EEEB] p-1"
          role="tablist"
          aria-label="فیلتر نوع نما"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = category === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onCategoryChange(option.id)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-[#1F181B] shadow-xs'
                    : 'text-[#65575D] hover:text-[#1F181B]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Stage Surface */}
      <div className="overflow-hidden rounded-2xl border border-[#E7DEDA] bg-white">
        {/* Stage Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7DEDA] px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 text-sm">
            <span
              dir="ltr"
              className="inline-block font-mono text-xs font-semibold text-[#C2185B] tabular-nums"
            >
              {activeView.angleCode}
            </span>
            <span className="text-[#E7DEDA]" aria-hidden="true">
              |
            </span>
            <h2 className="truncate font-semibold text-[#1F181B]">{activeView.title}</h2>
            <span className="hidden text-xs text-[#65575D] lg:inline">
              — {activeView.categoryLabel} · {activeView.sourceLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleGrid}
              aria-pressed={showGrid}
              aria-label="نمایش یا مخفی کردن شبکه مرجع ارتوگرافیک"
              className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                showGrid
                  ? 'border-[#C2185B] bg-[#C2185B]/8 text-[#9E1349]'
                  : 'border-[#E7DEDA] bg-white text-[#4A3E43] hover:bg-[#FAF8F7]'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>شبکه مرجع</span>
            </button>

            <button
              type="button"
              onClick={onToggleFlip}
              aria-pressed={flipped}
              aria-label="برعکس کردن افقی تصویر برای بررسی تقارن"
              className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                flipped
                  ? 'border-[#C2185B] bg-[#C2185B]/8 text-[#9E1349]'
                  : 'border-[#E7DEDA] bg-white text-[#4A3E43] hover:bg-[#FAF8F7]'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>آینه‌ای</span>
            </button>

            <button
              type="button"
              onClick={onToggleCompare}
              disabled={!canCompare}
              aria-pressed={effectiveCompare}
              aria-label="مقایسه کشویی با تصویر مرجع اصلی"
              className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                effectiveCompare
                  ? 'border-[#C2185B] bg-[#C2185B]/8 text-[#9E1349]'
                  : 'border-[#E7DEDA] bg-white text-[#4A3E43] hover:bg-[#FAF8F7]'
              }`}
            >
              <SplitSquareHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>مقایسه با اصلی</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenLightbox(activeView.id)}
              aria-label="بازکردن تصویر در حالت بزرگ‌نمایی تمام‌صفحه"
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#E7DEDA] bg-white px-3 py-1.5 text-xs font-medium text-[#4A3E43] transition-colors hover:bg-[#FAF8F7]"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>بزرگ‌نمایی</span>
            </button>
          </div>
        </div>

        {/* Viewport Media Frame */}
        <div
          className="relative h-[300px] w-full overflow-hidden bg-gradient-to-b from-[#FF945D] via-[#FE815F] to-[#F56D65] sm:h-[400px] lg:h-[430px]"
          data-testid="turnaround-stage-frame"
          data-active-view={activeView.id}
          data-compare-active={effectiveCompare ? 'true' : 'false'}
        >
          {/* Base generated (or active) image */}
          <StudioImage
            src={activeView.imageUrl}
            alt={activeView.title}
            title={activeView.title}
            flipped={flipped}
            objectFit="contain"
            className="h-full w-full"
          />

          {/* Optional Compare Overlay with Original Reference */}
          {effectiveCompare && (
            <>
              <div
                className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-b from-[#FF9966] via-[#FE8562] to-[#FA6E66]"
                style={{
                  clipPath: `inset(0 ${100 - comparePercent}% 0 0)`,
                }}
              >
                <StudioImage
                  src={ORIGINAL_REFERENCE_URL}
                  alt="تصویر مرجع اصلی پینترست"
                  title="مرجع اصلی"
                  objectFit="contain"
                  className="h-full w-full"
                />
              </div>

              {/* Divider bar */}
              <div
                className="pointer-events-none absolute bottom-0 top-0 z-10 w-[2px] bg-white shadow-[0_0_8px_rgba(0,0,0,0.35)]"
                style={{ left: `${comparePercent}%` }}
                aria-hidden="true"
              >
                <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#1F181B] shadow-md">
                  <SplitSquareHorizontal className="h-4 w-4" />
                </div>
              </div>

              {/* Labels */}
              <div className="pointer-events-none absolute bottom-4 left-4 z-10 rounded-md bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                مرجع اصلی
              </div>
              <div
                dir="ltr"
                className="pointer-events-none absolute bottom-4 right-4 z-10 rounded-md bg-black/55 px-2.5 py-1 font-mono text-xs font-medium text-white backdrop-blur-xs"
              >
                {activeView.angleCode}
              </div>

              {/* Accessible Range Slider spanning the viewport */}
              <input
                type="range"
                min={0}
                max={100}
                step={0.5}
                value={comparePercent}
                onChange={(e) => onComparePercentChange(clampComparePercent(Number(e.target.value)))}
                aria-label="لغزنده مقایسه تصویر جدید با تصویر مرجع اصلی"
                className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
              />
            </>
          )}

          {/* Orthographic grid overlay */}
          <TurnaroundGridOverlay visible={showGrid} />

          {/* Prev / Next Navigation Arrows */}
          <button
            type="button"
            onClick={onPrev}
            aria-label="نمای قبلی"
            className="absolute right-3 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1F181B] shadow-sm transition-colors hover:bg-white sm:right-5"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="نمای بعدی"
            className="absolute left-3 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1F181B] shadow-sm transition-colors hover:bg-white sm:left-5"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Active View Description Footer */}
        <div className="flex flex-col justify-between gap-4 border-t border-[#E7DEDA] px-4 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#1F181B]">{activeView.modelingUse}</p>
            <p className="max-w-3xl text-xs leading-relaxed text-[#65575D]">{activeView.notes}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="font-mono text-xs text-[#65575D] tabular-nums">
              {formatFaNumber(activeIndexInAll + 1)} / {formatFaNumber(allViews.length)}
            </span>
            <button
              type="button"
              onClick={() => onDownload(activeView)}
              className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#1F181B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#382C31]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>دانلود این نما</span>
            </button>
          </div>
        </div>
      </div>

      {/* Thumbnail Turnaround Strip */}
      <div
        className="no-scrollbar mt-4 flex gap-3 overflow-x-auto pb-2"
        aria-label="انتخاب زاویه خودرو"
      >
        {views.map((view) => {
          const isSelected = view.id === activeView.id;
          return (
            <button
              key={view.id}
              type="button"
              onClick={() => onSelectView(view.id)}
              aria-pressed={isSelected}
              className={`group flex w-40 shrink-0 flex-col overflow-hidden rounded-xl border bg-white text-right transition-all duration-150 sm:w-44 ${
                isSelected
                  ? 'border-[#C2185B] ring-1 ring-[#C2185B]/30'
                  : 'border-[#E7DEDA] hover:border-[#C7B7B0]'
              }`}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-b from-[#FF9966] to-[#FA6E66]">
                <StudioImage
                  src={view.imageUrl}
                  alt={view.title}
                  title={view.angleCode}
                  objectFit="contain"
                  className="h-full w-full"
                  imgClassName="transition-transform duration-200 group-hover:scale-[1.03]"
                />
              </div>
              <div className="flex flex-col gap-0.5 px-3 py-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    dir="ltr"
                    className={`inline-block font-mono font-semibold tabular-nums ${
                      isSelected ? 'text-[#C2185B]' : 'text-[#65575D]'
                    }`}
                  >
                    {view.angleCode}
                  </span>
                  <span className="text-[#65575D]">{view.categoryLabel}</span>
                </div>
                <span className="truncate text-xs font-medium text-[#1F181B]">
                  {view.title}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

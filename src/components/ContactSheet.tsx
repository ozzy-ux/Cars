import { Download, Expand } from 'lucide-react';
import type { CarViewItem } from '../data/carViews';
import { StudioImage } from './StudioImage';

interface ContactSheetProps {
  views: CarViewItem[];
  activeViewId: string;
  onSelectForStage: (id: string) => void;
  onOpenLightbox: (id: string) => void;
  onDownload: (view: CarViewItem) => void;
}

export function ContactSheet({
  views,
  activeViewId,
  onSelectForStage,
  onOpenLightbox,
  onDownload,
}: ContactSheetProps) {
  return (
    <section id="all-angles" className="scroll-mt-24 pt-20">
      <div className="mb-8 flex flex-col justify-between gap-3 border-b border-[#E7DEDA] pb-5 md:flex-row md:items-end">
        <div>
          <p className="mb-1.5 text-xs font-medium text-[#65575D]">
            بررسی هماهنگی بصری
            <span className="mx-2 text-[#C2185B]" aria-hidden="true">
              ·
            </span>
            ۷ فایل آماده استفاده
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-[#1F181B]">
            شیت کامل زوایا کنار هم
          </h2>
        </div>
        <p className="max-w-md text-sm text-[#65575D]">
          روی هر کارت کلیک کنید تا آن نما در بخش پیش‌نمایش اصلی باز شود، یا با آیکون بزرگ‌نمایی جزئیات را در ابعاد کامل ببینید.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {views
          .filter((view) => !view.isOriginal)
          .map((view) => {
            const isActive = view.id === activeViewId;
            return (
              <article
                key={view.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-colors ${
                  isActive ? 'border-[#C2185B]' : 'border-[#E7DEDA] hover:border-[#C7B7B0]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectForStage(view.id)}
                  className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-b from-[#FF945D] to-[#F56D65] text-right"
                  aria-label={`انتخاب ${view.title} در نمایشگر اصلی`}
                >
                  <StudioImage
                    src={view.imageUrl}
                    alt={view.title}
                    title={view.title}
                    objectFit="contain"
                    className="h-full w-full"
                    imgClassName="transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </button>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#65575D]">
                      <span
                        dir="ltr"
                        className="inline-block font-mono font-semibold text-[#C2185B] tabular-nums"
                      >
                        {view.angleCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{view.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{view.sourceLabel}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#1F181B]">{view.title}</h3>
                    <p className="text-xs leading-relaxed text-[#65575D]">{view.modelingUse}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[#F0EAE6] pt-3">
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(view.id)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-[#1F181B] transition-colors hover:bg-[#FAF8F7] hover:text-[#C2185B]"
                    >
                      <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>بازکردن کامل</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDownload(view)}
                      aria-label={`دانلود ${view.title}`}
                      className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-[#65575D] transition-colors hover:bg-[#FAF8F7] hover:text-[#1F181B]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>دانلود</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
      </div>

      {/* Original Pinterest Reference Card (Full Width, Balanced Below 3x2 Grid) */}
      {views
        .filter((view) => view.isOriginal)
        .map((view) => {
          const isActive = view.id === activeViewId;
          return (
            <article
              key={view.id}
              className={`mt-6 grid grid-cols-1 overflow-hidden rounded-2xl border bg-white transition-colors md:grid-cols-12 ${
                isActive ? 'border-[#C2185B]' : 'border-[#E7DEDA] hover:border-[#C7B7B0]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectForStage(view.id)}
                className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-b from-[#FF945D] to-[#F56D65] md:col-span-5 md:aspect-auto md:h-full"
                aria-label={`انتخاب ${view.title} در نمایشگر اصلی`}
              >
                <StudioImage
                  src={view.imageUrl}
                  alt={view.title}
                  title={view.title}
                  objectFit="contain"
                  className="h-full w-full"
                />
              </button>
              <div className="flex flex-col justify-between gap-4 p-6 md:col-span-7">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#65575D]">
                    <span
                      dir="ltr"
                      className="inline-block font-mono font-semibold text-[#C2185B] tabular-nums"
                    >
                      {view.angleCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{view.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{view.sourceLabel}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#1F181B]">{view.title}</h3>
                  <p className="text-sm leading-relaxed text-[#65575D]">{view.modelingUse}</p>
                  <p className="text-xs leading-relaxed text-[#65575D]">{view.notes}</p>
                </div>
                <div className="flex items-center gap-3 border-t border-[#F0EAE6] pt-4">
                  <button
                    type="button"
                    onClick={() => onOpenLightbox(view.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E7DEDA] px-3.5 py-1.5 text-xs font-medium text-[#1F181B] transition-colors hover:bg-[#FAF8F7]"
                  >
                    <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>بازکردن کامل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(view)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-[#65575D] transition-colors hover:bg-[#FAF8F7] hover:text-[#1F181B]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>دانلود مرجع</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
    </section>
  );
}

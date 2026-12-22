import { useCallback, useMemo, useState } from 'react';
import {
  CAR_VIEWS,
  type CarViewItem,
  type ViewCategory,
  type WorkflowId,
} from './data/carViews';
import { filterCarViews, stepViewIndex } from './utils/turnaround';
import { LowriderViewport3D } from './components/LowriderViewport3D';
import { TurnaroundStage } from './components/TurnaroundStage';
import { ContactSheet } from './components/ContactSheet';
import { FeasibilitySection } from './components/FeasibilitySection';
import { LightboxModal } from './components/LightboxModal';

type WorkspaceMode = 'blockout-3d' | 'references';

const MODULE_STATUS_CARDS = [
  {
    step: '01.',
    name: 'بدنه و گلگیرها',
    modulePath: 'buildBody.ts',
    detail: 'پروفیل کشیده و Bevelدار با برش قوس چرخ جلو، دامن گلگیر عقب و محل نوار گل‌دار جانبی.',
    status: 'بلاک‌اوت آماده',
  },
  {
    step: '02.',
    name: 'کابین بلند و شیشه مات',
    modulePath: 'buildCabin.ts',
    detail: 'ذوزنقه کاریکاتوری با شیشه غیرشفاف یاسی (بدون داخل)، ستون C گل‌دار و قاب کروم.',
    status: 'بلاک‌اوت آماده',
  },
  {
    step: '03.',
    name: 'سپرها، جلوپنجره و چراغ‌ها',
    modulePath: 'buildFascia.ts',
    detail: 'جلوپنجره شبکه‌ای، ۴ چراغ جلو، ۶ چراغ دایره‌ای عقب، پلاک‌ها و اگزوز دوقلو.',
    status: 'بلاک‌اوت آماده',
  },
  {
    step: '04.',
    name: 'چرخ‌های پره‌ای دورسفید',
    modulePath: 'buildWheel.ts',
    detail: 'چهار چرخ کوچک کاملاً هم‌تراز روی زمین با دیسک پره و رینگ عمیق کرومی.',
    status: 'بلاک‌اوت آماده',
  },
];

export default function App() {
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('blockout-3d');
  const [category, setCategory] = useState<ViewCategory>('all');
  const [activeViewId, setActiveViewId] = useState<string>(CAR_VIEWS[0].id);
  const [showGrid, setShowGrid] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [comparePercent, setComparePercent] = useState(50);
  const [lightboxViewId, setLightboxViewId] = useState<string | null>(null);
  const [workflow, setWorkflow] = useState<WorkflowId>('blender-glb');
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const filteredViews = useMemo(
    () => filterCarViews(CAR_VIEWS, category),
    [category],
  );

  const activeView = useMemo(() => {
    return (
      filteredViews.find((view) => view.id === activeViewId) ||
      filteredViews[0] ||
      CAR_VIEWS[0]
    );
  }, [filteredViews, activeViewId]);

  const lightboxView = useMemo(() => {
    if (!lightboxViewId) return null;
    return CAR_VIEWS.find((view) => view.id === lightboxViewId) || null;
  }, [lightboxViewId]);

  const handleCategoryChange = useCallback(
    (nextCategory: ViewCategory) => {
      setCategory(nextCategory);
      const nextList = filterCarViews(CAR_VIEWS, nextCategory);
      if (nextList.length > 0 && !nextList.some((v) => v.id === activeViewId)) {
        setActiveViewId(nextList[0].id);
      }
    },
    [activeViewId],
  );

  const handlePrevStage = useCallback(() => {
    const idx = filteredViews.findIndex((v) => v.id === activeView.id);
    const nextIdx = stepViewIndex(idx, filteredViews.length, -1);
    setActiveViewId(filteredViews[nextIdx].id);
  }, [filteredViews, activeView.id]);

  const handleNextStage = useCallback(() => {
    const idx = filteredViews.findIndex((v) => v.id === activeView.id);
    const nextIdx = stepViewIndex(idx, filteredViews.length, 1);
    setActiveViewId(filteredViews[nextIdx].id);
  }, [filteredViews, activeView.id]);

  const handlePrevLightbox = useCallback(() => {
    if (!lightboxViewId) return;
    const idx = CAR_VIEWS.findIndex((v) => v.id === lightboxViewId);
    const nextIdx = stepViewIndex(idx, CAR_VIEWS.length, -1);
    setLightboxViewId(CAR_VIEWS[nextIdx].id);
  }, [lightboxViewId]);

  const handleNextLightbox = useCallback(() => {
    if (!lightboxViewId) return;
    const idx = CAR_VIEWS.findIndex((v) => v.id === lightboxViewId);
    const nextIdx = stepViewIndex(idx, CAR_VIEWS.length, 1);
    setLightboxViewId(CAR_VIEWS[nextIdx].id);
  }, [lightboxViewId]);

  const handleSelectFromGrid = useCallback((id: string) => {
    setWorkspaceMode('references');
    setCategory('all');
    setActiveViewId(id);
    window.setTimeout(() => {
      const stageEl = document.getElementById('interactive-stage');
      if (stageEl) {
        stageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  }, []);

  const handleJumpToReferenceByCode = useCallback((angleCode: string) => {
    const matched = CAR_VIEWS.find((v) => v.angleCode === angleCode) || CAR_VIEWS[0];
    setWorkspaceMode('references');
    setCategory('all');
    setActiveViewId(matched.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateSection = useCallback((mode: WorkspaceMode, sectionId: string) => {
    setWorkspaceMode(mode);
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 50);
  }, []);

  const handleDownload = useCallback((view: CarViewItem) => {
    const link = document.createElement('a');
    link.href = view.imageUrl;
    link.download = `lowrider-64-${view.id}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setDownloadNotice(`فایل «${view.title}» برای دانلود آماده شد.`);
    window.setTimeout(() => {
      setDownloadNotice((prev) =>
        prev === `فایل «${view.title}» برای دانلود آماده شد.` ? null : prev,
      );
    }, 2800);
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF8F7] text-[#1F181B]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E7DEDA] bg-[#FAF8F7]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line brand mark */}
          <button
            type="button"
            onClick={() => navigateSection('blockout-3d', 'threejs-blockout')}
            className="whitespace-nowrap shrink-0 text-base font-bold tracking-tight text-[#1F181B]"
          >
            لورایدر ۶۴ · Three.js
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            className="hidden items-center gap-6 text-sm font-medium text-[#65575D] md:flex"
            aria-label="ناوبری صفحه"
          >
            <button
              type="button"
              onClick={() => navigateSection('blockout-3d', 'threejs-blockout')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                workspaceMode === 'blockout-3d'
                  ? 'font-semibold text-[#C2185B]'
                  : 'hover:text-[#1F181B]'
              }`}
            >
              بلاک‌اوت سه‌بعدی
            </button>
            <button
              type="button"
              onClick={() => navigateSection('references', 'interactive-stage')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                workspaceMode === 'references'
                  ? 'font-semibold text-[#C2185B]'
                  : 'hover:text-[#1F181B]'
              }`}
            >
              تصاویر مرجع
            </button>
            <button
              type="button"
              onClick={() => navigateSection('references', 'all-angles')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1F181B]"
            >
              شیت زوایا
            </button>
            <button
              type="button"
              onClick={() => navigateSection('references', 'threejs-feasibility')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1F181B]"
            >
              تحلیل فنی
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() =>
                workspaceMode === 'blockout-3d'
                  ? setWorkspaceMode('references')
                  : setWorkspaceMode('blockout-3d')
              }
              className="min-h-[40px] whitespace-nowrap shrink-0 rounded-lg bg-[#C2185B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#9E1349]"
            >
              {workspaceMode === 'blockout-3d' ? 'مقایسه با تصاویر مرجع' : 'بازگشت به سه‌بعدی'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-20 pt-7 sm:px-6 lg:px-8">
        {workspaceMode === 'blockout-3d' ? (
          <div className="space-y-8">
            {/* Compact Stage Header & Primary Mode Switch */}
            <div className="flex flex-col justify-between gap-4 border-b border-[#E7DEDA] pb-5 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="mb-1.5 text-xs font-medium text-[#65575D]">
                  مرحله اول از سه
                  <span className="mx-2 text-[#C2185B]" aria-hidden="true">
                    ·
                  </span>
                  معماری ماژولار Three.js خالص
                  <span className="mx-2 text-[#C2185B]" aria-hidden="true">
                    ·
                  </span>
                  قابل چرخش ۳۶۰ درجه
                </p>
                <h1
                  className="text-3xl font-bold leading-tight tracking-tight text-[#1F181B] md:text-4xl"
                  style={{ textWrap: 'balance' }}
                >
                  بلاک‌اوت تعاملی لورایدر ۶۴ گل‌دار
                </h1>
              </div>

              {/* Clean segmented workspace switch */}
              <div
                className="flex w-fit items-center gap-1 rounded-lg bg-[#F3EEEB] p-1"
                role="tablist"
                aria-label="بخش کاری"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={true}
                  onClick={() => setWorkspaceMode('blockout-3d')}
                  className="whitespace-nowrap shrink-0 rounded-md bg-white px-3.5 py-2 text-xs font-medium text-[#1F181B] shadow-xs"
                >
                  بلاک‌اوت سه‌بعدی
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  onClick={() => setWorkspaceMode('references')}
                  className="whitespace-nowrap shrink-0 rounded-md px-3.5 py-2 text-xs font-medium text-[#65575D] transition-colors hover:text-[#1F181B]"
                >
                  تصاویر مرجع
                </button>
              </div>
            </div>

            {/* Live Interactive Three.js Blockout Stage */}
            <LowriderViewport3D onCompareReference={handleJumpToReferenceByCode} />

            {/* Clean 4-Column Modular Architecture Strip */}
            <section className="pt-4" aria-label="وضعیت ماژول‌های بلاک‌اوت">
              <div className="mb-5 flex flex-col justify-between gap-2 border-b border-[#E7DEDA] pb-3 sm:flex-row sm:items-baseline">
                <h2 className="text-lg font-bold tracking-tight text-[#1F181B]">
                  ۴ ماژول جداگانه ساخته‌شده در فاز اول
                </h2>
                <p className="text-xs text-[#65575D]">
                  هر بخش فایل مستقل خودش را دارد تا در فاز دوم بدون به‌هم‌ریختن تناسبات، جداگانه پولیش شود.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {MODULE_STATUS_CARDS.map((card) => (
                  <div
                    key={card.modulePath}
                    className="flex flex-col justify-between rounded-xl border border-[#E7DEDA] bg-white p-5"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs text-[#65575D]">
                        <span
                          dir="ltr"
                          className="font-mono font-semibold text-[#C2185B] tabular-nums"
                        >
                          {card.step}
                        </span>
                        <span>{card.status}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#1F181B]">{card.name}</h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#65575D]">{card.detail}</p>
                    </div>
                    <p
                      dir="ltr"
                      className="mt-4 border-t border-[#F0EAE6] pt-2.5 text-left font-mono text-[11px] text-[#65575D]"
                    >
                      src/three/parts/{card.modulePath}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <>
            <TurnaroundStage
              views={filteredViews}
              allViews={CAR_VIEWS}
              activeView={activeView}
              category={category}
              onCategoryChange={handleCategoryChange}
              onSelectView={setActiveViewId}
              onPrev={handlePrevStage}
              onNext={handleNextStage}
              showGrid={showGrid}
              onToggleGrid={() => setShowGrid((prev) => !prev)}
              flipped={flipped}
              onToggleFlip={() => setFlipped((prev) => !prev)}
              compareMode={compareMode}
              onToggleCompare={() => setCompareMode((prev) => !prev)}
              comparePercent={comparePercent}
              onComparePercentChange={setComparePercent}
              onOpenLightbox={setLightboxViewId}
              onDownload={handleDownload}
            />

            <ContactSheet
              views={CAR_VIEWS}
              activeViewId={activeView.id}
              onSelectForStage={handleSelectFromGrid}
              onOpenLightbox={setLightboxViewId}
              onDownload={handleDownload}
            />

            <FeasibilitySection
              workflow={workflow}
              onWorkflowChange={setWorkflow}
            />
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E7DEDA] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-[#65575D] sm:flex-row sm:px-6 lg:px-8">
          <p>پروژه لورایدر ۶۴ گل‌دار · فاز ۱ (بلاک‌اوت ماژولار Three.js) و مجموعه تصاویر مرجع</p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="whitespace-nowrap font-medium text-[#1F181B] transition-colors hover:text-[#C2185B]"
          >
            بازگشت به بالای صفحه
          </button>
        </div>
      </footer>

      {/* Quiet ephemeral download notice */}
      {downloadNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 rounded-lg border border-[#E7DEDA] bg-[#1F181B] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {downloadNotice}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      <LightboxModal
        view={lightboxView}
        onClose={() => setLightboxViewId(null)}
        onPrev={handlePrevLightbox}
        onNext={handleNextLightbox}
        onDownload={handleDownload}
      />
    </div>
  );
}

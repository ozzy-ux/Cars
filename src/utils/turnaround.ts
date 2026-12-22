import type { CarViewItem, PartFeasibility, ViewCategory, WorkflowId } from '../data/carViews';

export function filterCarViews(views: CarViewItem[], category: ViewCategory): CarViewItem[] {
  if (category === 'all') {
    return views;
  }
  return views.filter((view) => view.category === category);
}

export function stepViewIndex(currentIndex: number, total: number, delta: number): number {
  if (total <= 0) {
    return 0;
  }
  return ((currentIndex + delta) % total + total) % total;
}

export function clampComparePercent(value: number): number {
  if (!Number.isFinite(value)) {
    return 50;
  }
  return Math.min(100, Math.max(0, Math.round(value * 10) / 10));
}

export function clampZoomLevel(value: number): number {
  if (!Number.isFinite(value)) {
    return 1;
  }
  return Math.min(3, Math.max(1, Math.round(value * 100) / 100));
}

export function mapLightboxKey(key: string): 'close' | 'prev' | 'next' | 'none' {
  switch (key) {
    case 'Escape':
      return 'close';
    case 'ArrowLeft':
      return 'next';
    case 'ArrowRight':
      return 'prev';
    default:
      return 'none';
  }
}

export function calculateTriangleBudget(
  parts: PartFeasibility[],
  workflow: WorkflowId,
): { total: number; formatted: string } {
  const total = parts.reduce((sum, part) => {
    return sum + (workflow === 'blender-glb' ? part.trianglesBlender : part.trianglesProcedural);
  }, 0);
  return {
    total,
    formatted: new Intl.NumberFormat('fa-IR').format(total),
  };
}

export function formatFaNumber(value: number): string {
  return new Intl.NumberFormat('fa-IR').format(value);
}

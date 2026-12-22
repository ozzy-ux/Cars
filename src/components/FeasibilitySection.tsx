import { Check } from 'lucide-react';
import {
  PARTS_FEASIBILITY,
  REFERENCE_NOTES,
  WORKFLOW_OPTIONS,
  type WorkflowId,
} from '../data/carViews';
import { calculateTriangleBudget, formatFaNumber } from '../utils/turnaround';

interface FeasibilitySectionProps {
  workflow: WorkflowId;
  onWorkflowChange: (wf: WorkflowId) => void;
}

export function FeasibilitySection({ workflow, onWorkflowChange }: FeasibilitySectionProps) {
  const activeWorkflow =
    WORKFLOW_OPTIONS.find((item) => item.id === workflow) || WORKFLOW_OPTIONS[0];
  const budget = calculateTriangleBudget(PARTS_FEASIBILITY, workflow);

  return (
    <section id="threejs-feasibility" className="scroll-mt-24 pt-20">
      {/* Direct Verdict Header */}
      <div className="border-t border-[#E7DEDA] pt-14">
        <p className="mb-2 text-xs font-medium text-[#65575D]">
          ارزیابی فنی
          <span className="mx-2 text-[#C2185B]" aria-hidden="true">
            ·
          </span>
          WebGL / Three.js
        </p>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <h2
              className="text-3xl font-bold leading-snug tracking-tight text-[#1F181B]"
              style={{ textWrap: 'balance' }}
            >
              بله، این ماشین کاملاً و بسیار تمیز با Three.js قابل ساخت است.
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#65575D]">
              مهم‌ترین نکته این است که <strong className="font-semibold text-[#1F181B]">فضای داخل کابین نیاز نیست دیده شود</strong>. همین تصمیم حدود ۴۰ درصد از سختی مدل‌سازی (صندلی‌ها، داشبورد، فرمان، کنسول) و خطاهای رندر شیشه شفاف در Three.js را حذف می‌کند. بدنه ماشین کشیده، جعبه‌ای و متقارن است؛ پس با چند مثلث محدود و نورپردازی درست خیلی سبک و روان روی موبایل و دسکتاپ اجرا می‌شود.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-[#E7DEDA] pt-6 lg:col-span-5 lg:border-t-0 lg:border-r lg:pr-8 lg:pt-0">
            <div>
              <p className="text-xs text-[#65575D]">تعداد مثلث تخمینی</p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#1F181B] tabular-nums">
                {budget.formatted}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#65575D]">Draw Calls</p>
              <p className="mt-1 font-mono text-lg font-semibold text-[#1F181B] tabular-nums">
                {activeWorkflow.drawCalls}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#65575D]">زمان اجرا</p>
              <p className="mt-1 text-base font-semibold text-[#1F181B]">
                {activeWorkflow.estimatedTime}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Workflow Toggle & Comparison */}
      <div className="mt-12 overflow-hidden rounded-2xl border border-[#E7DEDA] bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E7DEDA] p-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h3 className="text-base font-semibold text-[#1F181B]">
              انتخاب روش پیاده‌سازی در Three.js
            </h3>
            <p className="mt-0.5 text-xs text-[#65575D]">
              با جابه‌جایی بین دو روش، بودجه مثلث‌ها و مزایا/معایب به‌روز می‌شود.
            </p>
          </div>

          <div
            className="flex w-fit items-center gap-1 rounded-lg bg-[#F3EEEB] p-1"
            role="tablist"
            aria-label="روش ساخت در Three.js"
          >
            {WORKFLOW_OPTIONS.map((option) => {
              const selected = workflow === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onWorkflowChange(option.id)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-white text-[#1F181B] shadow-xs'
                      : 'text-[#65575D] hover:text-[#1F181B]'
                  }`}
                >
                  {option.id === 'blender-glb' ? 'Blender + GLB' : 'Three.js خالص'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 p-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <p className="text-sm font-semibold text-[#C2185B]">{activeWorkflow.label}</p>
            <p className="text-sm leading-relaxed text-[#1F181B]">{activeWorkflow.summary}</p>
            <p className="text-xs text-[#65575D]">
              کیفیت بصری نهایی: <span className="font-medium text-[#1F181B]">{activeWorkflow.visualFidelity}</span>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-5">
            <div>
              <h4 className="mb-2.5 text-xs font-semibold text-[#1F181B]">نقاط قوت</h4>
              <ul className="space-y-2 text-xs leading-relaxed text-[#4A3E43]">
                {activeWorkflow.pros.map((pro) => (
                  <li key={pro} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C2185B]" aria-hidden="true" />
                    <span>{pro}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="mb-2.5 text-xs font-semibold text-[#1F181B]">محدودیت‌ها</h4>
              <ul className="space-y-2 text-xs leading-relaxed text-[#65575D]">
                {activeWorkflow.cons.map((con) => (
                  <li key={con} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B7A6A0]" aria-hidden="true" />
                    <span>{con}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Part-by-Part Breakdown Table */}
      <div className="mt-10 overflow-hidden rounded-2xl border border-[#E7DEDA] bg-white">
        <div className="border-b border-[#E7DEDA] px-6 py-4">
          <h3 className="text-base font-semibold text-[#1F181B]">
            بررسی جزء‌به‌جزء قطعات خودرو
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-right text-sm">
            <thead>
              <tr className="border-b border-[#E7DEDA] bg-[#FAF8F7] text-xs font-medium text-[#65575D]">
                <th className="px-6 py-3.5">بخش</th>
                <th className="px-4 py-3.5">روش ساخت هندسه</th>
                <th className="px-4 py-3.5">متریال</th>
                <th className="px-4 py-3.5">سختی</th>
                <th className="px-6 py-3.5 text-left">تخمین مثلث</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE6]">
              {PARTS_FEASIBILITY.map((part) => {
                const triCount =
                  workflow === 'blender-glb' ? part.trianglesBlender : part.trianglesProcedural;
                return (
                  <tr key={part.id} className="align-top transition-colors hover:bg-[#FAF8F7]/60">
                    <td className="px-6 py-4">
                      <p className="font-medium text-[#1F181B]">{part.partName}</p>
                      <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#65575D]">
                        {part.note}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs leading-relaxed text-[#4A3E43]">
                      {part.geometryMethod}
                    </td>
                    <td className="px-4 py-4 text-xs leading-relaxed text-[#4A3E43]">
                      {part.materialApproach}
                    </td>
                    <td className="px-4 py-4 text-xs font-medium text-[#1F181B] whitespace-nowrap">
                      {part.difficulty}
                    </td>
                    <td className="px-6 py-4 text-left font-mono text-xs font-medium text-[#1F181B] tabular-nums whitespace-nowrap">
                      {formatFaNumber(triCount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modeling Notes from Generated Sheets */}
      <div id="modeling-notes" className="scroll-mt-24 pt-16">
        <div className="mb-8 border-b border-[#E7DEDA] pb-4">
          <h2 className="text-2xl font-bold tracking-tight text-[#1F181B]">
            نکات مهم برای استفاده از این عکس‌ها در مدل‌سازی
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
          {REFERENCE_NOTES.map((item, idx) => (
            <div key={item.id} className="border-b border-[#E7DEDA] pb-6 md:border-b-0 md:pb-0">
              <p className="mb-2 font-mono text-xs font-semibold text-[#C2185B] tabular-nums">
                {String(idx + 1).padStart(2, '0')}.
              </p>
              <h3 className="text-base font-semibold text-[#1F181B]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#65575D]">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

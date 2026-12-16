import { ArrowUpRight, Cpu, Layers, Repeat, Sigma } from 'lucide-react';
import type { KernelId, KernelMeta } from '../../types/telemetry';

interface KernelCardsGridProps {
  kernels: KernelMeta[];
  activeKernelId: KernelId;
  activeSpeedup: number | null;
  activeMaxBits: number | null;
  searchQuery: string;
  onSelectKernel: (id: KernelId) => void;
  onInspectCode: (id: KernelId) => void;
}

const CARD_META: Record<
  KernelId,
  {
    icon: typeof Cpu;
    color: string;
    softBg: string;
    tag: string;
    barPct: number;
  }
> = {
  pointer_aliasing: {
    icon: Cpu,
    color: '#0d6efd',
    softBg: 'bg-blue-50 dark:bg-blue-500/15 text-[#0d6efd]',
    tag: '__restrict__ · Disjoint Buffers',
    barPct: 68,
  },
  non_unit_stride: {
    icon: Layers,
    color: '#f97316',
    softBg: 'bg-orange-50 dark:bg-orange-500/15 text-[#f97316]',
    tag: 'AoS → SoA Memory Layout',
    barPct: 82,
  },
  loop_dependency: {
    icon: Repeat,
    color: '#10b981',
    softBg: 'bg-emerald-50 dark:bg-emerald-500/15 text-[#10b981]',
    tag: 'Loop Interchange [t][c]',
    barPct: 95,
  },
  fp_reduction: {
    icon: Sigma,
    color: '#a855f7',
    softBg: 'bg-purple-50 dark:bg-purple-500/15 text-[#a855f7]',
    tag: 'OpenMP SIMD Reduction',
    barPct: 88,
  },
};

export function KernelCardsGrid({
  kernels,
  activeKernelId,
  activeSpeedup,
  activeMaxBits,
  searchQuery,
  onSelectKernel,
  onInspectCode,
}: KernelCardsGridProps) {
  const q = searchQuery.trim().toLowerCase();
  const visible = kernels.filter(
    (k) =>
      !q ||
      k.name.toLowerCase().includes(q) ||
      k.file.toLowerCase().includes(q) ||
      k.bottleneck.toLowerCase().includes(q) ||
      k.remediation.toLowerCase().includes(q)
  );

  return (
    <section aria-label="C++20 compiler optimization workloads">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-[#1e293b] dark:text-slate-100">
          Optimization Kernels
        </h2>
        <span className="text-xs font-medium text-[#64748b] dark:text-slate-400">
          {visible.length} of {kernels.length} workloads
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {visible.map((k) => {
          const meta = CARD_META[k.id];
          const Icon = meta.icon;
          const isActive = k.id === activeKernelId;
          const progressPct =
            isActive && activeSpeedup
              ? Math.min(100, Math.max(20, Math.round((activeSpeedup / 12) * 100)))
              : meta.barPct;

          return (
            <div
              key={k.id}
              className={`rounded-[24px] bg-white dark:bg-[#11161F] border p-5 flex flex-col justify-between gap-4 transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 ${
                isActive
                  ? 'border-[#0d6efd]/35 shadow-sm ring-2 ring-[#0d6efd]/10'
                  : 'border-[#f3f4f6] dark:border-slate-800 shadow-sm'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`w-11 h-11 rounded-[14px] ${meta.softBg} flex items-center justify-center shrink-0`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectCode(k.id)}
                    aria-label={`Inspect ${k.name} source and assembly`}
                    className="w-8 h-8 rounded-[10px] border border-[#f3f4f6] dark:border-slate-800 bg-[#f8f9fc] dark:bg-[#151B26] text-[#64748b] hover:text-[#0d6efd] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="mt-4 text-base font-bold text-[#1e293b] dark:text-slate-100">
                  {k.index}. {k.name}
                </h3>
                <p className="mt-1 text-xs font-medium text-[#64748b] dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {k.remediation}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-[#64748b] dark:text-slate-400 mb-2 tabular-nums">
                  <span>{meta.tag}</span>
                  <span className="font-bold text-[#1e293b] dark:text-slate-200">
                    {isActive && activeSpeedup
                      ? `${activeSpeedup.toFixed(2)}× · ${activeMaxBits ?? 512}b`
                      : 'Click to Run'}
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-[#f8f9fc] dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-in-out"
                    style={{ width: `${progressPct}%`, backgroundColor: meta.color }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onSelectKernel(k.id)}
                  className={`mt-4 w-full py-2 px-3 rounded-[12px] text-xs font-bold transition-all duration-300 cursor-pointer ${
                    isActive
                      ? 'bg-[#0d6efd] text-white shadow-lg shadow-[#0d6efd]/20'
                      : 'bg-[#f8f9fc] dark:bg-[#151B26] text-[#1e293b] dark:text-slate-200 hover:bg-[#0d6efd] hover:text-white'
                  }`}
                >
                  {isActive ? 'Active on Silicon' : 'Compile & Benchmark'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

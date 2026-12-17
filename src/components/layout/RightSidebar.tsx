import { useMemo, useState } from 'react';
import { Check, Cpu, Zap } from 'lucide-react';
import type {
  AnalyzeResponse,
  BenchmarkRunRecord,
  HostInfo,
  KernelId,
  KernelMeta,
} from '../../types/telemetry';

interface RightSidebarProps {
  host: HostInfo | null;
  kernels: KernelMeta[];
  activeKernelId: KernelId;
  analysis: AnalyzeResponse | null;
  runHistory: BenchmarkRunRecord[];
  onSelectKernel: (id: KernelId) => void;
}

const KERNEL_ACCENTS: Record<KernelId, { bg: string; text: string }> = {
  pointer_aliasing: { bg: 'bg-blue-50 dark:bg-blue-500/15', text: 'text-[#0d6efd]' },
  non_unit_stride: { bg: 'bg-orange-50 dark:bg-orange-500/15', text: 'text-[#f97316]' },
  loop_dependency: { bg: 'bg-emerald-50 dark:bg-emerald-500/15', text: 'text-[#10b981]' },
  fp_reduction: { bg: 'bg-purple-50 dark:bg-purple-500/15', text: 'text-[#a855f7]' },
};

const INITIAL_CHECKS = [
  { id: 'restrict', label: 'Verify __restrict__ pointer aliasing' },
  { id: 'stride', label: 'Check unit-stride SoA data layout' },
  { id: 'zmm', label: 'Confirm 512b / 256b SIMD registers' },
  { id: 'parity', label: 'Validate numerical parity < 1e-4' },
];

export function RightSidebar({
  host,
  kernels,
  activeKernelId,
  analysis,
  runHistory,
  onSelectKernel,
}: RightSidebarProps) {
  const days = useMemo(() => {
    const base = new Date();
    const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return Array.from({ length: 7 }, (_, idx) => {
      const offset = idx - 3;
      const d = new Date(base);
      d.setDate(base.getDate() + offset);
      return {
        idx,
        dayName: labels[d.getDay()],
        dateNum: d.getDate(),
        isToday: offset === 0,
      };
    });
  }, []);

  const [selectedDayIdx, setSelectedDayIdx] = useState(3);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({
    restrict: true,
    stride: true,
    zmm: false,
    parity: true,
  });

  const z = host?.zenSilicon;
  const maxBits = analysis?.tuned.summary.maxVectorBits ?? 512;
  const totalRemarks = analysis?.tuned.remarks.filter((r) => r.kind === 'passed').length ?? 0;

  return (
    <aside
      aria-label="Host silicon profile and kernel schedule"
      className="w-full xl:w-[320px] shrink-0 bg-white dark:bg-[#11161F] border-t xl:border-t-0 xl:border-l border-[#f3f4f6] dark:border-slate-800/80 p-6 flex flex-col gap-6 overflow-y-auto workbench-scroll"
    >
      {/* 1. Host Silicon Profile (Circular emblem + stats list) */}
      <section className="flex flex-col items-center text-center">
        <div className="relative w-24 h-24 rounded-full bg-gradient-to-tr from-[#0d6efd]/15 via-orange-100/70 to-emerald-100/70 dark:from-[#0d6efd]/25 dark:via-orange-500/15 dark:to-emerald-500/15 p-1.5 flex items-center justify-center shadow-sm">
          <div className="w-full h-full rounded-full bg-white dark:bg-[#18202C] border border-[#f3f4f6] dark:border-slate-700 flex flex-col items-center justify-center">
            <Cpu className="w-7 h-7 text-[#0d6efd]" aria-hidden="true" />
            <span className="mt-0.5 text-[11px] font-extrabold text-[#1e293b] dark:text-slate-100">
              {z ? z.zen_generation : 'Zen 4'}
            </span>
          </div>
        </div>

        <h2 className="mt-3 text-base font-extrabold text-[#1e293b] dark:text-slate-100">
          {host?.amdRyzenVerified === false
            ? 'Unsupported Non-AMD CPU'
            : `${host?.cpuVendor ?? 'AuthenticAMD'} Ryzen`}
        </h2>
        <p className="text-xs font-medium text-[#64748b] dark:text-slate-400 mt-0.5">
          {host
            ? `${host.cores} vCPU · ${(host.cpuMhz / 1000).toFixed(2)} GHz · ${
                host.amdRyzenVerified === false ? 'Hardware Locked' : 'AMD Zen Verified'
              }`
            : 'Probing CPUID…'}
        </p>

        <div className="mt-4 w-full grid grid-cols-3 divide-x divide-[#f3f4f6] dark:divide-slate-800 rounded-[16px] bg-[#f8f9fc] dark:bg-[#151B26] py-2.5 border border-[#f3f4f6] dark:border-slate-800">
          <div>
            <div className="text-xs font-extrabold text-[#1e293b] dark:text-slate-100 tabular-nums">
              {maxBits}b
            </div>
            <div className="text-[11px] font-medium text-[#64748b] dark:text-slate-400">SIMD</div>
          </div>
          <div>
            <div className="text-xs font-extrabold text-[#0d6efd] tabular-nums">
              {totalRemarks}
            </div>
            <div className="text-[11px] font-medium text-[#64748b] dark:text-slate-400">Vec Loops</div>
          </div>
          <div>
            <div className="text-xs font-extrabold text-[#10b981] tabular-nums">
              {runHistory.length}
            </div>
            <div className="text-[11px] font-medium text-[#64748b] dark:text-slate-400">Runs</div>
          </div>
        </div>
      </section>

      {/* 2. Mini Calendar Widget (Active day highlighted in #ec4899 with -4px offset & pink shadow) */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#1e293b] dark:text-slate-100">
            Session Calendar
          </h3>
          <span className="text-xs font-medium text-[#64748b] dark:text-slate-400">
            {days[selectedDayIdx]?.isToday ? 'Live Today' : `Day ${days[selectedDayIdx]?.dateNum}`}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1 pt-1">
          {days.map((d) => {
            const active = d.idx === selectedDayIdx;
            return (
              <button
                key={d.idx}
                type="button"
                onClick={() => setSelectedDayIdx(d.idx)}
                className={`flex flex-col items-center py-2 px-1 rounded-xl text-center transition-all duration-300 cursor-pointer ${
                  active
                    ? 'bg-[#ec4899] text-white -translate-y-1 shadow-lg shadow-[#ec4899]/30'
                    : 'text-[#64748b] dark:text-slate-400 hover:bg-[#f8f9fc] dark:hover:bg-slate-800/60'
                }`}
              >
                <span
                  className={`text-[10px] font-medium ${
                    active ? 'text-pink-100' : 'text-[#64748b] dark:text-slate-400'
                  }`}
                >
                  {d.dayName}
                </span>
                <span className="mt-0.5 text-xs font-bold tabular-nums">{d.dateNum}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Kernel Pipeline Queue (Upcoming Class style vertical list) */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#1e293b] dark:text-slate-100">
            Kernel Suite
          </h3>
          <span className="text-xs font-medium text-[#64748b] dark:text-slate-400">
            {kernels.length} C++20
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          {kernels.map((k) => {
            const accent = KERNEL_ACCENTS[k.id];
            const isActive = k.id === activeKernelId;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => onSelectKernel(k.id)}
                className={`w-full flex items-center gap-3 p-2.5 rounded-[16px] border text-left transition-all duration-300 cursor-pointer ${
                  isActive
                    ? 'border-[#0d6efd]/30 bg-blue-50/40 dark:bg-[#0d6efd]/10 shadow-sm'
                    : 'border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#151B26] hover:shadow-sm'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-[12px] ${accent.bg} ${accent.text} flex items-center justify-center shrink-0`}
                >
                  <Zap className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#1e293b] dark:text-slate-100 truncate">
                    {k.name}
                  </div>
                  <div className="text-[11px] font-medium text-[#64748b] dark:text-slate-400 truncate">
                    {k.file}
                  </div>
                </div>
                <span className="text-[11px] font-bold text-[#0d6efd] shrink-0">
                  {isActive ? 'Active' : 'Run'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Vectorization Verification Checklist (Custom Checkboxes) */}
      <section className="mt-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#1e293b] dark:text-slate-100">
            Vectorization Audit
          </h3>
          <span className="text-xs font-medium text-[#10b981] tabular-nums">
            {Object.values(checkedMap).filter(Boolean).length}/{INITIAL_CHECKS.length}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {INITIAL_CHECKS.map((item) => {
            const checked = Boolean(checkedMap[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setCheckedMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                }
                className="flex items-center gap-2.5 text-left py-1.5 group cursor-pointer"
              >
                <span
                  className={`w-5 h-5 rounded-[7px] flex items-center justify-center border transition-all duration-200 shrink-0 ${
                    checked
                      ? 'bg-[#0d6efd] border-[#0d6efd] text-white'
                      : 'bg-white dark:bg-[#151B26] border-slate-300 dark:border-slate-700 group-hover:border-[#0d6efd]'
                  }`}
                >
                  {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />}
                </span>
                <span
                  className={`text-xs font-medium transition-colors ${
                    checked
                      ? 'text-[#64748b] dark:text-slate-500 line-through'
                      : 'text-[#1e293b] dark:text-slate-200'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </aside>
  );
}

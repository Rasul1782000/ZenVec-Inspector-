import { Cpu, Gauge, Timer, Zap } from 'lucide-react';
import { formatLatency } from '../../utils/formatters';
import type { AsmSummary, BenchmarkSummary } from '../../types/telemetry';

interface KpiStripProps {
  baselineSummary: BenchmarkSummary | null;
  tunedSummary: BenchmarkSummary | null;
  baselineAsm: AsmSummary | null;
  tunedAsm: AsmSummary | null;
}

export function KpiStrip({
  baselineSummary,
  tunedSummary,
  baselineAsm,
  tunedAsm,
}: KpiStripProps) {
  const baseLat = formatLatency(baselineSummary?.median_ns);
  const tunedLat = formatLatency(tunedSummary?.median_ns);

  const speedup =
    baselineSummary && tunedSummary && tunedSummary.median_ns > 0
      ? baselineSummary.median_ns / tunedSummary.median_ns
      : null;

  const tunedMaxBits = tunedAsm?.maxVectorBits ?? 32;
  const activeLanes = Math.max(1, tunedMaxBits / 32);

  const cards = [
    {
      label: 'Baseline Scalar Latency',
      value: `${baseLat.value} ${baseLat.unit}`,
      sub: baselineSummary
        ? `${baselineSummary.gflops.toFixed(1)} GF/s · ${baselineAsm?.maxVectorBits ?? 32}-bit max`
        : 'Awaiting samples',
      icon: Timer,
      iconBg: 'bg-orange-50 dark:bg-orange-500/15',
      iconColor: 'text-[#f97316]',
    },
    {
      label: 'Tuned Vector Latency',
      value: `${tunedLat.value} ${tunedLat.unit}`,
      sub: tunedSummary
        ? `${tunedSummary.gflops.toFixed(1)} GF/s · ${tunedAsm?.maxVectorBits ?? 32}-bit SIMD`
        : 'Awaiting samples',
      icon: Zap,
      iconBg: 'bg-blue-50 dark:bg-[#0d6efd]/15',
      iconColor: 'text-[#0d6efd]',
    },
    {
      label: 'Measured Silicon Speedup',
      value: speedup ? `${speedup.toFixed(2)}×` : '—',
      sub:
        baselineSummary && tunedSummary
          ? `${((1 - tunedSummary.median_ns / baselineSummary.median_ns) * 100).toFixed(1)}% faster · ${tunedSummary.gb_per_sec.toFixed(1)} GB/s`
          : 'Wall-clock RDTSCP ratio',
      icon: Gauge,
      iconBg: 'bg-emerald-50 dark:bg-emerald-500/15',
      iconColor: 'text-[#10b981]',
    },
    {
      label: 'Active SIMD Lanes',
      value: `${activeLanes} / 16 f32`,
      sub: tunedSummary
        ? tunedSummary.max_abs_error < 1e-4
          ? `Parity OK · err ${tunedSummary.max_abs_error.toExponential(1)}`
          : `Drift · err ${tunedSummary.max_abs_error.toExponential(1)}`
        : 'tol < 1e-4',
      icon: Cpu,
      iconBg: 'bg-purple-50 dark:bg-purple-500/15',
      iconColor: 'text-[#a855f7]',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-[24px] bg-white dark:bg-[#11161F] border border-[#f3f4f6] dark:border-slate-800 shadow-sm p-5 flex items-center gap-4 transition-all duration-300 hover:shadow-md hover:-translate-y-0.5"
          >
            <div
              className={`w-12 h-12 rounded-[16px] ${card.iconBg} ${card.iconColor} flex items-center justify-center shrink-0`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#64748b] dark:text-slate-400 truncate">
                {card.label}
              </div>
              <div className="mt-0.5 text-xl font-extrabold text-[#1e293b] dark:text-slate-100 tabular-nums truncate">
                {card.value}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#64748b] dark:text-slate-400 tabular-nums truncate">
                {card.sub}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

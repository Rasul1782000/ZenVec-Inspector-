import { useMemo, useState } from 'react';
import { formatLatency } from '../../utils/formatters';
import type { BenchmarkSummary, TelemetrySample } from '../../types/telemetry';

interface CustomSimdBarChartProps {
  baselineSamples: TelemetrySample[];
  tunedSamples: TelemetrySample[];
  baselineSummary: BenchmarkSummary | null;
  tunedSummary: BenchmarkSummary | null;
  isStreaming: boolean;
}

type BarMode = 'gflops' | 'latency';

interface BarPoint {
  id: string;
  label: string;
  subLabel: string;
  value: number;
  durationText: string;
  color: string;
  kind: 'scalar' | 'warmup' | 'vector';
}

export function CustomSimdBarChart({
  baselineSamples,
  tunedSamples,
  baselineSummary,
  tunedSummary,
  isStreaming,
}: CustomSimdBarChartProps) {
  const [mode, setMode] = useState<BarMode>('gflops');
  const [selectedIdx, setSelectedIdx] = useState<number>(6);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const bars = useMemo<BarPoint[]>(() => {
    const baseSlice = baselineSamples.slice(0, 3);
    const tunedSlice = tunedSamples.slice(-5);

    const points: BarPoint[] = [];

    // 3 baseline scalar bars (#f97316 orange)
    for (let i = 0; i < 3; i++) {
      const s = baseSlice[i];
      const lat = s ? formatLatency(s.ns) : formatLatency(baselineSummary?.median_ns);
      const gf = s ? s.gflops : baselineSummary?.gflops ?? 0;
      points.push({
        id: `base-${i}`,
        label: `S${i + 1}`,
        subLabel: 'Scalar',
        value: mode === 'gflops' ? gf : s?.ns ?? baselineSummary?.median_ns ?? 0,
        durationText: `${lat.value} ${lat.unit} · ${gf.toFixed(1)} GF/s`,
        color: '#f97316',
        kind: 'scalar',
      });
    }

    // 2 intermediate transition / warmup bars (#0d6efd blue)
    for (let i = 0; i < 2; i++) {
      const s = tunedSlice[i] ?? tunedSamples[i];
      const lat = s ? formatLatency(s.ns) : formatLatency(tunedSummary?.median_ns);
      const gf = s ? s.gflops : tunedSummary?.gflops ?? 0;
      points.push({
        id: `vec-warm-${i}`,
        label: `V${i + 1}`,
        subLabel: 'SIMD Warm',
        value: mode === 'gflops' ? gf : s?.ns ?? tunedSummary?.median_ns ?? 0,
        durationText: `${lat.value} ${lat.unit} · ${gf.toFixed(1)} GF/s`,
        color: '#0d6efd',
        kind: 'warmup',
      });
    }

    // 3 peak tuned SIMD bars (#10b981 green)
    for (let i = 0; i < 3; i++) {
      const s = tunedSlice[i + 2] ?? tunedSamples[tunedSamples.length - 1 - i];
      const lat = s ? formatLatency(s.ns) : formatLatency(tunedSummary?.median_ns);
      const gf = s ? s.gflops : tunedSummary?.gflops ?? 0;
      points.push({
        id: `vec-peak-${i}`,
        label: `P${i + 1}`,
        subLabel: 'Peak SIMD',
        value: mode === 'gflops' ? gf : s?.ns ?? tunedSummary?.median_ns ?? 0,
        durationText: `${lat.value} ${lat.unit} · ${gf.toFixed(1)} GF/s`,
        color: '#10b981',
        kind: 'vector',
      });
    }

    return points;
  }, [baselineSamples, tunedSamples, baselineSummary, tunedSummary, mode]);

  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const peakIdx = bars.reduce(
    (best, cur, idx, arr) =>
      mode === 'gflops'
        ? cur.value > arr[best].value
          ? idx
          : best
        : cur.value > 0 && (arr[best].value === 0 || cur.value < arr[best].value)
          ? idx
          : best,
    selectedIdx < bars.length ? selectedIdx : 0
  );
  const activeIdx = selectedIdx < bars.length ? selectedIdx : peakIdx;

  return (
    <section
      aria-label="Custom CSS SIMD performance bar chart"
      className="lg:col-span-2 rounded-[24px] bg-white dark:bg-[#11161F] border border-[#f3f4f6] dark:border-slate-800 shadow-sm p-6 flex flex-col justify-between transition-all duration-300 hover:shadow-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1e293b] dark:text-slate-100">
            SIMD Throughput &amp; Latency Profile
          </h2>
          <p className="text-xs font-medium text-[#64748b] dark:text-slate-400 mt-0.5">
            Scalar baseline (#f97316) vs. SIMD warmup (#0d6efd) &amp; peak vector lanes (#10b981)
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[#f8f9fc] dark:bg-[#151B26] p-1 rounded-[12px] border border-[#f3f4f6] dark:border-slate-800">
          {(
            [
              { id: 'gflops', label: 'GFLOP/s' },
              { id: 'latency', label: 'Latency' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`px-3 py-1.5 text-xs font-bold rounded-[10px] transition-all duration-300 cursor-pointer ${
                mode === item.id
                  ? 'bg-[#0d6efd] text-white shadow-sm'
                  : 'text-[#64748b] dark:text-slate-400 hover:text-[#1e293b] dark:hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom CSS Div Bar Chart */}
      <div className="mt-8 pt-6 pb-2 flex items-end justify-between gap-3 sm:gap-5 h-[220px]">
        {bars.map((bar, idx) => {
          const pct = bar.value > 0 ? Math.max(18, Math.round((bar.value / maxVal) * 100)) : 16;
          const isHighlighted = idx === activeIdx;
          const isHovered = idx === hoveredIdx;

          return (
            <div
              key={bar.id}
              className="relative flex-1 h-full flex flex-col items-center justify-end group"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {/* Hover dark #111827 tooltip with duration & throughput */}
              {isHovered && (
                <div className="absolute -top-9 z-20 px-2.5 py-1 rounded-[10px] bg-[#111827] text-white text-[11px] font-bold whitespace-nowrap shadow-md pointer-events-none tabular-nums">
                  {bar.durationText}
                </div>
              )}

              {/* Highlighted floating white tooltip */}
              {isHighlighted && !isHovered && (
                <div className="mb-2 px-2.5 py-1 rounded-[12px] bg-white dark:bg-[#1E293B] text-[#1e293b] dark:text-slate-100 text-[11px] font-bold shadow-md border border-[#f3f4f6] dark:border-slate-700 whitespace-nowrap tabular-nums">
                  ⚡ {mode === 'gflops' ? `${bar.value.toFixed(1)} GF/s` : formatLatency(bar.value).value + ' ' + formatLatency(bar.value).unit}
                </div>
              )}

              {/* Bar track & rounded 12px div bar */}
              <div className="w-full max-w-[44px] h-[145px] flex items-end justify-center">
                <button
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  aria-label={`${bar.subLabel} ${bar.label}: ${bar.durationText}`}
                  style={{
                    height: `${pct}%`,
                    backgroundColor: bar.color,
                  }}
                  className={`w-full rounded-[12px] transition-all duration-500 ease-in-out cursor-pointer ${
                    isHighlighted
                      ? 'ring-4 ring-blue-500/15 shadow-md'
                      : 'opacity-85 hover:opacity-100 hover:-translate-y-0.5'
                  }`}
                />
              </div>

              <span className="mt-2.5 text-xs font-bold text-[#1e293b] dark:text-slate-200 tabular-nums">
                {bar.label}
              </span>
              <span className="text-[10px] font-medium text-[#64748b] dark:text-slate-400">
                {bar.subLabel}
              </span>
            </div>
          );
        })}
      </div>

      {/* Legend footer */}
      <div className="mt-3 pt-3 border-t border-[#f3f4f6] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-[#64748b] dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#f97316]" />
            <span>Scalar Baseline</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0d6efd]" />
            <span>SIMD Warmup</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
            <span>Vectorized Peak</span>
          </span>
        </div>
        <span className="tabular-nums">
          {isStreaming ? 'Sampling live silicon trace…' : 'Hover any bar for exact iteration duration'}
        </span>
      </div>
    </section>
  );
}

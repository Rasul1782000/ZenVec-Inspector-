import { useMemo, useState } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
import { EChartBox } from './EChartBox';
import type { BenchmarkSummary, TelemetrySample } from '../../types/telemetry';

interface ExecutionTraceChartProps {
  isDark: boolean;
  isStreaming: boolean;
  activeVariant: 'baseline' | 'tuned' | null;
  baselineSamples: TelemetrySample[];
  tunedSamples: TelemetrySample[];
  baselineSummary: BenchmarkSummary | null;
  tunedSummary: BenchmarkSummary | null;
  streamError: string | null;
  benchSize: number;
  benchIters: number;
  onChangeParams: (nextSize: number, nextIters: number) => void;
  onRunBenchmark: () => void;
  canRun: boolean;
}

type TraceMetric = 'latency' | 'gflops' | 'cycles';

export function ExecutionTraceChart({
  isDark,
  isStreaming,
  activeVariant,
  baselineSamples,
  tunedSamples,
  baselineSummary,
  tunedSummary,
  streamError,
  benchSize,
  benchIters,
  onChangeParams,
  onRunBenchmark,
  canRun,
}: ExecutionTraceChartProps) {
  const [metricView, setMetricView] = useState<TraceMetric>('latency');
  const pointCount = Math.max(baselineSamples.length, tunedSamples.length);

  const option = useMemo<EChartsOption>(() => {
    const getVal = (s: TelemetrySample) => {
      if (metricView === 'latency') return Number(s.ns.toFixed(1));
      if (metricView === 'cycles') return Math.round(s.cycles);
      return Number(s.gflops.toFixed(2));
    };

    const categories = Array.from({ length: pointCount }, (_, i) => `#${i + 1}`);
    const baseData = baselineSamples.map(getVal);
    const tunedData = tunedSamples.map(getVal);

    const textColor = isDark ? '#94A3B8' : '#475569';
    const gridColor = isDark ? '#1E293B' : '#E2E8F0';
    const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
    const tooltipBorder = isDark ? '#334155' : '#CBD5E1';
    const tooltipText = isDark ? '#F1F5F9' : '#0F172A';

    const unit =
      metricView === 'latency' ? 'ns' : metricView === 'cycles' ? 'cycles' : 'GFLOP/s';

    const baseMed = baselineSummary
      ? metricView === 'latency'
        ? baselineSummary.median_ns
        : metricView === 'cycles'
          ? baselineSummary.median_cycles
          : baselineSummary.gflops
      : null;

    const tunedMed = tunedSummary
      ? metricView === 'latency'
        ? tunedSummary.median_ns
        : metricView === 'cycles'
          ? tunedSummary.median_cycles
          : tunedSummary.gflops
      : null;

    return {
      animationDuration: 300,
      grid: { left: 56, right: 20, top: 34, bottom: 28 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: tooltipBg,
        borderColor: tooltipBorder,
        borderWidth: 1,
        textStyle: {
          color: tooltipText,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 11,
        },
        axisPointer: {
          type: 'cross',
          lineStyle: { color: isDark ? '#475569' : '#94A3B8', width: 1 },
        },
        valueFormatter: (v) => (v !== undefined ? `${Number(v).toLocaleString()} ${unit}` : '—'),
      },
      legend: {
        top: 2,
        right: 12,
        itemWidth: 14,
        itemHeight: 8,
        textStyle: {
          color: textColor,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 11,
        },
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: categories,
        axisLine: { lineStyle: { color: gridColor } },
        axisLabel: { color: textColor, fontFamily: 'JetBrains Mono, monospace', fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
        axisLabel: {
          color: textColor,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 10,
          formatter: (val: number) =>
            metricView === 'gflops'
              ? val.toFixed(1)
              : val >= 1000
                ? `${(val / 1000).toFixed(1)}k`
                : String(val),
        },
      },
      series: [
          {
          name: 'Baseline',
          type: 'line',
          smooth: 0.3,
          showSymbol: false,
          symbolSize: 6,
          lineStyle: { width: 2.2, color: '#f97316' },
          itemStyle: { color: '#f97316' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(249, 115, 22, 0.20)' },
              { offset: 1, color: 'rgba(249, 115, 22, 0.01)' },
            ]),
          },
          markLine: baseMed
            ? {
                symbol: 'none',
                silent: true,
                lineStyle: { color: '#f97316', type: 'dashed', opacity: 0.45 },
                label: { show: false },
                data: [{ yAxis: baseMed }],
              }
            : undefined,
          data: baseData,
        },
        {
          name: 'Tuned Vectorized',
          type: 'line',
          smooth: 0.3,
          showSymbol: false,
          symbolSize: 6,
          lineStyle: { width: 2.6, color: '#0d6efd' },
          itemStyle: { color: '#0d6efd' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(13, 110, 253, 0.25)' },
              { offset: 1, color: 'rgba(13, 110, 253, 0.02)' },
            ]),
          },
          markLine: tunedMed
            ? {
                symbol: 'none',
                silent: true,
                lineStyle: { color: '#0d6efd', type: 'dashed', opacity: 0.5 },
                label: { show: false },
                data: [{ yAxis: tunedMed }],
              }
            : undefined,
          data: tunedData,
        },
      ],
    };
  }, [baselineSamples, tunedSamples, baselineSummary, tunedSummary, metricView, pointCount, isDark]);

  return (
    <div className="xl:col-span-8 rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm flex flex-col overflow-hidden transition-all duration-300 hover:shadow-md">
      <div className="px-6 py-4 border-b border-[#f3f4f6] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
            Ryzen Execution Trace
          </h3>
          {isStreaming && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0d6efd]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0d6efd] animate-pulse" />
              <span>Streaming {activeVariant ?? 'samples'}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs font-medium text-[#64748b] dark:text-slate-400">
            <span>N</span>
            <select
              value={benchSize}
              onChange={(e) => onChangeParams(Number(e.target.value), benchIters)}
              className="h-8 px-2.5 text-xs font-bold rounded-[12px] border border-[#f3f4f6] dark:border-slate-700 bg-[#f8f9fc] dark:bg-[#0D1118] text-[#1e293b] dark:text-slate-100 tabular-nums"
            >
              <option value={32768}>32K floats</option>
              <option value={131072}>128K floats</option>
              <option value={262144}>256K floats</option>
              <option value={524288}>524K floats</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-xs font-medium text-[#64748b] dark:text-slate-400">
            <span>Iters</span>
            <select
              value={benchIters}
              onChange={(e) => onChangeParams(benchSize, Number(e.target.value))}
              className="h-8 px-2.5 text-xs font-bold rounded-[12px] border border-[#f3f4f6] dark:border-slate-700 bg-[#f8f9fc] dark:bg-[#0D1118] text-[#1e293b] dark:text-slate-100 tabular-nums"
            >
              <option value={80}>80</option>
              <option value={160}>160</option>
              <option value={320}>320</option>
            </select>
          </label>

          <div
            className="flex items-center p-1 rounded-[12px] border border-[#f3f4f6] dark:border-slate-700 bg-[#f8f9fc] dark:bg-[#0D1118]"
            role="group"
            aria-label="Chart metric"
          >
            {(
              [
                { id: 'latency', label: 'Latency (ns)' },
                { id: 'cycles', label: 'Cycles' },
                { id: 'gflops', label: 'GFLOP/s' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetricView(m.id)}
                className={`px-2.5 py-1 text-xs font-bold rounded-[10px] transition-all duration-300 cursor-pointer ${
                  metricView === m.id
                    ? 'bg-[#0d6efd] text-white shadow-sm'
                    : 'text-[#64748b] dark:text-slate-400 hover:text-[#1e293b]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between">
        {streamError && (
          <div className="mb-3 px-3 py-2 text-xs font-mono rounded-[12px] border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300">
            {streamError}
          </div>
        )}

        {!isStreaming && pointCount === 0 ? (
          <div className="h-[250px] flex flex-col items-center justify-center gap-3 text-xs text-[#64748b] dark:text-slate-400">
            <span>No live execution trace collected yet for this build.</span>
            <button
              type="button"
              disabled={!canRun || isStreaming}
              onClick={onRunBenchmark}
              className="px-4 py-2 text-xs font-bold rounded-[12px] bg-[#0d6efd] hover:bg-blue-600 disabled:opacity-50 text-white shadow-lg shadow-[#0d6efd]/20 cursor-pointer"
            >
              Run Benchmark on Host CPU
            </button>
          </div>
        ) : (
          <EChartBox option={option} className="w-full h-[250px]" />
        )}
      </div>
    </div>
  );
}

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartBox } from './EChartBox';
import { formatLatency } from '../../utils/formatters';
import type { BenchmarkSummary, TelemetrySample } from '../../types/telemetry';

interface LatencyDistributionChartProps {
  isDark: boolean;
  isStreaming: boolean;
  baselineSamples: TelemetrySample[];
  tunedSamples: TelemetrySample[];
  baselineSummary: BenchmarkSummary | null;
  tunedSummary: BenchmarkSummary | null;
}

export function LatencyDistributionChart({
  isDark,
  isStreaming,
  baselineSamples,
  tunedSamples,
  baselineSummary,
  tunedSummary,
}: LatencyDistributionChartProps) {
  const option = useMemo<EChartsOption>(() => {
    const all = [
      ...baselineSamples.map((s) => s.ns),
      ...tunedSamples.map((s) => s.ns),
    ];

    const textColor = isDark ? '#94A3B8' : '#475569';
    const gridColor = isDark ? '#1E293B' : '#E2E8F0';
    const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
    const tooltipBorder = isDark ? '#334155' : '#CBD5E1';
    const tooltipText = isDark ? '#F1F5F9' : '#0F172A';

    if (all.length === 0) {
      return {
        grid: { left: 36, right: 14, top: 30, bottom: 32 },
        xAxis: { type: 'category', data: [] },
        yAxis: { type: 'value' },
        series: [],
      };
    }

    const lo = Math.min(...all);
    const hi = Math.max(...all);
    const span = Math.max(10, hi - lo);
    const numBins = 14;
    const width = span / numBins;

    const labels: string[] = [];
    const baseCounts = new Array<number>(numBins).fill(0);
    const tunedCounts = new Array<number>(numBins).fill(0);

    for (let i = 0; i < numBins; i++) {
      const mid = lo + (i + 0.5) * width;
      const fmt = formatLatency(mid);
      labels.push(`${fmt.value}${fmt.unit}`);
    }

    for (const s of baselineSamples) {
      const idx = Math.min(numBins - 1, Math.floor((s.ns - lo) / width));
      baseCounts[idx]++;
    }
    for (const s of tunedSamples) {
      const idx = Math.min(numBins - 1, Math.floor((s.ns - lo) / width));
      tunedCounts[idx]++;
    }

    return {
      animationDuration: 300,
      grid: { left: 36, right: 14, top: 30, bottom: 32 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: tooltipBg,
        borderColor: tooltipBorder,
        borderWidth: 1,
        textStyle: {
          color: tooltipText,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 11,
        },
      },
      legend: {
        top: 0,
        right: 8,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: {
          color: textColor,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 10,
        },
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: gridColor } },
        axisLabel: {
          color: textColor,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 9,
          interval: 3,
        },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
        axisLabel: { color: textColor, fontFamily: 'JetBrains Mono, monospace', fontSize: 10 },
      },
      series: [
        {
          name: 'Tuned',
          type: 'bar',
          itemStyle: { color: '#0d6efd', borderRadius: [6, 6, 0, 0] },
          data: tunedCounts,
        },
        {
          name: 'Baseline',
          type: 'bar',
          itemStyle: { color: '#f97316', borderRadius: [6, 6, 0, 0] },
          data: baseCounts,
        },
      ],
    };
  }, [baselineSamples, tunedSamples, isDark]);

  const baseMedFmt = formatLatency(baselineSummary?.median_ns);
  const tunedMedFmt = formatLatency(tunedSummary?.median_ns);

  return (
    <div className="rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm flex flex-col overflow-hidden transition-all duration-300 hover:shadow-md">
      <div className="px-6 py-4 border-b border-[#f3f4f6] dark:border-slate-800 flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
          Latency Distribution
        </h3>
        <span className="text-xs font-medium tabular-nums text-[#64748b] dark:text-slate-400">
          {baselineSamples.length + tunedSamples.length} samples
        </span>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between">
        {!isStreaming && baselineSamples.length + tunedSamples.length === 0 ? (
          <div className="h-[200px] flex items-center justify-center text-xs text-[#64748b] dark:text-slate-400">
            Run benchmark to populate latency histogram.
          </div>
        ) : (
          <EChartBox option={option} className="w-full h-[200px]" />
        )}

        <div className="mt-2 pt-3 border-t border-[#f3f4f6] dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums">
          <span className="text-[#0d6efd]">
            Tuned median: {tunedMedFmt.value} {tunedMedFmt.unit}
          </span>
          <span className="text-[#f97316]">
            Baseline median: {baseMedFmt.value} {baseMedFmt.unit}
          </span>
        </div>
      </div>
    </div>
  );
}

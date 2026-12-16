import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartBox } from './EChartBox';
import type { BenchmarkSummary, KernelId } from '../../types/telemetry';

interface RooflineChartProps {
  isDark: boolean;
  kernelId: KernelId;
  baselineSummary: BenchmarkSummary | null;
  tunedSummary: BenchmarkSummary | null;
}

function getOperationalIntensity(kernelId: KernelId): number {
  if (kernelId === 'pointer_aliasing') return 0.3;
  if (kernelId === 'fp_reduction') return 0.25;
  return 0.167;
}

export function RooflineChart({
  isDark,
  kernelId,
  baselineSummary,
  tunedSummary,
}: RooflineChartProps) {
  const oi = getOperationalIntensity(kernelId);

  const option = useMemo<EChartsOption>(() => {
    const textColor = isDark ? '#94A3B8' : '#475569';
    const gridColor = isDark ? '#1E293B' : '#E2E8F0';
    const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
    const tooltipBorder = isDark ? '#334155' : '#CBD5E1';
    const tooltipText = isDark ? '#F1F5F9' : '#0F172A';

    const bwSlope = 125;
    const roofPeak = 48;
    const ridgeOI = roofPeak / bwSlope;

    const roofLine = [
      [0.05, Number((0.05 * bwSlope).toFixed(2))],
      [Number(ridgeOI.toFixed(3)), roofPeak],
      [2.0, roofPeak],
    ];

    const scalarCeiling = [
      [0.05, 3.1],
      [2.0, 3.1],
    ];

    return {
      animationDuration: 300,
      grid: { left: 46, right: 16, top: 30, bottom: 32 },
      tooltip: {
        trigger: 'item',
        backgroundColor: tooltipBg,
        borderColor: tooltipBorder,
        borderWidth: 1,
        textStyle: {
          color: tooltipText,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 11,
        },
        formatter: (params: unknown) => {
          const p = params as { seriesName?: string; value?: [number, number] };
          if (!p.value) return '';
          return `${p.seriesName}<br/>OI: ${p.value[0]} FLOP/B<br/>Perf: ${p.value[1].toFixed(2)} GFLOP/s`;
        },
      },
      legend: {
        top: 0,
        right: 6,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: {
          color: textColor,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 10,
        },
      },
      xAxis: {
        type: 'log',
        min: 0.05,
        max: 2.0,
        axisLine: { lineStyle: { color: gridColor } },
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
        axisLabel: { color: textColor, fontFamily: 'JetBrains Mono, monospace', fontSize: 10 },
      },
      yAxis: {
        type: 'log',
        min: 0.25,
        max: 64,
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
        axisLabel: { color: textColor, fontFamily: 'JetBrains Mono, monospace', fontSize: 10 },
      },
      series: [
        {
          name: 'AVX-512 Roof',
          type: 'line',
          showSymbol: false,
          lineStyle: { color: '#0d6efd', width: 2.2, opacity: 0.8 },
          data: roofLine,
        },
        {
          name: 'Scalar Ceiling',
          type: 'line',
          showSymbol: false,
          lineStyle: { color: '#f97316', width: 1.5, type: 'dashed', opacity: 0.7 },
          data: scalarCeiling,
        },
        {
          name: 'Baseline',
          type: 'scatter',
          symbolSize: 11,
          itemStyle: { color: '#f97316' },
          data: baselineSummary ? [[oi, Math.max(0.25, baselineSummary.gflops)]] : [],
        },
        {
          name: 'Tuned',
          type: 'scatter',
          symbolSize: 13,
          itemStyle: { color: '#10b981' },
          data: tunedSummary ? [[oi, Math.max(0.25, tunedSummary.gflops)]] : [],
        },
      ],
    };
  }, [oi, baselineSummary, tunedSummary, isDark]);

  return (
    <div className="rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm flex flex-col overflow-hidden transition-all duration-300 hover:shadow-md">
      <div className="px-6 py-4 border-b border-[#f3f4f6] dark:border-slate-800 flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
          Zen 4 Roofline Model
        </h3>
        <span className="text-xs font-medium tabular-nums text-[#64748b] dark:text-slate-400">
          OI {oi.toFixed(3)} FLOP/B
        </span>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between">
        <EChartBox option={option} className="w-full h-[200px]" />

        <div className="mt-2 pt-3 border-t border-[#f3f4f6] dark:border-slate-800/80 flex items-center justify-between text-xs font-medium text-[#64748b] dark:text-slate-400">
          <span>X: FLOP/Byte (Log)</span>
          <span>Y: GFLOP/s (Log)</span>
        </div>
      </div>
    </div>
  );
}

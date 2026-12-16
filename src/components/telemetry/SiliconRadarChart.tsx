import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartBox } from './EChartBox';
import type { AsmSummary, BenchmarkSummary } from '../../types/telemetry';

interface SiliconRadarChartProps {
  isDark: boolean;
  baselineSummary: BenchmarkSummary | null;
  tunedSummary: BenchmarkSummary | null;
  baselineAsm: AsmSummary | null;
  tunedAsm: AsmSummary | null;
}

export function SiliconRadarChart({
  isDark,
  baselineSummary,
  tunedSummary,
  baselineAsm,
  tunedAsm,
}: SiliconRadarChartProps) {
  const option = useMemo<EChartsOption>(() => {
    const textColor = isDark ? '#94A3B8' : '#475569';
    const lineColor = isDark ? '#1E293B' : '#E2E8F0';
    const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
    const tooltipBorder = isDark ? '#334155' : '#CBD5E1';
    const tooltipText = isDark ? '#F1F5F9' : '#0F172A';

    const speedup =
      baselineSummary && tunedSummary && tunedSummary.median_ns > 0
        ? baselineSummary.median_ns / tunedSummary.median_ns
        : 1;

    const basePurity =
      baselineAsm && baselineAsm.totalInstructions > 0
        ? Math.max(10, Math.round((1 - baselineAsm.xmmScalarCount / baselineAsm.totalInstructions) * 100))
        : 25;
    const tunedPurity =
      tunedAsm && tunedAsm.totalInstructions > 0
        ? Math.max(10, Math.round((1 - tunedAsm.xmmScalarCount / tunedAsm.totalInstructions) * 100))
        : 95;

    const baseVec = [
      Math.round(((baselineAsm?.maxVectorBits ?? 32) / 512) * 100),
      Math.min(100, Math.round(((baselineSummary?.gflops ?? 2) / 24) * 100)),
      Math.min(100, Math.round(((baselineSummary?.gb_per_sec ?? 12) / 130) * 100)),
      10,
      basePurity,
    ];

    const tunedVec = [
      Math.round(((tunedAsm?.maxVectorBits ?? 32) / 512) * 100),
      Math.min(100, Math.round(((tunedSummary?.gflops ?? 2) / 24) * 100)),
      Math.min(100, Math.round(((tunedSummary?.gb_per_sec ?? 12) / 130) * 100)),
      Math.min(100, Math.round((speedup / 12) * 100)),
      tunedPurity,
    ];

    return {
      animationDuration: 300,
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
      },
      legend: {
        bottom: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: {
          color: textColor,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 10,
        },
      },
      radar: {
        radius: '62%',
        center: ['50%', '46%'],
        axisName: {
          color: textColor,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 10,
        },
        splitLine: { lineStyle: { color: lineColor } },
        splitArea: {
          areaStyle: {
            color: isDark
              ? ['rgba(30,41,59,0.22)', 'rgba(15,23,42,0.15)']
              : ['rgba(241,245,249,0.7)', 'rgba(255,255,255,0.4)'],
          },
        },
        axisLine: { lineStyle: { color: lineColor } },
        indicator: [
          { name: 'SIMD Width', max: 100 },
          { name: 'GFLOP/s', max: 100 },
          { name: 'Bandwidth', max: 100 },
          { name: 'Speedup', max: 100 },
          { name: 'Purity', max: 100 },
        ],
      },
      series: [
        {
          type: 'radar',
          symbolSize: 5,
          data: [
            {
              value: baseVec,
              name: 'Baseline',
              lineStyle: { color: '#f97316', width: 1.8 },
              itemStyle: { color: '#f97316' },
              areaStyle: { color: 'rgba(249, 115, 22, 0.16)' },
            },
            {
              value: tunedVec,
              name: 'Tuned Vectorized',
              lineStyle: { color: '#0d6efd', width: 2.2 },
              itemStyle: { color: '#0d6efd' },
              areaStyle: { color: 'rgba(13, 110, 253, 0.22)' },
            },
          ],
        },
      ],
    };
  }, [baselineSummary, tunedSummary, baselineAsm, tunedAsm, isDark]);

  return (
    <div className="rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm flex flex-col overflow-hidden transition-all duration-300 hover:shadow-md">
      <div className="px-6 py-4 border-b border-[#f3f4f6] dark:border-slate-800 flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
          Silicon Efficiency Profile
        </h3>
        <span className="text-xs font-medium text-[#64748b] dark:text-slate-400">
          5-Axis Radar
        </span>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-center">
        <EChartBox option={option} className="w-full h-[230px]" />
      </div>
    </div>
  );
}

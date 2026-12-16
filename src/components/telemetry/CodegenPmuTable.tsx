import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartBox } from './EChartBox';
import type { AsmSummary, BenchmarkSummary } from '../../types/telemetry';

interface CodegenPmuTableProps {
  isDark: boolean;
  baselineSummary: BenchmarkSummary | null;
  tunedSummary: BenchmarkSummary | null;
  baselineAsm: AsmSummary | null;
  tunedAsm: AsmSummary | null;
}

export function CodegenPmuTable({
  isDark,
  baselineSummary,
  tunedSummary,
  baselineAsm,
  tunedAsm,
}: CodegenPmuTableProps) {
  const pmuActive =
    baselineSummary?.pmu_hardware_active || tunedSummary?.pmu_hardware_active;

  const option = useMemo<EChartsOption>(() => {
    const textColor = isDark ? '#94A3B8' : '#475569';
    const gridColor = isDark ? '#1E293B' : '#E2E8F0';
    const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
    const tooltipBorder = isDark ? '#334155' : '#CBD5E1';
    const tooltipText = isDark ? '#F1F5F9' : '#0F172A';

    const baseOther = Math.max(
      0,
      (baselineAsm?.totalInstructions ?? 0) -
        (baselineAsm?.zmmCount ?? 0) -
        (baselineAsm?.ymmCount ?? 0) -
        (baselineAsm?.xmmScalarCount ?? 0)
    );
    const tunedOther = Math.max(
      0,
      (tunedAsm?.totalInstructions ?? 0) -
        (tunedAsm?.zmmCount ?? 0) -
        (tunedAsm?.ymmCount ?? 0) -
        (tunedAsm?.xmmScalarCount ?? 0)
    );

    return {
      animationDuration: 300,
      grid: { left: 86, right: 24, top: 30, bottom: 24 },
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
        right: 6,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: {
          color: textColor,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 11,
        },
      },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
        axisLabel: { color: textColor, fontFamily: 'JetBrains Mono, monospace', fontSize: 10 },
      },
      yAxis: {
        type: 'category',
        data: ['Other/Ctrl', 'Scalar xmm', '256b ymm', '512b zmm'],
        axisLine: { lineStyle: { color: gridColor } },
        axisLabel: { color: textColor, fontFamily: 'JetBrains Mono, monospace', fontSize: 10 },
      },
      series: [
        {
          name: 'Baseline',
          type: 'bar',
          barMaxWidth: 12,
          itemStyle: { color: '#f97316', borderRadius: [0, 6, 6, 0] },
          data: [
            baseOther,
            baselineAsm?.xmmScalarCount ?? 0,
            baselineAsm?.ymmCount ?? 0,
            baselineAsm?.zmmCount ?? 0,
          ],
        },
        {
          name: 'Tuned',
          type: 'bar',
          barMaxWidth: 12,
          itemStyle: { color: '#0d6efd', borderRadius: [0, 6, 6, 0] },
          data: [
            tunedOther,
            tunedAsm?.xmmScalarCount ?? 0,
            tunedAsm?.ymmCount ?? 0,
            tunedAsm?.zmmCount ?? 0,
          ],
        },
      ],
    };
  }, [baselineAsm, tunedAsm, isDark]);

  return (
    <div className="xl:col-span-4 rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm flex flex-col overflow-hidden transition-all duration-300 hover:shadow-md">
      <div className="px-6 py-4 border-b border-[#f3f4f6] dark:border-slate-800 flex items-center justify-between">
        <h3 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
          SIMD Register Mix
        </h3>
        <span className="text-xs font-medium text-[#64748b] dark:text-slate-400 tabular-nums">
          {baselineAsm?.totalInstructions ?? 0} → {tunedAsm?.totalInstructions ?? 0} insns
        </span>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-2">
        <EChartBox option={option} className="w-full h-[215px]" />

        <div className="pt-3 border-t border-[#f3f4f6] dark:border-slate-800 flex flex-col gap-1 text-xs font-medium tabular-nums text-[#64748b] dark:text-slate-400">
          <div className="flex justify-between">
            <span>Memory Bandwidth</span>
            <span>
              {baselineSummary ? `${baselineSummary.gb_per_sec.toFixed(1)}` : '—'} →{' '}
              <span className="text-[#0d6efd] font-bold">
                {tunedSummary ? `${tunedSummary.gb_per_sec.toFixed(1)} GB/s` : '—'}
              </span>
            </span>
          </div>
          <div>
            {pmuActive
              ? 'PMU Status: Active via Linux perf_event_open.'
              : 'Timer Source: Serialized RDTSCP + steady_clock.'}
          </div>
        </div>
      </div>
    </div>
  );
}

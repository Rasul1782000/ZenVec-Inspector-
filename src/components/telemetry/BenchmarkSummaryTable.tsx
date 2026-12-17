import { formatLatency } from '../../utils/formatters';
import type { AnalyzeResponse, BenchmarkSummary } from '../../types/telemetry';

interface BenchmarkSummaryTableProps {
  analysis: AnalyzeResponse | null;
  baselineSummary: BenchmarkSummary | null;
  tunedSummary: BenchmarkSummary | null;
  searchQuery: string;
  onOpenTelemetry: () => void;
}

export function BenchmarkSummaryTable({
  analysis,
  baselineSummary,
  tunedSummary,
  searchQuery,
  onOpenTelemetry,
}: BenchmarkSummaryTableProps) {
  const rows = [
    {
      variant: 'Baseline (Scalar / Unoptimized)',
      fn: analysis?.baseline.functionName ?? '—',
      maxBits: analysis ? `${analysis.baseline.summary.maxVectorBits}-bit` : '—',
      insns: analysis?.baseline.summary.totalInstructions ?? 0,
      simdMix: analysis
        ? `${analysis.baseline.summary.zmmCount} zmm / ${analysis.baseline.summary.ymmCount} ymm / ${analysis.baseline.summary.xmmScalarCount} scalar`
        : '—',
      median: baselineSummary ? formatLatency(baselineSummary.median_ns) : { value: '—', unit: '' },
      gflops: baselineSummary ? `${baselineSummary.gflops.toFixed(2)} GF/s` : '—',
      gbps: baselineSummary ? `${baselineSummary.gb_per_sec.toFixed(1)} GB/s` : '—',
      status: analysis?.baseline.remarks.some((r) => r.kind === 'missed')
        ? 'Vectorization Missed'
        : 'Baseline Active',
      statusColor: 'text-[#f97316]',
    },
    {
      variant: 'Tuned (SIMD Vectorized)',
      fn: analysis?.tuned.functionName ?? '—',
      maxBits: analysis ? `${analysis.tuned.summary.maxVectorBits}-bit` : '—',
      insns: analysis?.tuned.summary.totalInstructions ?? 0,
      simdMix: analysis
        ? `${analysis.tuned.summary.zmmCount} zmm / ${analysis.tuned.summary.ymmCount} ymm / ${analysis.tuned.summary.xmmScalarCount} scalar`
        : '—',
      median: tunedSummary ? formatLatency(tunedSummary.median_ns) : { value: '—', unit: '' },
      gflops: tunedSummary ? `${tunedSummary.gflops.toFixed(2)} GF/s` : '—',
      gbps: tunedSummary ? `${tunedSummary.gb_per_sec.toFixed(1)} GB/s` : '—',
      status:
        tunedSummary && tunedSummary.max_abs_error < 1e-4
          ? 'Vectorized · Parity OK'
          : 'Vectorized',
      statusColor: 'text-[#10b981]',
    },
  ].filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.variant.toLowerCase().includes(q) ||
      r.fn.toLowerCase().includes(q) ||
      r.simdMix.toLowerCase().includes(q) ||
      r.status.toLowerCase().includes(q)
    );
  });

  return (
    <section
      aria-label="Compiled variant telemetry and ISA table"
      className="rounded-[24px] bg-white dark:bg-[#11161F] border border-[#f3f4f6] dark:border-slate-800 shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md"
    >
      <div className="px-6 py-4 border-b border-[#f3f4f6] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1e293b] dark:text-slate-100">
            Compiler Codegen &amp; Silicon Execution Matrix
          </h2>
          <p className="text-xs font-medium text-[#64748b] dark:text-slate-400 mt-0.5">
            {analysis?.commandLine ?? 'g++ -std=c++20 -O3 -march=native'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenTelemetry}
          className="px-4 py-2 rounded-[12px] bg-[#f8f9fc] dark:bg-[#151B26] hover:bg-[#0d6efd] hover:text-white text-xs font-bold text-[#0d6efd] border border-[#f3f4f6] dark:border-slate-700 transition-all duration-300 cursor-pointer"
        >
          Open Live Telemetry
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#f3f4f6] dark:border-slate-800 text-xs font-bold text-[#64748b] dark:text-slate-400">
              <th className="py-3.5 px-6">Variant / Symbol</th>
              <th className="py-3.5 px-4">SIMD Width</th>
              <th className="py-3.5 px-4">Register Mix</th>
              <th className="py-3.5 px-4 text-right">Median Latency</th>
              <th className="py-3.5 px-4 text-right">Compute</th>
              <th className="py-3.5 px-4 text-right">Bandwidth</th>
              <th className="py-3.5 px-6 text-right">Verification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f3f4f6] dark:divide-slate-800 text-xs">
            {rows.map((row) => (
              <tr
                key={row.variant}
                className="hover:bg-[#f8f9fc]/80 dark:hover:bg-slate-800/30 transition-colors"
              >
                <td className="py-4 px-6">
                  <div className="font-bold text-[#1e293b] dark:text-slate-100">{row.variant}</div>
                  <div className="font-mono text-[11px] text-[#64748b] dark:text-slate-400 mt-0.5">
                    {row.fn} · {row.insns} insns
                  </div>
                </td>
                <td className="py-4 px-4 font-bold text-[#1e293b] dark:text-slate-200 tabular-nums">
                  {row.maxBits}
                </td>
                <td className="py-4 px-4 font-mono text-[11px] text-[#64748b] dark:text-slate-400 tabular-nums">
                  {row.simdMix}
                </td>
                <td className="py-4 px-4 text-right font-bold text-[#1e293b] dark:text-slate-100 tabular-nums">
                  {row.median.value} {row.median.unit}
                </td>
                <td className="py-4 px-4 text-right font-bold text-[#0d6efd] tabular-nums">
                  {row.gflops}
                </td>
                <td className="py-4 px-4 text-right font-medium text-[#64748b] dark:text-slate-300 tabular-nums">
                  {row.gbps}
                </td>
                <td className={`py-4 px-6 text-right font-bold ${row.statusColor}`}>
                  {row.status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

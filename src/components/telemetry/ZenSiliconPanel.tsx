import { ArrowRight } from 'lucide-react';
import type { HostInfo } from '../../types/telemetry';

interface ZenSiliconPanelProps {
  host: HostInfo | null;
}

export function ZenSiliconPanel({ host }: ZenSiliconPanelProps) {
  const z = host?.zenSilicon;
  const mods = host?.amdModules;

  if (!host) return null;

  return (
    <div className="rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md">
      <div className="px-6 py-4 border-b border-[#f3f4f6] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
            AMD Ryzen / Zen Silicon Architecture &amp; Modules
          </h3>
          {z && (
            <span className="text-xs font-bold text-[#0d6efd]">
              {z.vendor} · {z.zen_generation} (Family 0x{z.family.toString(16).toUpperCase()} Model 0x
              {z.model.toString(16).toUpperCase()})
            </span>
          )}
        </div>
        <span className="text-xs font-medium text-[#64748b] dark:text-slate-400">
          CPUID Leaves 0x80000001 / 0x80000005 / 0x80000006
        </span>
      </div>

      <div className="p-6 flex flex-col gap-4">
        {/* Visual Cache & Execution Pipeline Diagram */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch">
          <div className="p-4 rounded-[18px] border border-blue-100 dark:border-blue-500/30 bg-blue-50/50 dark:bg-[#0d6efd]/10 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-bold text-[#0d6efd]">
              <span>Execution Core</span>
              <ArrowRight className="w-3.5 h-3.5 hidden lg:block" aria-hidden="true" />
            </div>
            <div className="mt-2 text-sm font-extrabold text-[#1e293b] dark:text-slate-100">
              {z?.avx512f ? '512-bit ZMM / FMA' : '256-bit YMM / FMA'}
            </div>
            <div className="mt-1 text-xs font-medium text-[#64748b] dark:text-slate-400 tabular-nums">
              {host.cores} vCPU @ {(host.cpuMhz / 1000).toFixed(2)} GHz
            </div>
          </div>

          <div className="p-4 rounded-[18px] border border-[#f3f4f6] dark:border-slate-800 bg-[#f8f9fc] dark:bg-[#0E131B] flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-bold text-[#64748b] dark:text-slate-400">
              <span>L1 Data / Inst</span>
              <ArrowRight className="w-3.5 h-3.5 hidden lg:block" aria-hidden="true" />
            </div>
            <div className="mt-2 text-sm font-extrabold tabular-nums text-[#1e293b] dark:text-slate-100">
              {z ? `${z.l1d_kb} KB L1d · ${z.l1i_kb} KB L1i` : '32 KB L1'}
            </div>
            <div className="mt-1 text-xs font-medium tabular-nums text-[#64748b] dark:text-slate-400">
              {z ? `${z.l1d_ways}-way · ${z.l1_line_bytes}B cache line` : '64B line'}
            </div>
          </div>

          <div className="p-4 rounded-[18px] border border-[#f3f4f6] dark:border-slate-800 bg-[#f8f9fc] dark:bg-[#0E131B] flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-bold text-[#64748b] dark:text-slate-400">
              <span>L2 Unified</span>
              <ArrowRight className="w-3.5 h-3.5 hidden lg:block" aria-hidden="true" />
            </div>
            <div className="mt-2 text-sm font-extrabold tabular-nums text-[#1e293b] dark:text-slate-100">
              {z ? `${z.l2_kb} KB` : '1024 KB'}
            </div>
            <div className="mt-1 text-xs font-medium tabular-nums text-[#64748b] dark:text-slate-400">
              {z ? `Private per core · ${z.l2_line_bytes}B line` : 'Private per core'}
            </div>
          </div>

          <div className="p-4 rounded-[18px] border border-[#f3f4f6] dark:border-slate-800 bg-[#f8f9fc] dark:bg-[#0E131B] flex flex-col justify-between">
            <div className="text-xs font-bold text-[#64748b] dark:text-slate-400">
              L3 Shared Victim Cache
            </div>
            <div className="mt-2 text-sm font-extrabold tabular-nums text-[#1e293b] dark:text-slate-100">
              {z ? `${(z.l3_kb / 1024).toFixed(0)} MB` : host.cacheSize}
            </div>
            <div className="mt-1 text-xs font-medium tabular-nums text-[#64748b] dark:text-slate-400">
              {z ? `${z.phys_addr_bits}-bit phys / ${z.virt_addr_bits}-bit virt` : 'CCX Shared'}
            </div>
          </div>
        </div>

        {/* Active AMD Modules & ISA Line */}
        <div className="pt-3 border-t border-[#f3f4f6] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs font-medium">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#64748b] dark:text-slate-300">
            <span>
              zen_cpuid:{' '}
              <span className="text-[#10b981] font-bold">
                {mods?.zenCpuidModule ? 'Active' : 'Off'}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              zen_pmu + rdtscp:{' '}
              <span className="text-[#10b981] font-bold">
                {mods?.zenPmuModule ? 'Active' : 'Off'}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              AOCC (aoc++):{' '}
              <span className={mods?.aoccInstalled ? 'text-[#10b981] font-bold' : 'text-[#64748b]'}>
                {mods?.aoccInstalled ? 'Installed' : 'Host g++ fallback'}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              AMDuProfCLI:{' '}
              <span className={mods?.amdUprofInstalled ? 'text-[#10b981] font-bold' : 'text-[#64748b]'}>
                {mods?.amdUprofInstalled ? 'Installed' : 'RDTSCP fallback'}
              </span>
            </span>
          </div>

          <div className="text-[#64748b] dark:text-slate-400">
            {z?.sse4a ? 'SSE4a' : ''} {z?.avx2 ? '· AVX2' : ''} {z?.fma ? '· FMA3' : ''}{' '}
            {z?.avx512f ? '· AVX-512F' : ''} {z?.avx512_bf16 ? '· BF16' : ''}
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Search } from 'lucide-react';
import { AsmColumn, type RegFilter } from './AsmColumn';
import type { VariantAnalysis } from '../../types/telemetry';

interface AssemblyDiffPaneProps {
  baseline: VariantAnalysis | null;
  tuned: VariantAnalysis | null;
  selectedLine: number | null;
  onSelectLine: (line: number | null) => void;
}

export function AssemblyDiffPane({
  baseline,
  tuned,
  selectedLine,
  onSelectLine,
}: AssemblyDiffPaneProps) {
  const [filter, setFilter] = useState<RegFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const baseCount = baseline?.summary.totalInstructions ?? 0;
  const tunedCount = tuned?.summary.totalInstructions ?? 0;
  const deltaPct =
    baseCount > 0 ? Math.round(((tunedCount - baseCount) / baseCount) * 100) : null;

  return (
    <section
      aria-label="Side-by-side x86-64 disassembly diff"
      className="flex flex-col rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md"
    >
      <div className="px-6 py-4 border-b border-[#f3f4f6] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
            x86-64 Disassembly Diff
          </h2>
          {baseCount > 0 && tunedCount > 0 && deltaPct !== null && (
            <span className="text-xs font-medium tabular-nums text-[#64748b] dark:text-slate-400">
              {baseCount} → {tunedCount} insns ({deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`})
            </span>
          )}
          {baseline?.summary.hasRuntimeAliasCheck && !tuned?.summary.hasRuntimeAliasCheck && (
            <span className="text-xs font-bold text-[#10b981]">
              · Runtime alias check eliminated
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="relative flex items-center">
            <Search
              className="w-3.5 h-3.5 text-[#64748b] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter mnemonic or reg…"
              aria-label="Filter disassembly instructions"
              className="h-9 pl-9 pr-3 w-48 text-xs font-medium rounded-full border border-[#f3f4f6] dark:border-slate-700 bg-[#f8f9fc] dark:bg-[#0D1118] text-[#1e293b] dark:text-slate-100 placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#0d6efd]"
            />
          </label>

          <div
            className="flex items-center p-1 rounded-[12px] border border-[#f3f4f6] dark:border-slate-700 bg-[#f8f9fc] dark:bg-[#0D1118]"
            role="group"
            aria-label="Filter assembly instructions by register width"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'vector', label: 'Vector (zmm/ymm)' },
                { id: 'scalar', label: 'Scalar (xmm)' },
              ] as const
            ).map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-[10px] transition-all duration-300 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0d6efd] text-white shadow-sm'
                      : 'text-[#64748b] dark:text-slate-400 hover:text-[#1e293b] dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800">
        <AsmColumn
          title="Baseline Disassembly"
          variant={baseline}
          filter={filter}
          searchQuery={searchQuery}
          selectedLine={selectedLine}
          onSelectLine={onSelectLine}
        />
        <AsmColumn
          title="Tuned Disassembly"
          variant={tuned}
          filter={filter}
          searchQuery={searchQuery}
          selectedLine={selectedLine}
          onSelectLine={onSelectLine}
        />
      </div>
    </section>
  );
}

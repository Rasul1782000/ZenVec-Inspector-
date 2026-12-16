import { useEffect, useRef } from 'react';
import { getSimdPresentation } from '../../utils/formatters';
import type { AsmInstruction, VariantAnalysis } from '../../types/telemetry';

export type RegFilter = 'all' | 'vector' | 'scalar';

interface AsmColumnProps {
  title: string;
  variant: VariantAnalysis | null;
  filter: RegFilter;
  searchQuery: string;
  selectedLine: number | null;
  onSelectLine: (line: number | null) => void;
}

function filterInstructions(
  list: AsmInstruction[],
  filter: RegFilter,
  query: string
): AsmInstruction[] {
  const q = query.trim().toLowerCase();
  return list.filter((i) => {
    if (filter === 'vector') {
      if (i.simdClass !== 'zmm' && i.simdClass !== 'ymm' && i.simdClass !== 'xmm_vec') {
        return false;
      }
    } else if (filter === 'scalar') {
      if (i.simdClass !== 'xmm_scalar' && i.simdClass !== 'gather') {
        return false;
      }
    }
    if (q) {
      return i.raw.toLowerCase().includes(q) || i.address.toLowerCase().includes(q);
    }
    return true;
  });
}

function HighlightedOperands({ operands }: { operands: string }) {
  if (!operands) return null;
  const parts = operands.split(/(\b(?:zmm|ymm|xmm)\d+\b|ZMMWORD|YMMWORD|DWORD)/g);
  return (
    <span className="text-slate-600 dark:text-slate-300">
      {' '}
      {parts.map((part, idx) => {
        if (/^zmm\d+$/.test(part) || part === 'ZMMWORD') {
          return (
            <span key={idx} className="text-cyan-700 dark:text-cyan-300 font-semibold">
              {part}
            </span>
          );
        }
        if (/^ymm\d+$/.test(part) || part === 'YMMWORD') {
          return (
            <span key={idx} className="text-emerald-700 dark:text-emerald-300 font-semibold">
              {part}
            </span>
          );
        }
        if (/^xmm\d+$/.test(part)) {
          return (
            <span key={idx} className="text-amber-700 dark:text-amber-300 font-medium">
              {part}
            </span>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </span>
  );
}

export function AsmColumn({
  title,
  variant,
  filter,
  searchQuery,
  selectedLine,
  onSelectLine,
}: AsmColumnProps) {
  const firstMatchRef = useRef<HTMLTableRowElement | null>(null);
  const instructions = variant
    ? filterInstructions(variant.instructions, filter, searchQuery)
    : [];
  const s = variant?.summary;

  useEffect(() => {
    if (selectedLine !== null && firstMatchRef.current) {
      firstMatchRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedLine, variant]);

  firstMatchRef.current = null;
  let matchedRefAssigned = false;

  return (
    <div className="flex flex-col min-w-0 bg-white dark:bg-[#0B0E14]">
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#141A24] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {title}
          </span>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
            {variant?.functionName ?? '—'}
          </span>
        </div>

        {s && (
          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
            <span>{s.totalInstructions} insns</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                s.zmmCount > 0
                  ? 'text-cyan-600 dark:text-cyan-400 font-semibold'
                  : s.ymmCount > 0
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : 'text-amber-600 dark:text-amber-400 font-semibold'
              }
            >
              {s.maxVectorBits}-bit max
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {s.zmmCount} zmm / {s.ymmCount} ymm / {s.xmmScalarCount} scalar
            </span>
          </div>
        )}
      </div>

      <div className="h-[380px] overflow-auto workbench-scroll">
        {instructions.length === 0 ? (
          <div className="h-full flex items-center justify-center p-6 text-xs text-slate-500 dark:text-slate-400">
            No instructions match the active filter or search query.
          </div>
        ) : (
          <table className="w-full border-collapse font-mono text-xs leading-5">
            <tbody>
              {instructions.map((insn, idx) => {
                const st = getSimdPresentation(insn.simdClass);
                const isLineMatch =
                  selectedLine !== null && insn.sourceLine === selectedLine;
                let rowRef: ((el: HTMLTableRowElement | null) => void) | undefined;
                if (isLineMatch && !matchedRefAssigned) {
                  matchedRefAssigned = true;
                  rowRef = (el) => {
                    firstMatchRef.current = el;
                  };
                }

                return (
                  <tr
                    key={`${insn.address}-${idx}`}
                    ref={rowRef}
                    onClick={() => {
                      if (insn.sourceLine) onSelectLine(insn.sourceLine);
                    }}
                    className={`cursor-pointer transition-colors ${
                      isLineMatch
                        ? 'bg-cyan-500/20 ring-1 ring-inset ring-cyan-500/40'
                        : `${st.rowClass} hover:bg-slate-100 dark:hover:bg-slate-800/40`
                    }`}
                  >
                    <td className="w-12 px-2 py-0.5 text-right text-slate-400 dark:text-slate-600 tabular-nums select-none border-r border-slate-200 dark:border-slate-800/70">
                      {insn.address}
                    </td>
                    <td className="w-10 px-1.5 py-0.5 text-center text-[11px] text-slate-400 dark:text-slate-500 tabular-nums select-none border-r border-slate-200 dark:border-slate-800/70">
                      {insn.sourceLine ? `L${insn.sourceLine}` : ''}
                    </td>
                    <td className="px-2.5 py-0.5 whitespace-pre">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {insn.mnemonic}
                      </span>
                      <HighlightedOperands operands={insn.operands} />
                    </td>
                    <td
                      className={`w-24 px-2 py-0.5 text-right text-[11px] font-medium whitespace-nowrap ${st.tagClass}`}
                    >
                      {st.tag}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

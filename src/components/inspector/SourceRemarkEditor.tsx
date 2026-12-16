import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Code2, RotateCcw } from 'lucide-react';
import { CppSyntaxLine } from './CppSyntaxLine';
import type { CompilerRemark, KernelMeta } from '../../types/telemetry';

interface SourceRemarkEditorProps {
  kernel: KernelMeta | null;
  sourceCode: string;
  defaultSourceCode: string;
  remarks: CompilerRemark[];
  selectedLine: number | null;
  onSelectLine: (line: number | null) => void;
  onChangeSource: (next: string) => void;
  onCompileCustom: () => void;
  isBusy: boolean;
}

export function SourceRemarkEditor({
  kernel,
  sourceCode,
  defaultSourceCode,
  remarks,
  selectedLine,
  onSelectLine,
  onChangeSource,
  onCompileCustom,
  isBusy,
}: SourceRemarkEditorProps) {
  const [editMode, setEditMode] = useState(false);

  useEffect(() => {
    setEditMode(false);
  }, [kernel?.id]);

  const lines = sourceCode.split('\n');
  const isDirty = sourceCode !== defaultSourceCode;

  const remarksByLine = new Map<number, CompilerRemark[]>();
  for (const r of remarks) {
    const existing = remarksByLine.get(r.line) || [];
    existing.push(r);
    remarksByLine.set(r.line, existing);
  }

  const activeLineRemarks = selectedLine ? remarksByLine.get(selectedLine) || [] : [];

  return (
    <section
      aria-label="C++20 kernel source and compiler vectorization remarks"
      className="flex flex-col rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md"
    >
      <div className="px-6 py-4 border-b border-[#f3f4f6] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="text-base font-bold text-[#1e293b] dark:text-slate-100 truncate">
            {kernel ? `${kernel.index}. ${kernel.file}` : 'Kernel Source'}
          </h2>
          <span className="text-xs font-medium text-[#64748b] dark:text-slate-400 tabular-nums whitespace-nowrap">
            {remarks.filter((r) => r.kind === 'passed').length} vectorized ·{' '}
            {remarks.filter((r) => r.kind === 'missed').length} missed
          </span>
          {isDirty && (
            <span className="text-xs font-bold text-[#f97316] whitespace-nowrap">
              Modified
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isDirty && (
            <button
              type="button"
              onClick={() => onChangeSource(defaultSourceCode)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-[12px] border border-[#f3f4f6] dark:border-slate-700 bg-[#f8f9fc] dark:bg-[#151B26] text-[#64748b] dark:text-slate-300 hover:text-[#1e293b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-[12px] border transition-all duration-300 whitespace-nowrap shrink-0 cursor-pointer ${
              editMode
                ? 'border-[#0d6efd] bg-blue-50 text-[#0d6efd]'
                : 'border-[#f3f4f6] dark:border-slate-700 bg-[#f8f9fc] dark:bg-[#151B26] text-[#1e293b] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{editMode ? 'Inspect Remarks' : 'Edit C++'}</span>
          </button>
          {editMode && (
            <button
              type="button"
              onClick={() => {
                setEditMode(false);
                onCompileCustom();
              }}
              disabled={isBusy}
              className="px-4 py-1.5 text-xs font-bold rounded-[12px] bg-[#0d6efd] hover:bg-blue-600 disabled:opacity-50 text-white shadow-lg shadow-[#0d6efd]/20 transition-all duration-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Apply &amp; Recompile
            </button>
          )}
        </div>
      </div>

      {kernel && (
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-white dark:bg-[#11161F]">
          <div>
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              Baseline Bottleneck:{' '}
            </span>
            <span className="text-slate-600 dark:text-slate-300">{kernel.bottleneck}</span>
          </div>
          <div>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              Tuned Remediation:{' '}
            </span>
            <span className="text-slate-600 dark:text-slate-300">{kernel.remediation}</span>
          </div>
        </div>
      )}

      {editMode ? (
        <div className="p-3 bg-slate-50 dark:bg-[#0B0E14]">
          <textarea
            value={sourceCode}
            onChange={(e) => onChangeSource(e.target.value)}
            spellCheck={false}
            aria-label="Editable C++20 kernel source"
            className="w-full h-[360px] p-3 font-mono text-xs leading-6 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1118] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 resize-y workbench-scroll"
          />
        </div>
      ) : (
        <div className="max-h-[380px] overflow-auto workbench-scroll bg-white dark:bg-[#0B0E14]">
          <table className="w-full border-collapse font-mono text-xs leading-5">
            <tbody>
              {lines.map((lineText, idx) => {
                const lineNum = idx + 1;
                const lineRemarks = remarksByLine.get(lineNum) || [];
                const hasPassed = lineRemarks.some((r) => r.kind === 'passed');
                const hasMissed = lineRemarks.some((r) => r.kind === 'missed');
                const bestRemark =
                  lineRemarks.find((r) => r.kind === 'passed') ||
                  lineRemarks.find((r) => r.kind === 'missed') ||
                  lineRemarks[0];
                const isSelected = selectedLine === lineNum;

                return (
                  <tr
                    key={lineNum}
                    onClick={() => onSelectLine(isSelected ? null : lineNum)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-cyan-500/15 dark:bg-cyan-500/15'
                        : hasPassed
                          ? 'bg-emerald-500/[0.04] hover:bg-emerald-500/[0.09]'
                          : hasMissed
                            ? 'bg-amber-500/[0.04] hover:bg-amber-500/[0.09]'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="w-10 px-2.5 py-0.5 text-right select-none text-slate-400 dark:text-slate-600 tabular-nums border-r border-slate-200 dark:border-slate-800/70">
                      {lineNum}
                    </td>
                    <td className="w-40 px-2.5 py-0.5 select-none whitespace-nowrap border-r border-slate-200 dark:border-slate-800/70">
                      {hasPassed && bestRemark && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Vectorized
                            {bestRemark.vectorBytes ? ` ${bestRemark.vectorBytes * 8}b` : ''}
                          </span>
                        </span>
                      )}
                      {!hasPassed && hasMissed && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Missed</span>
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-0.5 whitespace-pre">
                      <CppSyntaxLine line={lineText} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#141A24] text-xs min-h-[42px] flex items-center justify-between gap-4">
        {selectedLine && activeLineRemarks.length > 0 ? (
          <div className="flex flex-col gap-1">
            {activeLineRemarks.map((r, i) => (
              <div key={i} className="flex items-center gap-2 font-mono">
                <span
                  className={
                    r.kind === 'passed'
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : r.kind === 'missed'
                        ? 'text-amber-600 dark:text-amber-400 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  Line {r.line}:{r.column} [{r.kind.toUpperCase()}]
                </span>
                <span className="text-slate-700 dark:text-slate-200">{r.message}</span>
              </div>
            ))}
          </div>
        ) : (
          <span className="text-slate-500 dark:text-slate-400">
            {selectedLine
              ? `Line ${selectedLine} selected — correlated x86-64 instructions are highlighted below.`
              : 'Click any C++ line to inspect compiler optimization remarks and scroll to correlated x86-64 disassembly.'}
          </span>
        )}

        {selectedLine !== null && (
          <button
            type="button"
            onClick={() => onSelectLine(null)}
            className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear selection
          </button>
        )}
      </div>
    </section>
  );
}

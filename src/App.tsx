import { useState } from 'react';
import { Loader2, Play, Search } from 'lucide-react';
import { LeftSidebar } from './components/layout/LeftSidebar';
import { RightSidebar } from './components/layout/RightSidebar';
import { KpiStrip } from './components/telemetry/KpiStrip';
import { CustomSimdBarChart } from './components/telemetry/CustomSimdBarChart';
import { QuickKernelLaunchCard } from './components/telemetry/QuickKernelLaunchCard';
import { KernelCardsGrid } from './components/telemetry/KernelCardsGrid';
import { BenchmarkSummaryTable } from './components/telemetry/BenchmarkSummaryTable';
import { TelemetryCockpit } from './components/telemetry/TelemetryCockpit';
import { ZenSiliconPanel } from './components/telemetry/ZenSiliconPanel';
import { SourceRemarkEditor } from './components/inspector/SourceRemarkEditor';
import { AssemblyDiffPane } from './components/inspector/AssemblyDiffPane';
import { ProjectGuideView } from './components/diagnostics/ProjectGuideView';
import { useTheme } from './hooks/useTheme';
import { useWorkbench } from './hooks/useWorkbench';
import type { KernelId, WorkspaceTab } from './types/telemetry';

export default function App() {
  const { isDark, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const wb = useWorkbench();

  const speedup =
    wb.stream.baselineSummary &&
    wb.stream.tunedSummary &&
    wb.stream.tunedSummary.median_ns > 0
      ? wb.stream.baselineSummary.median_ns / wb.stream.tunedSummary.median_ns
      : null;

  const handleSelectKernel = (id: KernelId) => {
    wb.updateConfig({ ...wb.config, kernelId: id });
  };

  const handleInspectCode = (id: KernelId) => {
    if (id !== wb.config.kernelId) {
      wb.updateConfig({ ...wb.config, kernelId: id });
    }
    setActiveTab('code');
  };

  const z = wb.host?.zenSilicon;

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0A0D12] text-[#1e293b] dark:text-slate-100 flex items-center justify-center">
      {/* 1440px 3-Column Fixed-Height Application Shell with Scrolling Internal Panels */}
      <div className="w-full max-w-[1440px] lg:h-[900px] lg:max-h-screen flex flex-col lg:flex-row bg-[#f8f9fc] dark:bg-[#0A0D12] overflow-hidden">
        <LeftSidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          host={wb.host}
          config={wb.config}
          onChangeConfig={wb.updateConfig}
          isDark={isDark}
          onToggleTheme={toggleTheme}
        />

        {/* Central Fluid Main Content Area */}
        <main className="flex-1 min-w-0 bg-[#f8f9fc] dark:bg-[#0A0D12] p-6 sm:p-8 overflow-y-auto workbench-scroll flex flex-col gap-6">
          {/* Header with 3xl bold title + Pill-shaped Search Bar + Primary CTA */}
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1e293b] dark:text-slate-100 truncate">
                {activeTab === 'dashboard' && 'ZenVec Overview'}
                {activeTab === 'telemetry' && 'Live Silicon Telemetry'}
                {activeTab === 'code' && 'C++20 Source & Assembly'}
                {activeTab === 'guide' && 'Architecture Guide'}
              </h1>
              <p className="mt-1 text-xs sm:text-sm font-medium text-[#64748b] dark:text-slate-400">
                {wb.analysis?.kernel.name ?? 'Auto-Vectorization Workbench'} ·{' '}
                {z ? `${z.vendor} ${z.zen_generation}` : 'AMD Ryzen'} ({wb.config.march})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <label className="relative flex-1 sm:flex-initial">
                <Search
                  className="w-4 h-4 text-[#64748b] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search kernels or ISA…"
                  aria-label="Search kernels and instructions"
                  className="w-full sm:w-64 h-11 bg-white dark:bg-[#11161F] rounded-full px-11 pr-4 text-xs font-medium text-[#1e293b] dark:text-slate-100 placeholder:text-[#64748b] border border-[#f3f4f6] dark:border-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#0d6efd]"
                />
              </label>

              <button
                type="button"
                onClick={wb.compileCurrentSource}
                disabled={wb.isBusy}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-[12px] bg-[#0d6efd] hover:bg-blue-600 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-[#0d6efd]/20 transition-all duration-300 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-wait"
              >
                {wb.isBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{wb.isBusy ? 'Running…' : 'Run Benchmark'}</span>
              </button>
            </div>
          </header>

          {wb.compileError && (
            <div
              role="alert"
              className="p-4 rounded-[20px] border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 text-xs font-mono text-rose-700 dark:text-rose-300 whitespace-pre-wrap"
            >
              {wb.compileError}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <>
              {/* 1. Stats Row */}
              <KpiStrip
                baselineSummary={wb.stream.baselineSummary}
                tunedSummary={wb.stream.tunedSummary}
                baselineAsm={wb.analysis?.baseline.summary ?? null}
                tunedAsm={wb.analysis?.tuned.summary ?? null}
              />

              {/* 2. Large Chart Area (2/3 width) + Quick Benchmark Launch Card (1/3 width) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
                <CustomSimdBarChart
                  baselineSamples={wb.stream.baselineSamples}
                  tunedSamples={wb.stream.tunedSamples}
                  baselineSummary={wb.stream.baselineSummary}
                  tunedSummary={wb.stream.tunedSummary}
                  isStreaming={wb.stream.isStreaming}
                />

                <QuickKernelLaunchCard
                  benchSize={wb.benchSize}
                  benchIters={wb.benchIters}
                  isBusy={wb.isBusy}
                  onLaunchBenchmark={(nextSize, nextIters) =>
                    wb.rerunBenchmark(nextSize, nextIters)
                  }
                />
              </div>

              {/* 3. Kernel Cards Grid (3 columns) */}
              <KernelCardsGrid
                kernels={wb.kernels}
                activeKernelId={wb.config.kernelId}
                activeSpeedup={speedup}
                activeMaxBits={wb.analysis?.tuned.summary.maxVectorBits ?? null}
                searchQuery={searchQuery}
                onSelectKernel={handleSelectKernel}
                onInspectCode={handleInspectCode}
              />

              {/* 4. Full-Width Summary & Verification Table */}
              <BenchmarkSummaryTable
                analysis={wb.analysis}
                baselineSummary={wb.stream.baselineSummary}
                tunedSummary={wb.stream.tunedSummary}
                searchQuery={searchQuery}
                onInspectAsm={() => setActiveTab('code')}
              />
            </>
          )}

          {activeTab === 'telemetry' && (
            <TelemetryCockpit
              isDark={isDark}
              host={wb.host}
              kernelId={wb.config.kernelId}
              isStreaming={wb.stream.isStreaming}
              activeVariant={wb.stream.activeVariant}
              baselineSamples={wb.stream.baselineSamples}
              tunedSamples={wb.stream.tunedSamples}
              baselineSummary={wb.stream.baselineSummary}
              tunedSummary={wb.stream.tunedSummary}
              baselineAsm={wb.analysis?.baseline.summary ?? null}
              tunedAsm={wb.analysis?.tuned.summary ?? null}
              streamError={wb.stream.streamError}
              benchSize={wb.benchSize}
              benchIters={wb.benchIters}
              onChangeParams={(nextSize, nextIters) =>
                wb.rerunBenchmark(nextSize, nextIters)
              }
              onRunBenchmark={() => wb.rerunBenchmark()}
              canRun={Boolean(wb.analysis?.buildId)}
              showSiliconPanel
            />
          )}

          {activeTab === 'code' && (
            <div className="flex flex-col gap-5">
              <SourceRemarkEditor
                kernel={wb.analysis?.kernel ?? null}
                sourceCode={wb.sourceDraft}
                defaultSourceCode={wb.analysis?.defaultSourceCode ?? ''}
                remarks={wb.analysis?.remarks ?? []}
                selectedLine={wb.selectedLine}
                onSelectLine={wb.setSelectedLine}
                onChangeSource={wb.setSourceDraft}
                onCompileCustom={wb.compileCurrentSource}
                isBusy={wb.isBusy}
              />

              <AssemblyDiffPane
                baseline={wb.analysis?.baseline ?? null}
                tuned={wb.analysis?.tuned ?? null}
                selectedLine={wb.selectedLine}
                onSelectLine={wb.setSelectedLine}
              />
            </div>
          )}

          {activeTab === 'guide' && (
            <div className="flex flex-col gap-5">
              <ProjectGuideView />
              <ZenSiliconPanel host={wb.host} />
            </div>
          )}
        </main>

        <RightSidebar
          host={wb.host}
          kernels={wb.kernels}
          activeKernelId={wb.config.kernelId}
          analysis={wb.analysis}
          runHistory={wb.runHistory}
          onSelectKernel={handleSelectKernel}
        />
      </div>
    </div>
  );
}

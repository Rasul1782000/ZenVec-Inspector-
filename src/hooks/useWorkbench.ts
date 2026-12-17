import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeKernel, fetchHostInfo } from '../api/zenvecClient';
import { useBenchmarkStream } from './useBenchmarkStream';
import type {
  AnalyzeResponse,
  BenchmarkRunRecord,
  CompileConfig,
  HostInfo,
  KernelMeta,
} from '../types/telemetry';

export function useWorkbench() {
  const [host, setHost] = useState<HostInfo | null>(null);
  const [kernels, setKernels] = useState<KernelMeta[]>([]);
  const [config, setConfig] = useState<CompileConfig>({
    kernelId: 'non_unit_stride',
    optLevel: '-O3',
    march: 'native',
    fastMath: false,
    openmpSimd: true,
  });

  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [sourceDraft, setSourceDraft] = useState('');
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [runHistory, setRunHistory] = useState<BenchmarkRunRecord[]>([]);
  const lastRecordedKeyRef = useRef<string | null>(null);

  const [benchSize, setBenchSize] = useState(131072);
  const [benchIters, setBenchIters] = useState(160);

  const stream = useBenchmarkStream();
  const { startBenchmark } = stream;

  const compileAndRun = useCallback(
    async (
      targetConfig: CompileConfig,
      customCode?: string,
      alsoRunBenchmark = true,
      overrideSize?: number,
      overrideIters?: number
    ) => {
      setIsCompiling(true);
      setCompileError(null);
      try {
        const result = await analyzeKernel(targetConfig, customCode);
        setAnalysis(result);
        setSourceDraft(result.sourceCode);
        setSelectedLine(null);

        if (alsoRunBenchmark) {
          startBenchmark({
            buildId: result.buildId,
            kernelId: targetConfig.kernelId,
            iters: overrideIters ?? benchIters,
            warmup: 30,
            size: overrideSize ?? benchSize,
          });
        }
      } catch (err: unknown) {
        setCompileError((err as Error).message);
      } finally {
        setIsCompiling(false);
      }
    },
    [benchIters, benchSize, startBenchmark]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let initialConfig = config;
      try {
        const data = await fetchHostInfo();
        if (cancelled) return;
        setHost(data.host);
        setKernels(data.kernels);
        if (data.host.amdRyzenVerified === false) {
          setCompileError(
            data.host.unsupportedReason ||
              'ZenVec Inspector is restricted to AuthenticAMD Ryzen/Zen processors.'
          );
          return;
        }
        if (
          data.host.supportedMarch.length > 0 &&
          !data.host.supportedMarch.some((m) => m.value === config.march)
        ) {
          initialConfig = { ...config, march: data.host.supportedMarch[0].value };
          setConfig(initialConfig);
        }
      } catch {
        // Fallback metadata handled in UI
      }
      if (!cancelled) {
        await compileAndRun(initialConfig, undefined, true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!analysis || !stream.baselineSummary || !stream.tunedSummary || stream.isStreaming) {
      return;
    }
    const key = `${analysis.buildId}:${stream.tunedSummary.median_ns}:${benchSize}`;
    if (lastRecordedKeyRef.current === key) return;
    lastRecordedKeyRef.current = key;

    const speedup =
      stream.tunedSummary.median_ns > 0
        ? stream.baselineSummary.median_ns / stream.tunedSummary.median_ns
        : 1;

    const record: BenchmarkRunRecord = {
      id: `${analysis.buildId}-${Date.now()}`,
      kernelId: analysis.kernel.id,
      kernelName: analysis.kernel.name,
      march: config.march,
      speedup,
      tunedGflops: stream.tunedSummary.gflops,
      maxVectorBits: analysis.tuned.summary.maxVectorBits,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setRunHistory((prev) => [record, ...prev].slice(0, 12));
  }, [
    analysis,
    benchSize,
    config.march,
    stream.baselineSummary,
    stream.isStreaming,
    stream.tunedSummary,
  ]);

  const updateConfig = useCallback(
    (next: CompileConfig) => {
      const kernelChanged = next.kernelId !== config.kernelId;
      setConfig(next);
      const customCode =
        !kernelChanged &&
        analysis?.defaultSourceCode &&
        sourceDraft !== analysis.defaultSourceCode
          ? sourceDraft
          : undefined;
      compileAndRun(next, customCode, true);
    },
    [analysis?.defaultSourceCode, compileAndRun, config.kernelId, sourceDraft]
  );

  const compileCurrentSource = useCallback(() => {
    const customCode =
      analysis?.defaultSourceCode && sourceDraft !== analysis.defaultSourceCode
        ? sourceDraft
        : undefined;
    compileAndRun(config, customCode, true);
  }, [analysis?.defaultSourceCode, compileAndRun, config, sourceDraft]);

  const rerunBenchmark = useCallback(
    (nextSize?: number, nextIters?: number) => {
      const targetSize = nextSize ?? benchSize;
      const targetIters = nextIters ?? benchIters;
      if (nextSize !== undefined) setBenchSize(nextSize);
      if (nextIters !== undefined) setBenchIters(nextIters);
      if (!analysis) return;
      startBenchmark({
        buildId: analysis.buildId,
        kernelId: config.kernelId,
        iters: targetIters,
        warmup: 30,
        size: targetSize,
      });
    },
    [analysis, benchIters, benchSize, config.kernelId, startBenchmark]
  );

  return {
    host,
    kernels,
    config,
    analysis,
    sourceDraft,
    setSourceDraft,
    selectedLine,
    setSelectedLine,
    isCompiling,
    compileError,
    benchSize,
    benchIters,
    runHistory,
    stream,
    isBusy: isCompiling || stream.isStreaming,
    updateConfig,
    compileCurrentSource,
    rerunBenchmark,
  };
}

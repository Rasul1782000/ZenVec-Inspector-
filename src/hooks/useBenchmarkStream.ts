import { useCallback, useEffect, useRef, useState } from 'react';
import type { BenchmarkSummary, KernelId, TelemetrySample } from '../types/telemetry';

interface StreamState {
  isStreaming: boolean;
  activeVariant: 'baseline' | 'tuned' | null;
  baselineSamples: TelemetrySample[];
  tunedSamples: TelemetrySample[];
  baselineSummary: BenchmarkSummary | null;
  tunedSummary: BenchmarkSummary | null;
  streamError: string | null;
}

export function useBenchmarkStream() {
  const [state, setState] = useState<StreamState>({
    isStreaming: false,
    activeVariant: null,
    baselineSamples: [],
    tunedSamples: [],
    baselineSummary: null,
    tunedSummary: null,
    streamError: null,
  });

  const esRef = useRef<EventSource | null>(null);
  const pendingBaseRef = useRef<TelemetrySample[]>([]);
  const pendingTunedRef = useRef<TelemetrySample[]>([]);
  const rafRef = useRef<number | null>(null);

  const flushBuffers = useCallback(() => {
    rafRef.current = null;
    if (pendingBaseRef.current.length === 0 && pendingTunedRef.current.length === 0) {
      return;
    }
    const baseBatch = pendingBaseRef.current;
    const tunedBatch = pendingTunedRef.current;
    pendingBaseRef.current = [];
    pendingTunedRef.current = [];

    setState((prev) => ({
      ...prev,
      activeVariant:
        tunedBatch.length > 0
          ? 'tuned'
          : baseBatch.length > 0
            ? 'baseline'
            : prev.activeVariant,
      baselineSamples:
        baseBatch.length > 0
          ? [...prev.baselineSamples, ...baseBatch]
          : prev.baselineSamples,
      tunedSamples:
        tunedBatch.length > 0
          ? [...prev.tunedSamples, ...tunedBatch]
          : prev.tunedSamples,
    }));
  }, []);

  const scheduleFlush = useCallback(() => {
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(flushBuffers);
    }
  }, [flushBuffers]);

  const stopStream = useCallback(() => {
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startBenchmark = useCallback(
    (params: {
      buildId: string;
      kernelId: KernelId;
      iters?: number;
      warmup?: number;
      size?: number;
    }) => {
      stopStream();
      pendingBaseRef.current = [];
      pendingTunedRef.current = [];

      setState({
        isStreaming: true,
        activeVariant: 'baseline',
        baselineSamples: [],
        tunedSamples: [],
        baselineSummary: null,
        tunedSummary: null,
        streamError: null,
      });

      const qs = new URLSearchParams({
        buildId: params.buildId,
        kernelId: params.kernelId,
        iters: String(params.iters ?? 160),
        warmup: String(params.warmup ?? 30),
        size: String(params.size ?? 131072),
      });

      const es = new EventSource(`/api/benchmark/stream?${qs.toString()}`);
      esRef.current = es;

      es.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.event === 'sample') {
            const sample: TelemetrySample = {
              variant: msg.variant,
              iter: msg.iter,
              total_iters: msg.total_iters,
              ns: msg.ns,
              cycles: msg.cycles,
              gflops: msg.gflops,
              gb_per_sec: msg.gb_per_sec,
            };
            if (sample.variant === 'baseline') {
              pendingBaseRef.current.push(sample);
            } else {
              pendingTunedRef.current.push(sample);
            }
            scheduleFlush();
          } else if (msg.event === 'summary') {
            flushBuffers();
            const summary: BenchmarkSummary = {
              variant: msg.variant,
              median_ns: msg.median_ns,
              min_ns: msg.min_ns,
              p95_ns: msg.p95_ns,
              median_cycles: msg.median_cycles,
              gflops: msg.gflops,
              gb_per_sec: msg.gb_per_sec,
              max_abs_error: msg.max_abs_error,
              pmu_hardware_active: Boolean(msg.pmu_hardware_active),
              hw_cycles: msg.hw_cycles,
              hw_instructions: msg.hw_instructions,
              hw_cache_misses: msg.hw_cache_misses,
              hw_branch_misses: msg.hw_branch_misses,
            };
            setState((prev) => ({
              ...prev,
              baselineSummary:
                summary.variant === 'baseline' ? summary : prev.baselineSummary,
              tunedSummary:
                summary.variant === 'tuned' ? summary : prev.tunedSummary,
            }));
          } else if (msg.event === 'error') {
            setState((prev) => ({
              ...prev,
              streamError: msg.message || 'Benchmark stream error',
            }));
          } else if (msg.event === 'done') {
            flushBuffers();
            setState((prev) => ({
              ...prev,
              isStreaming: false,
              activeVariant: null,
            }));
            stopStream();
          }
        } catch {
          // ignore malformed event chunks
        }
      };

      es.onerror = () => {
        flushBuffers();
        setState((prev) => ({
          ...prev,
          isStreaming: false,
          activeVariant: null,
          streamError:
            prev.baselineSummary || prev.tunedSummary
              ? prev.streamError
              : 'Connection to benchmark stream closed unexpectedly.',
        }));
        stopStream();
      };
    },
    [flushBuffers, scheduleFlush, stopStream]
  );

  useEffect(() => {
    return () => stopStream();
  }, [stopStream]);

  return {
    ...state,
    startBenchmark,
    stopStream,
  };
}

import { KpiStrip } from './KpiStrip';
import { ExecutionTraceChart } from './ExecutionTraceChart';
import { CodegenPmuTable } from './CodegenPmuTable';
import { LatencyDistributionChart } from './LatencyDistributionChart';
import { RooflineChart } from './RooflineChart';
import { SiliconRadarChart } from './SiliconRadarChart';
import { ZenSiliconPanel } from './ZenSiliconPanel';
import type {
  AsmSummary,
  BenchmarkSummary,
  HostInfo,
  KernelId,
  TelemetrySample,
} from '../../types/telemetry';

interface TelemetryCockpitProps {
  isDark: boolean;
  host: HostInfo | null;
  kernelId: KernelId;
  isStreaming: boolean;
  activeVariant: 'baseline' | 'tuned' | null;
  baselineSamples: TelemetrySample[];
  tunedSamples: TelemetrySample[];
  baselineSummary: BenchmarkSummary | null;
  tunedSummary: BenchmarkSummary | null;
  baselineAsm: AsmSummary | null;
  tunedAsm: AsmSummary | null;
  streamError: string | null;
  benchSize: number;
  benchIters: number;
  onChangeParams: (nextSize: number, nextIters: number) => void;
  onRunBenchmark: () => void;
  canRun: boolean;
  showSiliconPanel?: boolean;
}

export function TelemetryCockpit(props: TelemetryCockpitProps) {
  return (
    <section
      aria-label="Live AMD Ryzen execution and hardware telemetry"
      className="flex flex-col gap-6"
    >
      <KpiStrip
        baselineSummary={props.baselineSummary}
        tunedSummary={props.tunedSummary}
        baselineAsm={props.baselineAsm}
        tunedAsm={props.tunedAsm}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <ExecutionTraceChart
          isDark={props.isDark}
          isStreaming={props.isStreaming}
          activeVariant={props.activeVariant}
          baselineSamples={props.baselineSamples}
          tunedSamples={props.tunedSamples}
          baselineSummary={props.baselineSummary}
          tunedSummary={props.tunedSummary}
          streamError={props.streamError}
          benchSize={props.benchSize}
          benchIters={props.benchIters}
          onChangeParams={props.onChangeParams}
          onRunBenchmark={props.onRunBenchmark}
          canRun={props.canRun}
        />

        <CodegenPmuTable
          isDark={props.isDark}
          baselineSummary={props.baselineSummary}
          tunedSummary={props.tunedSummary}
          baselineAsm={props.baselineAsm}
          tunedAsm={props.tunedAsm}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        <LatencyDistributionChart
          isDark={props.isDark}
          isStreaming={props.isStreaming}
          baselineSamples={props.baselineSamples}
          tunedSamples={props.tunedSamples}
          baselineSummary={props.baselineSummary}
          tunedSummary={props.tunedSummary}
        />

        <RooflineChart
          isDark={props.isDark}
          kernelId={props.kernelId}
          baselineSummary={props.baselineSummary}
          tunedSummary={props.tunedSummary}
        />

        <SiliconRadarChart
          isDark={props.isDark}
          baselineSummary={props.baselineSummary}
          tunedSummary={props.tunedSummary}
          baselineAsm={props.baselineAsm}
          tunedAsm={props.tunedAsm}
        />
      </div>

      {props.showSiliconPanel && <ZenSiliconPanel host={props.host} />}
    </section>
  );
}

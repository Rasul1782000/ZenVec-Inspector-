import type {
  AnalyzeResponse,
  CompileConfig,
  HostInfo,
  KernelMeta,
} from '../types/telemetry';

export async function fetchHostInfo(): Promise<{
  host: HostInfo;
  kernels: KernelMeta[];
}> {
  const resp = await fetch('/api/host');
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data.error || 'Failed to detect host CPU information');
  }
  return data;
}

export async function analyzeKernel(
  config: CompileConfig,
  customSource?: string
): Promise<AnalyzeResponse> {
  const resp = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...config,
      customSource,
    }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data.error || 'Compilation failed');
  }
  return data as AnalyzeResponse;
}

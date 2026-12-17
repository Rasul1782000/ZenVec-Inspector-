export type KernelId =
  | 'pointer_aliasing'
  | 'non_unit_stride'
  | 'loop_dependency'
  | 'fp_reduction';

export type WorkspaceTab = 'dashboard' | 'telemetry';

export interface BenchmarkRunRecord {
  id: string;
  kernelId: KernelId;
  kernelName: string;
  march: string;
  speedup: number;
  tunedGflops: number;
  maxVectorBits: number;
  timestamp: string;
}

export interface MarchOption {
  value: string;
  label: string;
}

export interface ZenSiliconInfo {
  vendor: string;
  family: number;
  model: number;
  stepping: number;
  is_amd_zen: boolean;
  zen_generation: string;
  l1d_kb: number;
  l1i_kb: number;
  l1_line_bytes: number;
  l1d_ways: number;
  l2_kb: number;
  l2_line_bytes: number;
  l3_kb: number;
  phys_addr_bits: number;
  virt_addr_bits: number;
  sse4a: boolean;
  avx2: boolean;
  fma: boolean;
  avx512f: boolean;
  avx512vl: boolean;
  avx512_bf16: boolean;
  avx512_vnni: boolean;
  rdtscp: boolean;
}

export interface AmdModulesStatus {
  zenCpuidModule: boolean;
  zenPmuModule: boolean;
  zenRdtscpTimer: boolean;
  aoccInstalled: boolean;
  amdUprofInstalled: boolean;
  linuxPerfInstalled: boolean;
}

export interface HostInfo {
  cpuVendor: string;
  cpuModelName: string;
  cpuFamily: string;
  cpuModel: string;
  cpuMhz: number;
  cacheSize: string;
  cores: number;
  arch: string;
  isaCapabilities: string[];
  compilerVersion: string;
  objdumpVersion: string;
  zenSilicon?: ZenSiliconInfo | null;
  amdRyzenVerified?: boolean;
  unsupportedReason?: string;
  amdModules?: AmdModulesStatus;
  supportedMarch: MarchOption[];
}

export interface KernelMeta {
  id: KernelId;
  index: string;
  name: string;
  file: string;
  baselineFn: string;
  tunedFn: string;
  bottleneck: string;
  remediation: string;
  asmSignature: string;
}

export interface CompilerRemark {
  line: number;
  column: number;
  kind: 'passed' | 'missed' | 'note';
  pass: string;
  message: string;
  vectorBytes: number | null;
}

export type SimdClass =
  | 'zmm'
  | 'ymm'
  | 'xmm_vec'
  | 'xmm_scalar'
  | 'gather'
  | 'scalar'
  | 'control';

export interface AsmInstruction {
  address: string;
  mnemonic: string;
  operands: string;
  raw: string;
  sourceLine: number | null;
  simdClass: SimdClass;
}

export interface AsmSummary {
  totalInstructions: number;
  zmmCount: number;
  ymmCount: number;
  xmmVecCount: number;
  xmmScalarCount: number;
  gatherCount: number;
  maxVectorBits: number;
  hasRuntimeAliasCheck: boolean;
}

export interface VariantAnalysis {
  functionName: string;
  instructions: AsmInstruction[];
  summary: AsmSummary;
  remarks: CompilerRemark[];
}

export interface AnalyzeResponse {
  buildId: string;
  kernel: KernelMeta;
  commandLine: string;
  sourceCode: string;
  defaultSourceCode: string;
  remarks: CompilerRemark[];
  baseline: VariantAnalysis;
  tuned: VariantAnalysis;
  gimpleIr: string;
  rawOptimizerOutput: string;
}

export interface TelemetrySample {
  variant: 'baseline' | 'tuned';
  iter: number;
  total_iters: number;
  ns: number;
  cycles: number;
  gflops: number;
  gb_per_sec: number;
}

export interface BenchmarkSummary {
  variant: 'baseline' | 'tuned';
  median_ns: number;
  min_ns: number;
  p95_ns: number;
  median_cycles: number;
  gflops: number;
  gb_per_sec: number;
  max_abs_error: number;
  pmu_hardware_active: boolean;
  hw_cycles: number;
  hw_instructions: number;
  hw_cache_misses: number;
  hw_branch_misses: number;
}

export interface RegressionGateResult {
  kernelId: KernelId;
  name: string;
  hasPassedRemark: boolean;
  hasVectorRegs: boolean;
  zeroGather: boolean;
  maxVectorBits: number;
  accuracyOk: boolean;
  maxAbsError: number;
  baselineMedianNs: number;
  tunedMedianNs: number;
  speedup: number;
  passed: boolean;
}

export interface CompileConfig {
  kernelId: KernelId;
  optLevel: '-O2' | '-O3' | '-Ofast';
  march: string;
  fastMath: boolean;
  openmpSimd: boolean;
}

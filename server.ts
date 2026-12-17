import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

export type KernelId =
  | 'pointer_aliasing'
  | 'non_unit_stride'
  | 'loop_dependency'
  | 'fp_reduction';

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

const KERNELS: KernelMeta[] = [
  {
    id: 'pointer_aliasing',
    index: '01',
    name: 'Pointer Aliasing (SAXPY)',
    file: '01_pointer_aliasing.cpp',
    baselineFn: 'saxpy_baseline',
    tunedFn: 'saxpy_tuned',
    bottleneck:
      'Six unqualified float pointers (o0..o3, x, y) exceed the compiler runtime alias-check threshold, forcing a scalar xmm fallback loop.',
    remediation:
      'Annotate all pointer parameters with __restrict__ to prove disjoint buffers and unlock 512-bit/256-bit SIMD.',
    asmSignature: 'Replaces scalar xmm vfmadd213ss/vaddss loop with packed zmm/ymm vfmadd213ps vector ops.',
  },
  {
    id: 'non_unit_stride',
    index: '02',
    name: 'Non-Unit Stride (AoS vs SoA)',
    file: '02_non_unit_stride.cpp',
    baselineFn: 'stride_aos_baseline',
    tunedFn: 'stride_soa_tuned',
    bottleneck:
      'Array-of-Structs (ParticleAoS) spaces consecutive x fields by 32 bytes, preventing contiguous vector loads.',
    remediation:
      'Refactor into Structure-of-Arrays (x[], vx[]) for unit-stride 4-byte contiguous memory access.',
    asmSignature: 'Replaces strided/gather loads with contiguous packed vmovups and vfmadd213ps.',
  },
  {
    id: 'loop_dependency',
    index: '03',
    name: 'Loop-Carried RAW Dependency',
    file: '03_loop_dependency.cpp',
    baselineFn: 'recurrence_baseline',
    tunedFn: 'recurrence_tuned',
    bottleneck:
      'Inner loop along time step t reads out[t-1] on every iteration, creating a strict read-after-write chain.',
    remediation:
      'Interchange loops into [t][channel] layout so the inner loop sweeps independent channels in SIMD lanes.',
    asmSignature: 'Eliminates scalar vmulss/vaddss dependency stall; unlocks full 16-wide zmm/ymm FMA.',
  },
  {
    id: 'fp_reduction',
    index: '04',
    name: 'IEEE-754 FP Reduction',
    file: '04_fp_reduction.cpp',
    baselineFn: 'fp_reduction_baseline',
    tunedFn: 'fp_reduction_tuned',
    bottleneck:
      'Strict IEEE-754 associativity forbids reordering floating-point additions in sequential dot-product loops.',
    remediation:
      'Add #pragma omp simd reduction(+:sum) or -ffast-math to authorize parallel vector accumulators.',
    asmSignature: 'Replaces sequential vfmadd231ss xmm with packed zmm/ymm accumulators and horizontal sum.',
  },
];

const ALLOWED_OPT = new Set(['-O2', '-O3', '-Ofast']);
const ALLOWED_MARCH = new Set(['znver1', 'znver2', 'znver3', 'native']);

interface CompilerRemark {
  line: number;
  column: number;
  kind: 'passed' | 'missed' | 'note';
  pass: string;
  message: string;
  vectorBytes: number | null;
}

type SimdClass =
  | 'zmm'
  | 'ymm'
  | 'xmm_vec'
  | 'xmm_scalar'
  | 'gather'
  | 'scalar'
  | 'control';

interface AsmInstruction {
  address: string;
  mnemonic: string;
  operands: string;
  raw: string;
  sourceLine: number | null;
  simdClass: SimdClass;
}

interface AsmSummary {
  totalInstructions: number;
  zmmCount: number;
  ymmCount: number;
  xmmVecCount: number;
  xmmScalarCount: number;
  gatherCount: number;
  maxVectorBits: number;
  hasRuntimeAliasCheck: boolean;
}

interface VariantAnalysis {
  functionName: string;
  instructions: AsmInstruction[];
  summary: AsmSummary;
  remarks: CompilerRemark[];
}

interface BuildCacheEntry {
  buildId: string;
  binaryPath: string;
  kernelId: KernelId;
  createdAt: number;
}

const buildCache = new Map<string, BuildCacheEntry>();

function pruneBuildCache() {
  const now = Date.now();
  for (const [id, entry] of buildCache.entries()) {
    if (now - entry.createdAt > 1000 * 60 * 30) {
      buildCache.delete(id);
      const dir = path.dirname(entry.binaryPath);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}

interface ZenSiliconInfo {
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

let cachedZenSilicon: ZenSiliconInfo | null = null;

async function probeZenSilicon(): Promise<ZenSiliconInfo | null> {
  if (cachedZenSilicon) return cachedZenSilicon;
  try {
    const probeSrc = path.join(__dirname, 'cpp', 'amd_zen', 'zen_cpuid_probe.cpp');
    const probeBin = '/tmp/zenvec_cpuid_probe';
    await execFileAsync('g++', ['-std=c++20', '-O2', probeSrc, '-o', probeBin]);
    const { stdout } = await execFileAsync(probeBin, []);
    cachedZenSilicon = JSON.parse(stdout.trim()) as ZenSiliconInfo;
    return cachedZenSilicon;
  } catch {
    return null;
  }
}

async function assertAmdRyzenHost(): Promise<ZenSiliconInfo> {
  const zen = await probeZenSilicon();
  if (!zen || !zen.is_amd_zen || zen.vendor !== 'AuthenticAMD') {
    throw new Error(
      `AMD Ryzen/Zen hardware required: detected vendor="${zen?.vendor ?? 'Unknown'}" (${zen?.zen_generation ?? 'Non-AMD CPU'}). Compilation and benchmarking are locked to AuthenticAMD Zen processors.`
    );
  }
  return zen;
}

async function detectBinary(name: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync('which', [name]);
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

async function getHostInfo() {
  let cpuVendor = 'AuthenticAMD';
  let cpuModelName = 'AMD Zen Processor';
  let cpuFamily = '25';
  let cpuModel = '17';
  let cpuMhz = '3100.0';
  let cacheSize = '8192 KB';
  let flags: string[] = [];

  try {
    const cpuinfo = fs.readFileSync('/proc/cpuinfo', 'utf8');
    const getField = (key: string) => {
      const m = cpuinfo.match(new RegExp(`^${key}\\s*:\\s*(.+)$`, 'm'));
      return m ? m[1].trim() : '';
    };
    cpuVendor = getField('vendor_id') || cpuVendor;
    const rawModel = getField('model name');
    cpuFamily = getField('cpu family') || cpuFamily;
    cpuModel = getField('model') || cpuModel;
    cpuMhz = getField('cpu MHz') || cpuMhz;
    cacheSize = getField('cache size') || cacheSize;
    const rawFlags = getField('flags');
    flags = rawFlags ? rawFlags.split(/\s+/) : [];

    if (rawModel && rawModel.toLowerCase() !== 'unknown') {
      cpuModelName = rawModel;
    } else if (cpuVendor === 'AuthenticAMD' && cpuFamily === '25') {
      cpuModelName = `AMD Zen 4 (Family ${cpuFamily} Model ${cpuModel})`;
    } else if (cpuVendor === 'AuthenticAMD' && cpuFamily === '23') {
      cpuModelName = `AMD Zen 2/3 (Family ${cpuFamily} Model ${cpuModel})`;
    }
  } catch {
    // Fallback handled above
  }

  let compilerVersion = 'g++ 12.2.0';
  try {
    const { stdout } = await execFileAsync('g++', ['--version']);
    compilerVersion = stdout.split('\n')[0]?.trim() || compilerVersion;
  } catch {
    // ignore
  }

  let objdumpVersion = 'GNU objdump 2.40';
  try {
    const { stdout } = await execFileAsync('objdump', ['--version']);
    objdumpVersion = stdout.split('\n')[0]?.trim() || objdumpVersion;
  } catch {
    // ignore
  }

  const [zenSilicon, aoccPath, uprofPath, perfPath] = await Promise.all([
    probeZenSilicon(),
    detectBinary('aoc++'),
    detectBinary('AMDuProfCLI'),
    detectBinary('perf'),
  ]);

  const isaCapabilities = ['sse4_2', 'sse4a', 'avx', 'avx2', 'fma', 'avx512f', 'avx512_bf16', 'rdtscp'].filter(
    (f) => flags.includes(f)
  );

  const amdRyzenVerified = Boolean(zenSilicon?.is_amd_zen && zenSilicon?.vendor === 'AuthenticAMD');
  const unsupportedReason = amdRyzenVerified
    ? undefined
    : `ZenVec Inspector is locked to AMD Ryzen/Zen processors (detected ${zenSilicon?.vendor ?? cpuVendor} · ${zenSilicon?.zen_generation ?? 'Unsupported CPU'}).`;

  const supportedMarch = zenSilicon?.avx512f
    ? [
        { value: 'native', label: 'Zen 4 AVX-512 (-march=native)' },
        { value: 'znver3', label: 'Zen 3 AVX2 (-march=znver3)' },
        { value: 'znver2', label: 'Zen 2 AVX2 (-march=znver2)' },
        { value: 'znver1', label: 'Zen 1 AVX2 (-march=znver1)' },
      ]
    : [
        { value: 'znver3', label: 'Zen 3 AVX2 (-march=znver3)' },
        { value: 'znver2', label: 'Zen 2 AVX2 (-march=znver2)' },
        { value: 'znver1', label: 'Zen 1 AVX2 (-march=znver1)' },
      ];

  return {
    cpuVendor,
    cpuModelName,
    cpuFamily,
    cpuModel,
    cpuMhz: Number.parseFloat(cpuMhz) || 3100,
    cacheSize,
    cores: os.cpus().length,
    arch: os.arch(),
    isaCapabilities,
    compilerVersion,
    objdumpVersion,
    zenSilicon,
    amdRyzenVerified,
    unsupportedReason,
    amdModules: {
      zenCpuidModule: true,
      zenPmuModule: true,
      zenRdtscpTimer: isaCapabilities.includes('rdtscp'),
      aoccInstalled: Boolean(aoccPath),
      amdUprofInstalled: Boolean(uprofPath),
      linuxPerfInstalled: Boolean(perfPath),
    },
    supportedMarch,
  };
}

function classifyInstruction(mnemonic: string, operands: string): SimdClass {
  const m = mnemonic.toLowerCase();
  const op = operands.toLowerCase();

  if (m.includes('gather')) return 'gather';
  if (op.includes('zmm')) return 'zmm';
  if (op.includes('ymm')) return 'ymm';

  if (op.includes('xmm')) {
    const isScalarFP =
      m.endsWith('ss') ||
      m.endsWith('sd') ||
      m === 'vmovss' ||
      m === 'movss' ||
      m === 'vmovsd' ||
      m === 'movsd';
    return isScalarFP ? 'xmm_scalar' : 'xmm_vec';
  }

  if (
    m.startsWith('j') ||
    m === 'call' ||
    m === 'ret' ||
    m === 'cmp' ||
    m === 'test'
  ) {
    return 'control';
  }
  return 'scalar';
}

function parseRemarks(stderr: string, targetBasename: string): CompilerRemark[] {
  const remarks: CompilerRemark[] = [];
  const seen = new Set<string>();

  for (const rawLine of stderr.split('\n')) {
    const match = rawLine.match(
      /^(.+?):(\d+):(\d+):\s+(optimized|missed|note):\s+(.+)$/
    );
    if (!match) continue;
    const [, filePath, lineStr, colStr, kindRaw, msgRaw] = match;
    if (!filePath.endsWith(targetBasename)) continue;

    const line = Number.parseInt(lineStr, 10);
    const column = Number.parseInt(colStr, 10);
    const message = msgRaw.trim();

    if (kindRaw === 'note' && message.startsWith('*****')) continue;

    const kind: CompilerRemark['kind'] =
      kindRaw === 'optimized'
        ? 'passed'
        : kindRaw === 'missed'
          ? 'missed'
          : 'note';

    const vecMatch = message.match(/using\s+(\d+)\s+byte\s+vectors/i);
    const vectorBytes = vecMatch ? Number.parseInt(vecMatch[1], 10) : null;

    const dedupKey = `${line}:${kind}:${message}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    remarks.push({
      line,
      column,
      kind,
      pass: 'loop-vectorize',
      message,
      vectorBytes,
    });
  }

  return remarks;
}

function parseObjdumpForFunction(
  objdumpOut: string,
  fnSubstring: string,
  sourceLines: string[]
): { instructions: AsmInstruction[]; summary: AsmSummary } {
  const lines = objdumpOut.split('\n');
  let inside = false;
  let currentSourceLine: number | null = null;
  const instructions: AsmInstruction[] = [];

  // Map source line text trimmed -> 1-based line numbers for accurate matching from objdump -S
  const lineLookup = new Map<string, number[]>();
  sourceLines.forEach((text, idx) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const arr = lineLookup.get(trimmed) || [];
    arr.push(idx + 1);
    lineLookup.set(trimmed, arr);
  });

  let minSeenLine = 1;

  for (const line of lines) {
    const fnHeader = line.match(/^[0-9a-fA-F]+\s+<(.+)>:$/);
    if (fnHeader) {
      if (inside) break;
      if (fnHeader[1].includes(`${fnSubstring}(`)) {
        inside = true;
        // Find starting line in source
        const declIdx = sourceLines.findIndex((s) => s.includes(`${fnSubstring}(`));
        if (declIdx >= 0) {
          minSeenLine = declIdx + 1;
          currentSourceLine = declIdx + 1;
        }
      }
      continue;
    }
    if (!inside) continue;

    const insnMatch = line.match(/^\s*([0-9a-fA-F]+):\s+([a-zA-Z0-9_.]+)(?:\s+(.*))?$/);
    if (insnMatch) {
      const [, address, mnemonic, operandsRaw = ''] = insnMatch;
      const operands = operandsRaw.trim();
      instructions.push({
        address,
        mnemonic,
        operands,
        raw: `${mnemonic}${operands ? ' ' + operands : ''}`,
        sourceLine: currentSourceLine,
        simdClass: classifyInstruction(mnemonic, operands),
      });
    } else {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('Disassembly of section') && !trimmed.startsWith('file format')) {
        const candidates = lineLookup.get(trimmed);
        if (candidates && candidates.length > 0) {
          const best = candidates.find((c) => c >= minSeenLine) ?? candidates[0];
          currentSourceLine = best;
          minSeenLine = best;
        }
      }
    }
  }

  let zmmCount = 0;
  let ymmCount = 0;
  let xmmVecCount = 0;
  let xmmScalarCount = 0;
  let gatherCount = 0;

  for (const insn of instructions) {
    if (insn.simdClass === 'zmm') zmmCount++;
    else if (insn.simdClass === 'ymm') ymmCount++;
    else if (insn.simdClass === 'xmm_vec') xmmVecCount++;
    else if (insn.simdClass === 'xmm_scalar') xmmScalarCount++;
    else if (insn.simdClass === 'gather') gatherCount++;
  }

  const maxVectorBits =
    zmmCount > 0 ? 512 : ymmCount > 0 ? 256 : xmmVecCount > 0 ? 128 : 32;

  const summary: AsmSummary = {
    totalInstructions: instructions.length,
    zmmCount,
    ymmCount,
    xmmVecCount,
    xmmScalarCount,
    gatherCount,
    maxVectorBits,
    hasRuntimeAliasCheck: false,
  };

  return { instructions, summary };
}

function splitRemarksByFunction(
  remarks: CompilerRemark[],
  sourceLines: string[],
  baselineFn: string,
  tunedFn: string
) {
  const baseIdx = sourceLines.findIndex((l) => l.includes(`${baselineFn}(`));
  const tunedIdx = sourceLines.findIndex((l) => l.includes(`${tunedFn}(`));
  const baseStart = baseIdx >= 0 ? baseIdx + 1 : 1;
  const tunedStart = tunedIdx >= 0 ? tunedIdx + 1 : Number.MAX_SAFE_INTEGER;

  const baselineRemarks: CompilerRemark[] = [];
  const tunedRemarks: CompilerRemark[] = [];

  for (const r of remarks) {
    if (tunedStart > baseStart) {
      if (r.line >= tunedStart) tunedRemarks.push(r);
      else if (r.line >= baseStart) baselineRemarks.push(r);
    } else {
      if (r.line >= baseStart) baselineRemarks.push(r);
      else tunedRemarks.push(r);
    }
  }

  return { baselineRemarks, tunedRemarks };
}

function validateSafeCustomCode(code: string): string | null {
  const banned = [
    '#include',
    'system(',
    'popen(',
    'exec',
    'fork(',
    'syscall(',
    'asm(',
    '__asm',
    'fopen',
    'std::ifstream',
    'std::ofstream',
    'dlopen',
  ];
  const lower = code.toLowerCase();
  for (const token of banned) {
    if (token === '#include') {
      // Only allow #include "kernels.hpp"
      const includes = code.match(/#include\s+[<"].+[>"]/g) || [];
      for (const inc of includes) {
        if (!inc.includes('"kernels.hpp"') && !inc.includes('<cstddef>') && !inc.includes('<cmath>')) {
          return `Disallowed header directive in sandboxed kernel editor: ${inc}`;
        }
      }
    } else if (lower.includes(token)) {
      return `Disallowed token in sandboxed kernel editor: ${token}`;
    }
  }
  return null;
}

async function compileAndInspect(params: {
  kernelId: KernelId;
  optLevel: string;
  march: string;
  fastMath: boolean;
  openmpSimd: boolean;
  customSource?: string;
}) {
  await assertAmdRyzenHost();

  const kernelMeta = KERNELS.find((k) => k.id === params.kernelId);
  if (!kernelMeta) {
    throw new Error(`Unknown kernelId: ${params.kernelId}`);
  }
  if (!ALLOWED_OPT.has(params.optLevel)) {
    throw new Error(`Unsupported optimization flag: ${params.optLevel}`);
  }
  if (!ALLOWED_MARCH.has(params.march)) {
    throw new Error(`Unsupported AMD Zen -march flag: ${params.march}`);
  }

  const originalKernelPath = path.join(__dirname, 'cpp', 'kernels', kernelMeta.file);
  const defaultSource = fs.readFileSync(originalKernelPath, 'utf8');
  const sourceToCompile = params.customSource?.trim() ? params.customSource : defaultSource;

  if (params.customSource?.trim()) {
    const err = validateSafeCustomCode(sourceToCompile);
    if (err) throw new Error(err);
  }

  pruneBuildCache();
  const buildHash = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        kernelId: params.kernelId,
        optLevel: params.optLevel,
        march: params.march,
        fastMath: params.fastMath,
        openmpSimd: params.openmpSimd,
        sourceToCompile,
      })
    )
    .digest('hex')
    .slice(0, 12);

  const workDir = path.join('/tmp', `zenvec_build_${buildHash}`);
  fs.mkdirSync(workDir, { recursive: true });

  const targetKernelFile = path.join(workDir, kernelMeta.file);
  fs.writeFileSync(targetKernelFile, sourceToCompile, 'utf8');

  const kernelsHeaderSrc = path.join(__dirname, 'cpp', 'kernels', 'kernels.hpp');
  fs.copyFileSync(kernelsHeaderSrc, path.join(workDir, 'kernels.hpp'));

  const flags = [
    '-std=c++20',
    params.optLevel,
    `-march=${params.march}`,
    '-g',
    '-fopt-info-vec-all',
  ];
  if (params.fastMath) flags.push('-ffast-math');
  if (params.openmpSimd) flags.push('-fopenmp-simd');

  const objPath = path.join(workDir, 'kernel.o');
  let compilerStderr = '';
  try {
    const { stderr } = await execFileAsync('g++', [
      ...flags,
      `-I${workDir}`,
      '-c',
      targetKernelFile,
      '-o',
      objPath,
    ]);
    compilerStderr = stderr;
  } catch (err: unknown) {
    const e = err as { stderr?: string; message?: string };
    throw new Error(e.stderr || e.message || 'C++ compilation failed');
  }

  // Generate GIMPLE/optimized IR dump for the IR & Remarks view
  let gimpleIr = '';
  try {
    const dumpPath = path.join(workDir, 'ir.gimple');
    await execFileAsync('g++', [
      '-std=c++20',
      params.optLevel,
      `-march=${params.march}`,
      ...(params.fastMath ? ['-ffast-math'] : []),
      ...(params.openmpSimd ? ['-fopenmp-simd'] : []),
      `-I${workDir}`,
      `-fdump-tree-optimized=${dumpPath}`,
      '-c',
      targetKernelFile,
      '-o',
      path.join(workDir, 'ir_tmp.o'),
    ]);
    if (fs.existsSync(dumpPath)) {
      gimpleIr = fs.readFileSync(dumpPath, 'utf8').slice(0, 18000);
    }
  } catch {
    gimpleIr = '';
  }

  // Run objdump with source interleaving
  const { stdout: objdumpOut } = await execFileAsync('objdump', [
    '-d',
    '-S',
    '--demangle',
    '--no-show-raw-insn',
    '-M',
    'intel',
    objPath,
  ]);

  const sourceLines = sourceToCompile.split('\n');
  const allRemarks = parseRemarks(compilerStderr, kernelMeta.file);
  const { baselineRemarks, tunedRemarks } = splitRemarksByFunction(
    allRemarks,
    sourceLines,
    kernelMeta.baselineFn,
    kernelMeta.tunedFn
  );

  const baseAsm = parseObjdumpForFunction(objdumpOut, kernelMeta.baselineFn, sourceLines);
  const tunedAsm = parseObjdumpForFunction(objdumpOut, kernelMeta.tunedFn, sourceLines);

  baseAsm.summary.hasRuntimeAliasCheck = baselineRemarks.some((r) =>
    r.message.toLowerCase().includes('versioned for vectorization')
  );
  tunedAsm.summary.hasRuntimeAliasCheck = tunedRemarks.some((r) =>
    r.message.toLowerCase().includes('versioned for vectorization')
  );

  // Build executable benchmark runner linking all other kernels + harness
  const runnerPath = path.join(workDir, 'zenvec_runner');
  if (!fs.existsSync(runnerPath)) {
    const allKernelFiles = KERNELS.map((k) =>
      k.id === params.kernelId
        ? targetKernelFile
        : path.join(__dirname, 'cpp', 'kernels', k.file)
    );
    const harnessMain = path.join(__dirname, 'cpp', 'harness', 'main.cpp');
    await execFileAsync('g++', [
      '-std=c++20',
      params.optLevel,
      `-march=${params.march}`,
      ...(params.fastMath ? ['-ffast-math'] : []),
      ...(params.openmpSimd ? ['-fopenmp-simd'] : []),
      `-I${path.join(__dirname, 'cpp', 'kernels')}`,
      `-I${path.join(__dirname, 'cpp', 'harness')}`,
      harnessMain,
      ...allKernelFiles,
      '-o',
      runnerPath,
    ]);
  }

  buildCache.set(buildHash, {
    buildId: buildHash,
    binaryPath: runnerPath,
    kernelId: params.kernelId,
    createdAt: Date.now(),
  });

  const baselineAnalysis: VariantAnalysis = {
    functionName: kernelMeta.baselineFn,
    instructions: baseAsm.instructions,
    summary: baseAsm.summary,
    remarks: baselineRemarks,
  };

  const tunedAnalysis: VariantAnalysis = {
    functionName: kernelMeta.tunedFn,
    instructions: tunedAsm.instructions,
    summary: tunedAsm.summary,
    remarks: tunedRemarks,
  };

  return {
    buildId: buildHash,
    kernel: kernelMeta,
    commandLine: `g++ ${flags.join(' ')} -c ${kernelMeta.file} -o kernel.o`,
    sourceCode: sourceToCompile,
    defaultSourceCode: defaultSource,
    remarks: allRemarks,
    baseline: baselineAnalysis,
    tuned: tunedAnalysis,
    gimpleIr,
    rawOptimizerOutput: compilerStderr,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/host', async (_req, res) => {
    try {
      const host = await getHostInfo();
      res.json({ host, kernels: KERNELS });
    } catch (err: unknown) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/analyze', async (req, res) => {
    try {
      const {
        kernelId = 'non_unit_stride',
        optLevel = '-O3',
        march = 'native',
        fastMath = false,
        openmpSimd = true,
        customSource,
      } = req.body ?? {};

      const result = await compileAndInspect({
        kernelId,
        optLevel,
        march,
        fastMath: Boolean(fastMath),
        openmpSimd: Boolean(openmpSimd),
        customSource: typeof customSource === 'string' ? customSource : undefined,
      });
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/benchmark/stream', async (req, res) => {
    try {
      await assertAmdRyzenHost();
    } catch (err: unknown) {
      res.status(403).json({ error: (err as Error).message });
      return;
    }

    const buildId = String(req.query.buildId || '');
    const kernelId = String(req.query.kernelId || 'non_unit_stride');
    const iters = Math.min(500, Math.max(20, Number(req.query.iters) || 140));
    const warmup = Math.min(100, Math.max(5, Number(req.query.warmup) || 25));
    const size = Math.min(524288, Math.max(4096, Number(req.query.size) || 131072));

    const cached = buildCache.get(buildId);
    if (!cached || !fs.existsSync(cached.binaryPath)) {
      res.status(404).json({ error: 'Compiled build expired or not found. Re-compile first.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const child = spawn(
      cached.binaryPath,
      [
        '--kernel',
        kernelId,
        '--mode',
        'both',
        '--warmup',
        String(warmup),
        '--iters',
        String(iters),
        '--size',
        String(size),
        '--stream',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    let buffer = '';
    child.stdout.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        res.write(`data: ${trimmed}\n\n`);
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      res.write(
        `data: ${JSON.stringify({ event: 'error', message: chunk.toString('utf8') })}\n\n`
      );
    });

    child.on('close', (code) => {
      if (buffer.trim()) {
        res.write(`data: ${buffer.trim()}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ event: 'done', exitCode: code })}\n\n`);
      res.end();
    });

    req.on('close', () => {
      if (!child.killed) child.kill('SIGTERM');
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZenVec Inspector running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

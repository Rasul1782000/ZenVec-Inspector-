# ZenVec Inspector — Project Details

**ZenVec Inspector** is a full-stack compiler auto-vectorization diagnostics and **AMD Ryzen (Zen)** hardware performance workbench. It connects high-level **C++20** loop structures directly to AMD x86-64 SIMD machine instructions (**256-bit AVX2 `ymm`** and **512-bit AVX-512 `zmm`**) and measures real execution latency, throughput, and memory bandwidth live on AMD silicon.

---

## 1. What This Project Is About

Modern C++ compilers frequently fall back to 1-element-at-a-time scalar (`xmm`) instructions when pointer aliasing, non-unit memory strides, loop-carried dependencies, or strict IEEE-754 floating-point associativity prevent safe auto-vectorization. Diagnosing why a hot loop failed to vectorize normally requires reading compiler optimization logs, disassembling object files with `objdump`, and writing custom microbenchmarks.

**ZenVec Inspector** automates that entire workflow inside an interactive web workbench:

1. **Probes Host AMD Silicon**: Queries AMD CPUID leaves to inspect the host processor family, Zen generation, L1d/L1i/L2/L3 cache geometry, and supported SIMD instruction sets (`SSE4a`, `AVX2`, `FMA3`, `AVX-512F`, `BF16`, `RDTSCP`).
2. **Compiles Baseline vs. Tuned Kernels**: Compiles paired unoptimized (scalar/strided) and optimized (vectorized) C++20 kernels with `-march=native`, `x86-64-v4`, `znver3`, `znver2`, or `znver1` and `-fopt-info-vec-all`.
3. **Correlates Source Remarks with x86-64 Assembly**: Maps compiler `optimized` / `missed` vectorization remarks directly to DWARF-interleaved Intel-syntax x86-64 disassembly (`xmm`, `ymm`, `zmm`).
4. **Streams Live Ryzen Telemetry**: Executes the compiled native binary on the host AMD CPU and streams per-iteration latency (`ns`), serialized `RDTSCP` cycles, `GFLOP/s`, and `GB/s` over Server-Sent Events (SSE).

---

## 2. Languages, Frameworks & Libraries

| Layer | Technology / Library | Role in Application |
| --- | --- | --- |
| **Frontend UI** | **React 19**, **TypeScript**, **Tailwind CSS v4**, **Vite 8** | Modular 3-column interactive workbench using `Plus Jakarta Sans` typography and `#f8f9fc` / `#ffffff` soft surfaces. |
| **Data Visualization** | **Apache ECharts 6**, **Custom CSS Bar Chart** | Interactive execution trace curves, SIMD register distribution, latency histograms, Zen 4 Roofline plots, 5-axis silicon radar, and animated CSS bars with dark hover tooltips. |
| **Icons & Styling** | **Lucide React**, **JetBrains Mono** | Clean affordance icons and monospace tabular figures for assembly, C++ source, and numeric telemetry. |
| **Backend Orchestrator** | **Node.js (v22)**, **Express 4**, **TypeScript (`tsx`)** | Exposes REST and SSE endpoints, invokes `g++` and `objdump`, caches compiled binaries, and streams live benchmark samples. |
| **Native Compute Engine** | **C++20**, **GCC (`g++`)**, **OpenMP SIMD**, **GNU `objdump`** | Compiles deterministic kernel binaries and extracts DWARF-annotated machine code. |

---

## 3. Dedicated AMD Ryzen / Zen Modules (`cpp/amd_zen/`)

The native execution layer is built directly on four dedicated AMD Zen C++20 modules:

| Module File | Purpose & Silicon Integration |
| --- | --- |
| `cpp/amd_zen/zen_cpuid.hpp` | Executes `cpuid` instructions across leaves `0x00000000`, `0x00000001`, `0x00000007`, `0x80000001`, `0x80000005`, `0x80000006`, and `0x80000008` to extract AMD Zen generation, cache sizes/associativity, and ISA feature bits. |
| `cpp/amd_zen/zen_cpuid_probe.cpp` | Standalone C++20 probe binary invoked by the backend at startup to report real host AMD silicon metadata as JSON. |
| `cpp/amd_zen/zen_pmu.hpp` | Defines AMD Family 17h/19h PMU event selectors (`0x0076` cycles, `0x00C0` retired instructions, `0x0003` packed SSE/AVX FLOPs, `0x0064` L1d cache refills), wraps `perf_event_open`, and provides serialized `zen_rdtscp_begin()` / `zen_rdtscp_end()` cycle counters. |
| `cpp/amd_zen/zen_vector_dispatch.hpp` | Runtime SIMD dispatcher selecting optimal Zen execution width (`Avx512_512`, `Avx2_256`, or `Scalar32`) based on probed CPUID flags. |

---

## 4. Built-in C++20 Benchmark Kernels (`cpp/kernels/`)

| # | Kernel Name | Source File | Bottleneck Demonstrated | Vectorized Remediation |
| --- | --- | --- | --- | --- |
| **01** | **Pointer Aliasing (SAXPY)** | `01_pointer_aliasing.cpp` | Six unqualified pointers (`o0..o3`, `x`, `y`) exceed the compiler's runtime alias-check limit, causing a scalar `xmm` fallback. | Annotates parameters with `__restrict__` to prove disjoint memory buffers and unlock `zmm`/`ymm` FMA. |
| **02** | **Non-Unit Stride (AoS vs SoA)** | `02_non_unit_stride.cpp` | `ParticleAoS` spaces `x` fields 32 bytes apart, preventing unit-stride vector loads. | Refactors into Structure-of-Arrays (`x[]`, `vx[]`) for contiguous SIMD loads and stores. |
| **03** | **Loop-Carried RAW Dependency** | `03_loop_dependency.cpp` | Inner loop over time (`out[t] = out[t-1] * coeff + in[t]`) creates a strict read-after-write chain. | Interchanges loops into `[t][channel]` layout so the inner loop processes independent channels in SIMD lanes. |
| **04** | **IEEE-754 FP Reduction** | `04_fp_reduction.cpp` | Strict IEEE-754 addition ordering blocks parallel floating-point accumulators. | Uses `#pragma omp simd reduction(+:sum)` to authorize multi-lane vector accumulators while validating error `< 1e-4`. |

---

## 5. System Architecture & API Surface

```text
React 19 Three-Column UI (Vite / Tailwind CSS v4 / ECharts)
   │  REST (JSON) + Server-Sent Events (SSE)
   ▼
Express Server (server.ts)
   ├── GET  /api/host              → Host CPUID telemetry, Zen modules & kernel catalog
   ├── POST /api/analyze           → Compiles C++20 kernel (-fopt-info-vec-all), runs objdump -d -S
   └── GET  /api/benchmark/stream  → Spawns native zenvec_runner and streams live SSE samples
   │
   ▼
Native C++20 Runner (cpp/harness/main.cpp + cpp/amd_zen/* + cpp/kernels/*)
```

### Supported AMD Target Flags
- `native` — Zen 4 AVX-512 (`-march=native`)
- `x86-64-v4` — AVX-512 (`-march=x86-64-v4`)
- `znver3` — Zen 3 AVX2 (`-march=znver3`)
- `znver2` — Zen 2 AVX2 (`-march=znver2`)
- `znver1` — Zen 1 AVX2 (`-march=znver1`)

---

## 6. Workspace Layout & UI Features

The application uses a 1440px three-column workbench layout with `#f8f9fc` canvas background, `24px`-rounded `#ffffff` cards, and `#0d6efd` / `#f97316` / `#10b981` / `#ec4899` / `#a855f7` accents:

- **Left Navigation Sidebar (`256px`)**: Dual-circle ZenVec brand mark, orange AMD Zen target selector (`-march`), vertical navigation with blue active indicator pill (`Overview`, `Live Telemetry`, `Code & Assembly`, `Project Guide`), and host silicon summary card.
- **Main Content Area**:
  - **Overview**: 4 icon-left KPI stat cards, interactive 12px-rounded CSS SIMD bar chart with hover duration tooltips, quick buffer-size sweep card (`4,096` to `524,288` floats), 3-column optimization kernel cards, and full-width codegen & execution summary table with live search filtering.
  - **Live Telemetry**: Apache ECharts Ryzen Execution Trace (`ns`, `Cycles`, `GFLOP/s`), SIMD Register Mix bar chart, Latency Distribution histogram, Zen 4 Roofline Model, 5-axis Silicon Efficiency Radar, and CPUID Cache Hierarchy diagram.
  - **Code & Assembly**: Editable C++20 kernel viewer with green `Vectorized` / amber `Missed` gutter markers and synchronized side-by-side x86-64 disassembly diff.
  - **Project Guide**: Practical reference guide explaining usage, architecture, and real-world domains.
- **Right Silicon Sidebar (`320px`)**: Host CPU profile and active SIMD summary, pink-highlighted session calendar widget, kernel suite quick-run list, and interactive vectorization audit checklist.

---

## 7. Project Directory Structure

```text
/
├── Project details.md
├── README.md
├── index.html
├── metadata.json
├── package.json
├── server.ts
├── tsconfig.json
├── vite.config.ts
├── cpp/
│   ├── amd_zen/
│   │   ├── zen_cpuid.hpp
│   │   ├── zen_cpuid_probe.cpp
│   │   ├── zen_pmu.hpp
│   │   └── zen_vector_dispatch.hpp
│   ├── harness/
│   │   ├── harness.hpp
│   │   └── main.cpp
│   └── kernels/
│       ├── kernels.hpp
│       ├── 01_pointer_aliasing.cpp
│       ├── 02_non_unit_stride.cpp
│       ├── 03_loop_dependency.cpp
│       └── 04_fp_reduction.cpp
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── api/zenvecClient.ts
    ├── hooks/
    │   ├── useBenchmarkStream.ts
    │   ├── useTheme.ts
    │   └── useWorkbench.ts
    ├── types/telemetry.ts
    ├── utils/formatters.ts
    └── components/
        ├── layout/ (LeftSidebar.tsx, RightSidebar.tsx)
        ├── telemetry/ (KpiStrip.tsx, CustomSimdBarChart.tsx, QuickKernelLaunchCard.tsx,
        │               KernelCardsGrid.tsx, BenchmarkSummaryTable.tsx, ExecutionTraceChart.tsx,
        │               CodegenPmuTable.tsx, LatencyDistributionChart.tsx, RooflineChart.tsx,
        │               SiliconRadarChart.tsx, ZenSiliconPanel.tsx, TelemetryCockpit.tsx, EChartBox.tsx)
        ├── inspector/ (SourceRemarkEditor.tsx, AssemblyDiffPane.tsx, AsmColumn.tsx, CppSyntaxLine.tsx)
        └── diagnostics/ (ProjectGuideView.tsx)
```

---

## 8. Where It Is Used & Practical Application

- **Game Engines & Real-Time Simulation**: Refactoring Entity-Component-System particle and transform arrays from AoS to SoA for large Ryzen frame-time improvements.
- **HPC & Scientific Computing**: Eliminating pointer aliasing and loop dependencies across solvers running on AMD EPYC and Threadripper systems.
- **Audio DSP & Media Processing**: Auditing inner DSP and pixel-processing loops to confirm packed AVX2/AVX-512 FMA emission without scalar fallbacks.
- **Quantitative Finance & Edge Inference**: Accelerating reductions and vector math while verifying floating-point parity (`max_abs_error < 1e-4`).

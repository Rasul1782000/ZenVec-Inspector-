# ZenVec Inspector — AMD Ryzen Auto-Vectorization & Real-Time Telemetry Workbench

**ZenVec Inspector** is a real-time compiler vectorization diagnostics and AMD Ryzen hardware performance workbench. It demonstrates how C++20 loop structures and memory layouts compile down to AMD Zen SIMD instructions (**AVX2 `ymm`** and **AVX-512 `zmm`**) and measures the resulting speedup directly on live AMD silicon.

---

## 1. What This Project Is About

Modern CPUs achieve massive throughput by executing the same math operation across 8 (`256-bit AVX2`) or 16 (`512-bit AVX-512`) floating-point values simultaneously in a single instruction. However, compilers frequently fall back to slow 1-element-at-a-time scalar (`xmm`) instructions due to pointer aliasing, strided structs, loop-carried dependencies, or strict IEEE-754 floating-point ordering rules.

**ZenVec Inspector** bridges that gap in one simple white-themed visual dashboard:
1. **Probes the host AMD Ryzen/EPYC processor** directly via CPUID (`AuthenticAMD` family, model, L1/L2/L3 cache hierarchy, and SIMD ISA flags).
2. **Compiles paired Baseline (scalar/blocked) vs. Tuned (vectorized) C++20 kernels** specifically for AMD Zen microarchitectures (`znver1`, `znver2`, `znver3`, and Zen 4 `native` AVX-512).
3. **Extracts compiler vectorization diagnostics & x86-64 disassembly** (`xmm` vs. `ymm`/`zmm` registers).
4. **Executes both binaries live on the AMD CPU** and streams cycle-accurate `RDTSCP` + wall-clock telemetry in real time to interactive charts.

---

## 2. Languages, Frameworks & AMD Modules Used

| Layer | Technologies & Modules | Purpose |
| --- | --- | --- |
| **Frontend UI** | **React 19**, **TypeScript**, **Tailwind CSS v4**, **Apache ECharts**, **Lucide Icons**, **Vite** | Clean white engineering dashboard with interactive area traces, histograms, Roofline plots, radar profiles, and synchronized C++ / x86-64 disassembly views. |
| **Backend Server** | **Node.js (v22)**, **Express**, **TypeScript (`tsx`)**, **Server-Sent Events (SSE)** | Orchestrates AMD Zen compilation, parses compiler remarks and `objdump` disassembly, and streams real-time benchmark samples over HTTP SSE. |
| **Native Compute Core** | **C++20**, **GCC (`g++ 12.2`)** with `-march=znver1..3 / native`, **OpenMP SIMD**, **GNU `objdump`** | Compiles deterministic microbenchmarks and extracts DWARF-mapped x86-64 assembly. |
| **AMD Ryzen / Zen Modules** | **`cpp/amd_zen/zen_cpuid.hpp`**, **`cpp/amd_zen/zen_cpuid_probe.cpp`**, **`cpp/amd_zen/zen_pmu.hpp`**, **`cpp/amd_zen/zen_vector_dispatch.hpp`** | Dedicated C++20 modules that query AMD CPUID leaves (`0x80000001`, `0x80000005`, `0x80000006`), wrap AMD Family 17h/19h PMU counters + serialized `RDTSCP` timers, and verify AMD Zen vector capabilities at runtime. |

---

## 3. How It Works & How It Is Used

1. **Select a Kernel Scenario** from the toolbar:
   - `01. Pointer Aliasing (SAXPY)` — unqualified pointers vs. `__restrict__`
   - `02. Non-Unit Stride (AoS vs SoA)` — Array-of-Structs vs. Structure-of-Arrays
   - `03. Loop-Carried RAW Dependency` — sequential time-inner recurrence vs. SIMD channel-inner layout
   - `04. IEEE-754 FP Reduction` — sequential sum vs. `#pragma omp simd reduction(+:sum)`
2. **Choose an AMD Zen Target** (`Zen 4 AVX-512`, `Zen 3 AVX2`, `Zen 2 AVX2`, or `Zen 1 AVX2`).
3. **Click `Compile & Run`** (or switch workloads—runs automatically):
   - The backend compiles the C++20 kernel for your selected AMD target, inspects the resulting assembly, and launches the native binary on the host AMD CPU.
   - Live iteration samples stream directly into the dashboard graphs.

---

## 4. Where It Is Used (Real-World Domains)

- **Game Engines & Real-Time Physics (ECS)**: Refactoring particle/transform updates from Array-of-Structs (`AoS`) to Structure-of-Arrays (`SoA`) to unlock 5×+ frame-budget gains on AMD Ryzen desktops and consoles.
- **High-Performance Computing (HPC) & Simulation**: Eliminating memory-aliasing bottlenecks and loop-carried dependencies in fluid dynamics, finite-element solvers, and weather models running on AMD EPYC / Threadripper clusters.
- **Audio DSP, Image Processing & Video Codecs**: Ensuring real-time filters, FFTs, and convolution loops emit packed `ymm`/`zmm` FMA instructions with zero scalar fallbacks.
- **Quantitative Finance & Edge AI Inference**: Speeding up dot-product reductions, matrix kernels, and risk simulations while verifying floating-point parity (`max_abs_error < 1e-4`).

---

## 5. How We Can Use This in Practice

1. **Diagnose Why a Loop Didn't Vectorize**: Open the **Code & Assembly** view to see green `Vectorized 512b` vs. amber `Missed` markers directly beside each C++ loop line.
2. **Verify Real Register Emission**: Click any C++ line to highlight its exact x86-64 instructions and verify whether the compiler emitted `vfmadd213ps zmm` (16 floats/cycle) instead of scalar `vmovss xmm` (1 float/cycle).
3. **Test Your Own C++ Fixes Live**: Click **Edit C++**, add `__restrict__` or `#pragma omp simd` or change struct layout, click **Apply & Recompile**, and immediately measure the speedup on real silicon.
4. **Compare Zen Generations**: Switch between `-march=znver3` (256-bit AVX2) and `-march=native` (Zen 4 512-bit AVX-512) to measure how wider Zen vector pipes change Roofline throughput and cache bandwidth.

---

## 6. How We See This in a Real-Time Application

During every run, the C++20 harness executes warmup iterations to warm L1/L2 caches and then streams timed iteration batches (`ns`, `RDTSCP cycles`, `GFLOP/s`, `GB/s`) via **Server-Sent Events** to the browser:
- **KPI Sparklines & Speedup Arc Gauge** update live as samples arrive.
- **Execution Trace** renders smooth Baseline vs. Tuned latency/cycle/GFLOP/s curves with median reference lines.
- **Latency Distribution Histogram** reveals tight, deterministic cache-hit clustering on vectorized code vs. wider variance on strided scalar code.
- **Zen 4 Roofline Plot & 5-Axis Radar** show the kernel jumping from the scalar ceiling toward the L2 bandwidth and AVX-512 compute roof in real time.
- **AMD Silicon Pipeline Diagram** displays the live CPUID-probed Core → L1d → L2 → Shared L3 hierarchy powering the execution.

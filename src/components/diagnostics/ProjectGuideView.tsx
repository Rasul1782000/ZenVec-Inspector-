export function ProjectGuideView() {
  return (
    <div className="flex flex-col gap-5">
      <section className="p-6 rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm">
        <h2 className="text-xl font-extrabold text-[#1e293b] dark:text-slate-100">
          ZenVec Inspector — Project Architecture &amp; Practical Guide
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#64748b] dark:text-slate-300">
          ZenVec Inspector is a real-time compiler auto-vectorization diagnostics and AMD Ryzen hardware performance workbench. It connects high-level C++20 loop structures directly to AMD Zen SIMD instructions (AVX2 <code className="font-mono text-xs">ymm</code> and AVX-512 <code className="font-mono text-xs">zmm</code>) and streams live cycle-accurate execution telemetry from the host AMD silicon.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="p-6 rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm transition-all duration-300 hover:shadow-md">
          <h3 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
            Languages, Frameworks &amp; AMD Modules
          </h3>
          <dl className="mt-4 flex flex-col gap-3 text-xs">
            <div>
              <dt className="font-bold text-[#0d6efd]">Frontend UI</dt>
              <dd className="text-[#64748b] dark:text-slate-400 mt-0.5">
                React 19, TypeScript, Tailwind CSS v4, Apache ECharts, Vite
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#f97316]">Backend Orchestrator</dt>
              <dd className="text-[#64748b] dark:text-slate-400 mt-0.5">
                Node.js v22, Express, TypeScript, Server-Sent Events (SSE)
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#10b981]">Native Compute &amp; Compiler</dt>
              <dd className="text-[#64748b] dark:text-slate-400 mt-0.5">
                C++20, g++ with AMD Zen flags (<code className="font-mono">znver1..3 / native</code>), GNU <code className="font-mono">objdump</code>
              </dd>
            </div>
            <div>
              <dt className="font-bold text-[#a855f7]">Dedicated AMD Zen Modules</dt>
              <dd className="text-[#64748b] dark:text-slate-400 font-mono text-[11px] mt-0.5">
                cpp/amd_zen/zen_cpuid.hpp · zen_pmu.hpp · zen_vector_dispatch.hpp
              </dd>
            </div>
          </dl>
        </section>

        <section className="p-6 rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm transition-all duration-300 hover:shadow-md">
          <h3 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
            Where It Is Used in Industry
          </h3>
          <ul className="mt-4 flex flex-col gap-2.5 text-xs text-[#64748b] dark:text-slate-300 list-disc pl-4">
            <li>
              <strong className="text-[#1e293b] dark:text-slate-100">Game Engines &amp; Physics:</strong> Converting Array-of-Structs particle loops into Structure-of-Arrays for 5×+ frame-time reductions on Ryzen CPUs.
            </li>
            <li>
              <strong className="text-[#1e293b] dark:text-slate-100">HPC &amp; Scientific Solvers:</strong> Eliminating pointer aliasing and loop-carried dependencies on AMD EPYC and Threadripper nodes.
            </li>
            <li>
              <strong className="text-[#1e293b] dark:text-slate-100">Audio DSP &amp; Video Processing:</strong> Ensuring real-time filters emit packed AVX2/AVX-512 FMA instructions without scalar fallbacks.
            </li>
            <li>
              <strong className="text-[#1e293b] dark:text-slate-100">Quant Finance &amp; Edge AI:</strong> Accelerating dot-product reductions while validating floating-point numerical accuracy.
            </li>
          </ul>
        </section>

        <section className="p-6 rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm transition-all duration-300 hover:shadow-md">
          <h3 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
            How to Use It in Practice
          </h3>
          <ol className="mt-4 flex flex-col gap-2.5 text-xs text-[#64748b] dark:text-slate-300 list-decimal pl-4">
            <li>Pick an AMD Zen target architecture in the left sidebar and click any optimization workload card.</li>
            <li>Compare the scalar vs. SIMD bars in the Overview chart and trigger custom array sweeps from the orange launch card.</li>
            <li>Switch to <strong>Code &amp; Assembly</strong> to inspect vectorized vs. missed loop remarks and click lines to jump to x86-64 disassembly.</li>
            <li>Click <strong>Edit C++</strong>, test <code className="font-mono">__restrict__</code> or <code className="font-mono">#pragma omp simd</code>, and re-run live on Ryzen silicon.</li>
          </ol>
        </section>

        <section className="p-6 rounded-[24px] border border-[#f3f4f6] dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-sm transition-all duration-300 hover:shadow-md">
          <h3 className="text-base font-bold text-[#1e293b] dark:text-slate-100">
            How You See It in Real-Time Application
          </h3>
          <ul className="mt-4 flex flex-col gap-2.5 text-xs text-[#64748b] dark:text-slate-300 list-disc pl-4">
            <li>
              <strong className="text-[#1e293b] dark:text-slate-100">Live SSE Execution Trace:</strong> Streams real iteration latency (ns), serialized <code className="font-mono">RDTSCP</code> cycles, and GFLOP/s directly from the native binary.
            </li>
            <li>
              <strong className="text-[#1e293b] dark:text-slate-100">Latency Distribution &amp; Roofline:</strong> Visualizes deterministic cache-hit clustering and compares attained GFLOP/s against Zen 4 memory and AVX-512 compute ceilings.
            </li>
            <li>
              <strong className="text-[#1e293b] dark:text-slate-100">AMD Silicon Pipeline:</strong> Displays live CPUID-probed Core → L1d → L2 → L3 cache geometry powering every benchmark.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}

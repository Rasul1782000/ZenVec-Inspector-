import { useState, type FormEvent } from 'react';
import { Loader2, Play } from 'lucide-react';

interface QuickKernelLaunchCardProps {
  benchSize: number;
  benchIters: number;
  isBusy: boolean;
  onLaunchBenchmark: (nextSize: number, nextIters: number) => void;
}

export function QuickKernelLaunchCard({
  benchSize,
  benchIters,
  isBusy,
  onLaunchBenchmark,
}: QuickKernelLaunchCardProps) {
  const [sizeInput, setSizeInput] = useState(String(benchSize));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(sizeInput.replace(/[^0-9]/g, ''), 10);
    const clamped = Number.isFinite(parsed)
      ? Math.min(524288, Math.max(4096, parsed))
      : benchSize;
    setSizeInput(String(clamped));
    onLaunchBenchmark(clamped, benchIters);
  };

  return (
    <section
      aria-label="Quick benchmark launcher"
      className="relative overflow-hidden rounded-[24px] bg-[#fff7ed] dark:bg-orange-950/25 border border-orange-100/80 dark:border-orange-500/20 shadow-sm p-6 flex flex-col justify-between transition-all duration-300 hover:shadow-md"
    >
      {/* Abstract organic blob SVG (#f97316 at 20% opacity) */}
      <svg
        viewBox="0 0 240 240"
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 w-52 h-52 opacity-20 text-[#f97316]"
      >
        <path
          fill="currentColor"
          d="M52.8,-66.5C68.2,-54.9,80.4,-38.8,84.4,-20.8C88.3,-2.8,84,17.2,73.7,33.7C63.4,50.3,47.2,63.3,28.8,71.2C10.4,79,-10.2,81.6,-29.2,75.8C-48.2,70,-65.6,55.8,-74.5,37.8C-83.4,19.8,-83.8,-2.1,-76.1,-20.6C-68.3,-39.1,-52.5,-54.3,-35.6,-65.5C-18.8,-76.7,-0.9,-84,16.1,-82.2C33.1,-80.3,37.4,-78.1,52.8,-66.5Z"
          transform="translate(120 120)"
        />
      </svg>

      <div className="relative z-10">
        <span className="text-xs font-bold text-[#f97316]">Custom Array Sweep</span>
        <h2 className="mt-1.5 text-lg font-extrabold text-[#1e293b] dark:text-slate-100 leading-snug">
          Benchmark Any Buffer Size on Ryzen
        </h2>
        <p className="mt-2 text-xs font-medium text-[#64748b] dark:text-slate-300 leading-relaxed">
          Enter float array length (4,096 to 524,288) to test L1d, L2, and L3 cache-tier SIMD scaling live.
        </p>
      </div>

      <div className="relative z-10 mt-5 flex flex-col gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[32768, 131072, 262144, 524288].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setSizeInput(String(preset));
                onLaunchBenchmark(preset, benchIters);
              }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-[10px] transition-all duration-200 cursor-pointer tabular-nums ${
                benchSize === preset
                  ? 'bg-[#f97316] text-white shadow-sm'
                  : 'bg-white/80 dark:bg-[#151B26] text-[#64748b] dark:text-slate-300 hover:text-[#1e293b]'
              }`}
            >
              {Math.round(preset / 1024)}K
            </button>
          ))}
        </div>

        {/* White input wrapper with embedded CTA button inside right-hand side */}
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#11161F] rounded-[12px] p-1.5 pl-3.5 flex items-center gap-2 shadow-sm border border-orange-100 dark:border-slate-700"
        >
          <input
            type="text"
            inputMode="numeric"
            value={sizeInput}
            onChange={(e) => setSizeInput(e.target.value)}
            aria-label="Float array size N"
            placeholder="e.g. 131072"
            className="w-full min-w-0 bg-transparent text-xs font-bold text-[#1e293b] dark:text-slate-100 placeholder:text-[#64748b] focus:outline-none tabular-nums"
          />
          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#f97316] hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-all duration-300 cursor-pointer"
          >
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Run Now</span>
          </button>
        </form>
      </div>
    </section>
  );
}

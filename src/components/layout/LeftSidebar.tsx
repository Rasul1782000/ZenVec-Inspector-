import {
  Activity,
  BookOpen,
  ChevronDown,
  Code2,
  Cpu,
  LayoutDashboard,
  Moon,
  Sun,
} from 'lucide-react';
import type { CompileConfig, HostInfo, WorkspaceTab } from '../../types/telemetry';

interface LeftSidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  host: HostInfo | null;
  config: CompileConfig;
  onChangeConfig: (next: CompileConfig) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'telemetry', label: 'Live Telemetry', icon: Activity },
  { id: 'code', label: 'Code & Assembly', icon: Code2 },
  { id: 'guide', label: 'Project Guide', icon: BookOpen },
];

export function LeftSidebar({
  activeTab,
  onSelectTab,
  host,
  config,
  onChangeConfig,
  isDark,
  onToggleTheme,
}: LeftSidebarProps) {
  const marchOptions = host?.supportedMarch ?? [
    { value: 'native', label: 'Zen 4 AVX-512 (-march=native)' },
    { value: 'x86-64-v4', label: 'AVX-512 (-march=x86-64-v4)' },
    { value: 'znver3', label: 'Zen 3 AVX2 (-march=znver3)' },
    { value: 'znver2', label: 'Zen 2 AVX2 (-march=znver2)' },
    { value: 'znver1', label: 'Zen 1 AVX2 (-march=znver1)' },
  ];

  const z = host?.zenSilicon;

  return (
    <aside
      aria-label="Primary workspace navigation"
      className="w-full lg:w-[256px] shrink-0 bg-white dark:bg-[#11161F] border-b lg:border-b-0 lg:border-r border-[#f3f4f6] dark:border-slate-800/80 flex flex-col justify-between p-5 gap-6"
    >
      <div className="flex flex-col gap-6">
        {/* Logo Section with Two Circular Glyphs */}
        <div className="flex items-center justify-between gap-3">
          <a
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('dashboard');
            }}
            className="flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d6efd] rounded-xl"
          >
            <div className="relative flex items-center" aria-hidden="true">
              <span className="w-7 h-7 rounded-full bg-[#0d6efd] inline-block" />
              <span className="w-7 h-7 rounded-full bg-[#f97316] -ml-3 opacity-90 inline-block ring-2 ring-white dark:ring-[#11161F]" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-[#1e293b] dark:text-slate-100 whitespace-nowrap">
              ZenVec
            </span>
          </a>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-9 h-9 rounded-[12px] border border-[#f3f4f6] dark:border-slate-800 bg-[#f8f9fc] dark:bg-[#18202C] text-[#64748b] dark:text-slate-300 hover:text-[#1e293b] dark:hover:text-white flex items-center justify-center transition-all duration-300 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* Organization / Architecture Selector Button (Orange #fff7ed, 12px radius) */}
        <div className="relative">
          <label htmlFor="march-target-select" className="sr-only">
            AMD Zen Target Architecture
          </label>
          <div className="relative flex items-center bg-[#fff7ed] dark:bg-orange-500/10 rounded-[12px] border border-orange-100 dark:border-orange-500/20 transition-all duration-300 hover:shadow-sm">
            <Cpu className="w-4 h-4 text-[#f97316] ml-3 shrink-0 pointer-events-none" aria-hidden="true" />
            <select
              id="march-target-select"
              value={config.march}
              onChange={(e) => onChangeConfig({ ...config, march: e.target.value })}
              className="w-full appearance-none bg-transparent pl-2.5 pr-8 py-2.5 text-xs font-bold text-[#1e293b] dark:text-orange-100 focus:outline-none cursor-pointer truncate"
            >
              {marchOptions.map((m) => (
                <option key={m.value} value={m.value} className="text-slate-900 bg-white">
                  {m.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#f97316] absolute right-2.5 pointer-events-none"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Vertical Navigation Links */}
        <nav className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible" aria-label="Dashboard sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex items-center gap-3 p-3 rounded-[12px] text-sm font-semibold transition-all duration-300 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-blue-50/80 dark:bg-[#0d6efd]/15 text-[#0d6efd]'
                    : 'text-[#64748b] dark:text-slate-400 hover:bg-[#f8f9fc] dark:hover:bg-slate-800/60 hover:text-[#1e293b] dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="hidden lg:block absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-full bg-[#0d6efd]"
                  />
                )}
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Promo / Silicon Module Card */}
      <div className="hidden lg:block relative mt-auto pt-4">
        <div className="relative rounded-[24px] bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/30 p-5 pt-7 border border-blue-100/70 dark:border-blue-900/40">
          <div
            aria-hidden="true"
            className="w-10 h-10 rounded-full bg-[#0d6efd] text-white shadow-lg shadow-[#0d6efd]/25 flex items-center justify-center absolute -top-4 left-5"
          >
            <Cpu className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-[#1e293b] dark:text-slate-100">
            {z ? `${z.zen_generation} Silicon` : 'AMD Zen Modules'}
          </h3>
          <p className="mt-1 text-xs font-medium text-[#64748b] dark:text-slate-400 leading-relaxed">
            {z
              ? `${z.l1d_kb}KB L1d · ${z.l2_kb}KB L2 · ${(z.l3_kb / 1024).toFixed(0)}MB L3 via CPUID + RDTSCP`
              : 'Live CPUID, PMU & C++20 SIMD auto-vectorization'}
          </p>
          <button
            type="button"
            onClick={() => onSelectTab('code')}
            className="mt-3.5 w-full py-2 px-3 rounded-[12px] bg-[#0d6efd] hover:bg-blue-600 text-white text-xs font-bold shadow-lg shadow-[#0d6efd]/20 transition-all duration-300 cursor-pointer"
          >
            Inspect C++ &amp; ASM
          </button>
        </div>
      </div>
    </aside>
  );
}

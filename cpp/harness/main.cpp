#include "harness.hpp"
#include "../kernels/kernels.hpp"
#include "../amd_zen/zen_cpuid.hpp"
#include "../amd_zen/zen_pmu.hpp"
#include "../amd_zen/zen_vector_dispatch.hpp"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <sys/resource.h>

namespace {

double percentile(std::vector<double> vals, double p) {
  if (vals.empty()) return 0.0;
  std::sort(vals.begin(), vals.end());
  double idx = p * static_cast<double>(vals.size() - 1);
  std::size_t lo = static_cast<std::size_t>(std::floor(idx));
  std::size_t hi = static_cast<std::size_t>(std::ceil(idx));
  double frac = idx - static_cast<double>(lo);
  return vals[lo] * (1.0 - frac) + vals[hi] * frac;
}

template <typename Fn>
zenvec::BenchStats measure_kernel(
    const char* variant_name,
    Fn&& fn,
    std::size_t flops_per_iter,
    std::size_t bytes_per_iter,
    int warmup,
    int iters,
    bool stream) {
  for (int w = 0; w < warmup; ++w) {
    fn();
  }

  zenvec::BenchStats stats;
  stats.sample_ns.reserve(static_cast<std::size_t>(iters));
  std::vector<double> cycle_samples;
  cycle_samples.reserve(static_cast<std::size_t>(iters));

  zenvec::amd_zen::ZenPmuGroup perf;
  perf.init();
  stats.pmu_hardware_active = perf.active;

  struct rusage ru_start{}, ru_end{};
  getrusage(RUSAGE_SELF, &ru_start);

  perf.start();
  for (int it = 0; it < iters; ++it) {
    auto t0 = std::chrono::steady_clock::now();
    uint64_t c0 = zenvec::amd_zen::zen_rdtscp_begin();
    fn();
    uint64_t c1 = zenvec::amd_zen::zen_rdtscp_end();
    auto t1 = std::chrono::steady_clock::now();

    double ns = static_cast<double>(
        std::chrono::duration_cast<std::chrono::nanoseconds>(t1 - t0).count());
    if (ns < 1.0) ns = 1.0;
    double cyc = static_cast<double>(c1 - c0);
    stats.sample_ns.push_back(ns);
    cycle_samples.push_back(cyc);

    if (stream && (it % std::max(1, iters / 40) == 0 || it == iters - 1)) {
      double inst_gflops = static_cast<double>(flops_per_iter) / ns;
      double inst_gbps = static_cast<double>(bytes_per_iter) / ns;
      std::printf(
          "{\"event\":\"sample\",\"variant\":\"%s\",\"iter\":%d,\"total_iters\":%d,"
          "\"ns\":%.2f,\"cycles\":%.0f,\"gflops\":%.3f,\"gb_per_sec\":%.3f}\n",
          variant_name, it + 1, iters, ns, cyc, inst_gflops, inst_gbps);
      std::fflush(stdout);
    }
  }
  perf.stop(stats.hw_cycles, stats.hw_instructions, stats.hw_cache_misses, stats.hw_branch_misses);
  getrusage(RUSAGE_SELF, &ru_end);

  stats.median_ns = percentile(stats.sample_ns, 0.50);
  stats.min_ns = percentile(stats.sample_ns, 0.0);
  stats.p95_ns = percentile(stats.sample_ns, 0.95);
  stats.median_cycles = percentile(cycle_samples, 0.50);
  stats.gflops = static_cast<double>(flops_per_iter) / stats.median_ns;
  stats.gb_per_sec = static_cast<double>(bytes_per_iter) / stats.median_ns;
  return stats;
}

void print_summary(const char* variant, const zenvec::BenchStats& s) {
  std::printf(
      "{\"event\":\"summary\",\"variant\":\"%s\",\"median_ns\":%.2f,\"min_ns\":%.2f,"
      "\"p95_ns\":%.2f,\"median_cycles\":%.0f,\"gflops\":%.4f,\"gb_per_sec\":%.4f,"
      "\"max_abs_error\":%.8g,\"pmu_hardware_active\":%s,"
      "\"hw_cycles\":%lld,\"hw_instructions\":%lld,\"hw_cache_misses\":%lld,\"hw_branch_misses\":%lld}\n",
      variant, s.median_ns, s.min_ns, s.p95_ns, s.median_cycles, s.gflops, s.gb_per_sec,
      s.max_abs_error, s.pmu_hardware_active ? "true" : "false",
      s.hw_cycles, s.hw_instructions, s.hw_cache_misses, s.hw_branch_misses);
  std::fflush(stdout);
}

}  // namespace

int main(int argc, char** argv) {
  const auto zen = zenvec::amd_zen::probe_zen_cpuid();
  if (!zen.is_amd_zen) {
    std::fprintf(
        stderr,
        "Hardware lock: ZenVec Inspector requires an AuthenticAMD Ryzen/Zen processor "
        "(detected vendor='%s', family=0x%X).\n",
        zen.vendor.c_str(), zen.family);
    return 1;
  }

  std::string kernel = "pointer_aliasing";
  std::string mode = "both";
  int warmup = 30;
  int iters = 160;
  std::size_t n = 131072;
  bool stream = false;

  for (int i = 1; i < argc; ++i) {
    std::string arg = argv[i];
    if (arg == "--kernel" && i + 1 < argc) kernel = argv[++i];
    else if (arg == "--mode" && i + 1 < argc) mode = argv[++i];
    else if (arg == "--warmup" && i + 1 < argc) warmup = std::atoi(argv[++i]);
    else if (arg == "--iters" && i + 1 < argc) iters = std::atoi(argv[++i]);
    else if (arg == "--size" && i + 1 < argc) n = static_cast<std::size_t>(std::atoll(argv[++i]));
    else if (arg == "--stream") stream = true;
  }

  volatile float sink = 0.0f;

  if (kernel == "pointer_aliasing") {
    zenvec::AlignedBuffer<float> x(n, 1.25f);
    zenvec::AlignedBuffer<float> y(n, 0.75f);
    zenvec::AlignedBuffer<float> b0(n, 0.5f), b1(n, 0.5f), b2(n, 0.5f), b3(n, 0.5f);
    zenvec::AlignedBuffer<float> t0(n, 0.5f), t1(n, 0.5f), t2(n, 0.5f), t3(n, 0.5f);
    for (std::size_t i = 0; i < n; ++i) {
      x.ptr[i] = 0.5f + static_cast<float>(i % 97) * 0.01f;
      y.ptr[i] = 0.25f + static_cast<float>(i % 53) * 0.02f;
    }
    const float a = 2.5f;
    const std::size_t flops = 12 * n;
    const std::size_t bytes = 10 * n * sizeof(float);

    zenvec::BenchStats base_stats, tuned_stats;
    if (mode == "baseline" || mode == "both") {
      base_stats = measure_kernel("baseline", [&]() {
        zenvec::kernels::saxpy_baseline(b0.ptr, b1.ptr, b2.ptr, b3.ptr, x.ptr, y.ptr, a, n);
        sink = b0.ptr[n / 2];
      }, flops, bytes, warmup, iters, stream);
    }
    if (mode == "tuned" || mode == "both") {
      tuned_stats = measure_kernel("tuned", [&]() {
        zenvec::kernels::saxpy_tuned(t0.ptr, t1.ptr, t2.ptr, t3.ptr, x.ptr, y.ptr, a, n);
        sink = t0.ptr[n / 2];
      }, flops, bytes, warmup, iters, stream);
    }
    if (mode == "both") {
      double max_err = 0.0;
      for (std::size_t i = 0; i < n; ++i) {
        max_err = std::max(max_err, static_cast<double>(std::fabs(b0.ptr[i] - t0.ptr[i])));
        max_err = std::max(max_err, static_cast<double>(std::fabs(b1.ptr[i] - t1.ptr[i])));
        max_err = std::max(max_err, static_cast<double>(std::fabs(b2.ptr[i] - t2.ptr[i])));
        max_err = std::max(max_err, static_cast<double>(std::fabs(b3.ptr[i] - t3.ptr[i])));
      }
      base_stats.max_abs_error = 0.0;
      tuned_stats.max_abs_error = max_err;
    }
    if (mode == "baseline" || mode == "both") print_summary("baseline", base_stats);
    if (mode == "tuned" || mode == "both") print_summary("tuned", tuned_stats);
  } else if (kernel == "non_unit_stride") {
    zenvec::AlignedBuffer<ParticleAoS> aos(n);
    zenvec::AlignedBuffer<float> x_soa(n);
    zenvec::AlignedBuffer<float> vx_soa(n);
    for (std::size_t i = 0; i < n; ++i) {
      float xi = static_cast<float>(i % 251) * 0.1f;
      float vxi = 1.5f + static_cast<float>(i % 13) * 0.05f;
      aos.ptr[i] = ParticleAoS{xi, 0.0f, 0.0f, 1.0f, vxi, 0.0f, 0.0f, 1.0f};
      x_soa.ptr[i] = xi;
      vx_soa.ptr[i] = vxi;
    }
    const float dt = 0.016f;
    const std::size_t flops = 2 * n;
    const std::size_t bytes = 3 * n * sizeof(float);

    zenvec::BenchStats base_stats, tuned_stats;
    if (mode == "baseline" || mode == "both") {
      base_stats = measure_kernel("baseline", [&]() {
        zenvec::kernels::stride_aos_baseline(aos.ptr, dt, n);
        sink = aos.ptr[n / 2].x;
      }, flops, bytes, warmup, iters, stream);
    }
    if (mode == "tuned" || mode == "both") {
      tuned_stats = measure_kernel("tuned", [&]() {
        zenvec::kernels::stride_soa_tuned(x_soa.ptr, vx_soa.ptr, dt, n);
        sink = x_soa.ptr[n / 2];
      }, flops, bytes, warmup, iters, stream);
    }
    if (mode == "both") {
      double max_err = 0.0;
      for (std::size_t i = 0; i < n; ++i) {
        max_err = std::max(max_err, static_cast<double>(std::fabs(aos.ptr[i].x - x_soa.ptr[i])));
      }
      tuned_stats.max_abs_error = max_err;
    }
    if (mode == "baseline" || mode == "both") print_summary("baseline", base_stats);
    if (mode == "tuned" || mode == "both") print_summary("tuned", tuned_stats);
  } else if (kernel == "loop_dependency") {
    const std::size_t channels = 64;
    const std::size_t steps = std::max<std::size_t>(64, n / channels);
    const std::size_t total = channels * steps;
    zenvec::AlignedBuffer<float> in_ct(total);
    zenvec::AlignedBuffer<float> out_ct(total);
    zenvec::AlignedBuffer<float> in_tc(total);
    zenvec::AlignedBuffer<float> out_tc(total);

    for (std::size_t c = 0; c < channels; ++c) {
      for (std::size_t t = 0; t < steps; ++t) {
        float val = 0.01f * static_cast<float>((c + t) % 31);
        in_ct.ptr[c * steps + t] = val;
        in_tc.ptr[t * channels + c] = val;
      }
    }
    const float coeff = 0.92f;
    const std::size_t flops = 2 * channels * (steps - 1);
    const std::size_t bytes = 3 * total * sizeof(float);

    zenvec::BenchStats base_stats, tuned_stats;
    if (mode == "baseline" || mode == "both") {
      base_stats = measure_kernel("baseline", [&]() {
        zenvec::kernels::recurrence_baseline(out_ct.ptr, in_ct.ptr, coeff, channels, steps);
        sink = out_ct.ptr[total - 1];
      }, flops, bytes, warmup, iters, stream);
    }
    if (mode == "tuned" || mode == "both") {
      tuned_stats = measure_kernel("tuned", [&]() {
        zenvec::kernels::recurrence_tuned(out_tc.ptr, in_tc.ptr, coeff, channels, steps);
        sink = out_tc.ptr[total - 1];
      }, flops, bytes, warmup, iters, stream);
    }
    if (mode == "both") {
      double max_err = 0.0;
      for (std::size_t c = 0; c < channels; ++c) {
        for (std::size_t t = 0; t < steps; ++t) {
          float b = out_ct.ptr[c * steps + t];
          float u = out_tc.ptr[t * channels + c];
          max_err = std::max(max_err, static_cast<double>(std::fabs(b - u)));
        }
      }
      tuned_stats.max_abs_error = max_err;
    }
    if (mode == "baseline" || mode == "both") print_summary("baseline", base_stats);
    if (mode == "tuned" || mode == "both") print_summary("tuned", tuned_stats);
  } else if (kernel == "fp_reduction") {
    zenvec::AlignedBuffer<float> a(n);
    zenvec::AlignedBuffer<float> b(n);
    for (std::size_t i = 0; i < n; ++i) {
      a.ptr[i] = 0.001f * static_cast<float>((i % 53) + 1);
      b.ptr[i] = 0.002f * static_cast<float>((i % 29) + 1);
    }
    const std::size_t flops = 2 * n;
    const std::size_t bytes = 2 * n * sizeof(float);

    float res_base = 0.0f;
    float res_tuned = 0.0f;
    zenvec::BenchStats base_stats, tuned_stats;
    if (mode == "baseline" || mode == "both") {
      base_stats = measure_kernel("baseline", [&]() {
        res_base = zenvec::kernels::fp_reduction_baseline(a.ptr, b.ptr, n);
        sink = res_base;
      }, flops, bytes, warmup, iters, stream);
    }
    if (mode == "tuned" || mode == "both") {
      tuned_stats = measure_kernel("tuned", [&]() {
        res_tuned = zenvec::kernels::fp_reduction_tuned(a.ptr, b.ptr, n);
        sink = res_tuned;
      }, flops, bytes, warmup, iters, stream);
    }
    if (mode == "both") {
      double rel_or_abs = std::fabs(static_cast<double>(res_base - res_tuned)) /
                          std::max(1.0, std::fabs(static_cast<double>(res_base)));
      tuned_stats.max_abs_error = rel_or_abs;
    }
    if (mode == "baseline" || mode == "both") print_summary("baseline", base_stats);
    if (mode == "tuned" || mode == "both") print_summary("tuned", tuned_stats);
  }

  (void)sink;
  return 0;
}

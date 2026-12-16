#pragma once

#include <chrono>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <string>
#include <vector>
#include <x86intrin.h>

namespace zenvec {

inline uint64_t rdtscp_begin() {
  unsigned int aux = 0;
  _mm_lfence();
  uint64_t tsc = __rdtscp(&aux);
  _mm_lfence();
  return tsc;
}

inline uint64_t rdtscp_end() {
  unsigned int aux = 0;
  uint64_t tsc = __rdtscp(&aux);
  _mm_lfence();
  return tsc;
}

template <typename T>
struct AlignedBuffer {
  T* ptr = nullptr;
  std::size_t count = 0;

  explicit AlignedBuffer(std::size_t n, T init_val = T{}) : count(n) {
    std::size_t bytes = ((n * sizeof(T) + 63) / 64) * 64;
    if (bytes == 0) bytes = 64;
    ptr = static_cast<T*>(std::aligned_alloc(64, bytes));
    for (std::size_t i = 0; i < n; ++i) {
      ptr[i] = init_val;
    }
  }

  ~AlignedBuffer() {
    std::free(ptr);
  }

  AlignedBuffer(const AlignedBuffer&) = delete;
  AlignedBuffer& operator=(const AlignedBuffer&) = delete;
};

struct BenchStats {
  double median_ns = 0.0;
  double min_ns = 0.0;
  double p95_ns = 0.0;
  double median_cycles = 0.0;
  double gflops = 0.0;
  double gb_per_sec = 0.0;
  double max_abs_error = 0.0;
  long long hw_cycles = -1;
  long long hw_instructions = -1;
  long long hw_cache_misses = -1;
  long long hw_branch_misses = -1;
  bool pmu_hardware_active = false;
  std::vector<double> sample_ns;
};

}  // namespace zenvec

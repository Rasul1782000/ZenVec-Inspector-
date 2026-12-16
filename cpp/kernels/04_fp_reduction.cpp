#include "kernels.hpp"

namespace zenvec::kernels {

__attribute__((noinline))
float fp_reduction_baseline(const float* a, const float* b, std::size_t n) {
  // Strict IEEE-754 floating-point associativity prevents reordering additions.
  // Without -ffast-math or OpenMP SIMD reduction, this stays scalar on xmm registers.
  float sum = 0.0f;
  for (std::size_t i = 0; i < n; ++i) {
    sum += a[i] * b[i];
  }
  return sum;
}

__attribute__((noinline))
float fp_reduction_tuned(const float* __restrict__ a, const float* __restrict__ b, std::size_t n) {
  // #pragma omp simd reduction(+:sum) authorizes parallel vector accumulators
  // in ymm/zmm registers with a horizontal reduction at loop exit.
  float sum = 0.0f;
#pragma omp simd reduction(+ : sum)
  for (std::size_t i = 0; i < n; ++i) {
    sum += a[i] * b[i];
  }
  return sum;
}

}  // namespace zenvec::kernels

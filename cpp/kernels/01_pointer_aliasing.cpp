#include "kernels.hpp"

namespace zenvec::kernels {

__attribute__((noinline))
void saxpy_baseline(float* o0, float* o1, float* o2, float* o3, const float* x, const float* y, float a, std::size_t n) {
  // Without __restrict__, 4 output pointers + 2 input pointers exceed the compiler's
  // runtime alias-check threshold, forcing a scalar xmm fallback across all iterations.
  for (std::size_t i = 0; i < n; ++i) {
    o0[i] += a * x[i] + y[i];
    o1[i] += a * x[i] - y[i];
    o2[i] += a * y[i] + x[i];
    o3[i] += a * y[i] - x[i];
  }
}

__attribute__((noinline))
void saxpy_tuned(float* __restrict__ o0, float* __restrict__ o1, float* __restrict__ o2, float* __restrict__ o3, const float* __restrict__ x, const float* __restrict__ y, float a, std::size_t n) {
  // __restrict__ proves disjoint buffers, eliminating alias checks and unlocking
  // full 512-bit AVX-512 (zmm) / 256-bit AVX2 (ymm) packed FMA vectorization.
  for (std::size_t i = 0; i < n; ++i) {
    o0[i] += a * x[i] + y[i];
    o1[i] += a * x[i] - y[i];
    o2[i] += a * y[i] + x[i];
    o3[i] += a * y[i] - x[i];
  }
}

}  // namespace zenvec::kernels

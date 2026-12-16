#include "kernels.hpp"

namespace zenvec::kernels {

__attribute__((noinline))
void recurrence_baseline(float* out, const float* in, float coeff, std::size_t channels, std::size_t steps) {
  // Inner loop runs along time (t): strict loop-carried RAW dependency y[t] <- y[t-1].
  // Compiler cannot vectorize across time steps and falls back to scalar xmm instructions.
  for (std::size_t c = 0; c < channels; ++c) {
    float* row_out = out + c * steps;
    const float* row_in = in + c * steps;
    row_out[0] = row_in[0];
    for (std::size_t t = 1; t < steps; ++t) {
      row_out[t] = row_out[t - 1] * coeff + row_in[t];
    }
  }
}

__attribute__((noinline))
void recurrence_tuned(float* __restrict__ out, const float* __restrict__ in, float coeff, std::size_t channels, std::size_t steps) {
  // Loop interchange with [t][c] SoA layout: inner loop runs across independent channels.
  // Compiler vectorizes across 16 channels per cycle using AVX-512 zmm / AVX2 ymm FMA.
  for (std::size_t c = 0; c < channels; ++c) {
    out[c] = in[c];
  }
  for (std::size_t t = 1; t < steps; ++t) {
    float* __restrict__ curr = out + t * channels;
    const float* __restrict__ prev = out + (t - 1) * channels;
    const float* __restrict__ x_t = in + t * channels;
#pragma omp simd
    for (std::size_t c = 0; c < channels; ++c) {
      curr[c] = prev[c] * coeff + x_t[c];
    }
  }
}

}  // namespace zenvec::kernels

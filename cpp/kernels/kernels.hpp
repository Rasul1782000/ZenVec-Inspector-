#pragma once

#include <cstddef>

struct ParticleAoS {
  float x;
  float y;
  float z;
  float w;
  float vx;
  float vy;
  float vz;
  float mass;
};

namespace zenvec::kernels {

// 1. Pointer Aliasing (Multi-Output SAXPY)
void saxpy_baseline(float* o0, float* o1, float* o2, float* o3, const float* x, const float* y, float a, std::size_t n);
void saxpy_tuned(float* __restrict__ o0, float* __restrict__ o1, float* __restrict__ o2, float* __restrict__ o3, const float* __restrict__ x, const float* __restrict__ y, float a, std::size_t n);

// 2. Non-Unit Stride (AoS vs SoA)
void stride_aos_baseline(ParticleAoS* p, float dt, std::size_t n);
void stride_soa_tuned(float* __restrict__ x, const float* __restrict__ vx, float dt, std::size_t n);

// 3. Loop-Carried RAW Dependency (Serial time-inner recurrence vs SIMD channel-inner recurrence)
void recurrence_baseline(float* out, const float* in, float coeff, std::size_t channels, std::size_t steps);
void recurrence_tuned(float* __restrict__ out, const float* __restrict__ in, float coeff, std::size_t channels, std::size_t steps);

// 4. IEEE-754 FP Reduction (Sequential sum vs OpenMP SIMD reduction)
float fp_reduction_baseline(const float* a, const float* b, std::size_t n);
float fp_reduction_tuned(const float* __restrict__ a, const float* __restrict__ b, std::size_t n);

}  // namespace zenvec::kernels

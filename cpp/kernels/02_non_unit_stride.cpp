#include "kernels.hpp"

namespace zenvec::kernels {

__attribute__((noinline))
void stride_aos_baseline(ParticleAoS* p, float dt, std::size_t n) {
  // Array-of-Structs layout causes a 32-byte stride between p[i].x and p[i+1].x,
  // blocking contiguous unit-stride vector loads and forcing gather/scalar ops.
  for (std::size_t i = 0; i < n; ++i) {
    p[i].x = p[i].x + p[i].vx * dt;
  }
}

__attribute__((noinline))
void stride_soa_tuned(float* __restrict__ x, const float* __restrict__ vx, float dt, std::size_t n) {
  // Structure-of-Arrays guarantees contiguous 4-byte unit-stride access for 256/512-bit loads.
  for (std::size_t i = 0; i < n; ++i) {
    x[i] = x[i] + vx[i] * dt;
  }
}

}  // namespace zenvec::kernels

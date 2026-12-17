#pragma once

#include "zen_cpuid.hpp"
#include <cstddef>

namespace zenvec::amd_zen {

enum class ZenSimdMode {
  Scalar32,
  Avx2_256,
  Avx512_512,
};

inline ZenSimdMode select_zen_simd_mode() {
  const auto info = probe_zen_cpuid();
  if (!info.is_amd_zen) {
    return ZenSimdMode::Scalar32;
  }
  if (info.avx512f && info.avx512vl) {
    return ZenSimdMode::Avx512_512;
  }
  if (info.avx2 && info.fma) {
    return ZenSimdMode::Avx2_256;
  }
  return ZenSimdMode::Scalar32;
}

inline std::size_t recommended_vector_lanes_f32() {
  switch (select_zen_simd_mode()) {
    case ZenSimdMode::Avx512_512:
      return 16;
    case ZenSimdMode::Avx2_256:
      return 8;
    case ZenSimdMode::Scalar32:
      return 1;
  }
  return 1;
}

}  // namespace zenvec::amd_zen

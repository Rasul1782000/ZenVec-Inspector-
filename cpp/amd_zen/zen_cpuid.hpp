#pragma once

#include <cpuid.h>
#include <cstdint>
#include <cstring>
#include <string>

namespace zenvec::amd_zen {

struct ZenSiliconInfo {
  std::string vendor;
  uint32_t family = 0;
  uint32_t model = 0;
  uint32_t stepping = 0;
  bool is_amd_zen = false;
  std::string zen_generation;

  // AMD Leaf 0x80000005 / 0x80000006 Cache Topology
  uint32_t l1d_kb = 0;
  uint32_t l1i_kb = 0;
  uint32_t l1_line_bytes = 64;
  uint32_t l1d_ways = 0;
  uint32_t l2_kb = 0;
  uint32_t l2_line_bytes = 64;
  uint32_t l3_kb = 0;

  // AMD Leaf 0x80000008 Address Sizes
  uint32_t phys_addr_bits = 48;
  uint32_t virt_addr_bits = 48;

  // SIMD & AMD Extended ISA Flags
  bool sse4a = false;
  bool avx2 = false;
  bool fma = false;
  bool avx512f = false;
  bool avx512vl = false;
  bool avx512_bf16 = false;
  bool avx512_vnni = false;
  bool rdtscp = false;
};

inline ZenSiliconInfo probe_zen_cpuid() {
  ZenSiliconInfo info;
  unsigned int eax = 0, ebx = 0, ecx = 0, edx = 0;

  // Leaf 0x00000000: Vendor String ("AuthenticAMD")
  __cpuid(0x00000000, eax, ebx, ecx, edx);
  char vendor_buf[13];
  std::memcpy(vendor_buf, &ebx, 4);
  std::memcpy(vendor_buf + 4, &edx, 4);
  std::memcpy(vendor_buf + 8, &ecx, 4);
  vendor_buf[12] = '\0';
  info.vendor = vendor_buf;

  // Leaf 0x00000001: Family / Model / Stepping & FMA
  __cpuid(0x00000001, eax, ebx, ecx, edx);
  uint32_t base_family = (eax >> 8) & 0xF;
  uint32_t ext_family = (eax >> 20) & 0xFF;
  uint32_t base_model = (eax >> 4) & 0xF;
  uint32_t ext_model = (eax >> 16) & 0xF;
  info.family = (base_family == 0xF) ? (base_family + ext_family) : base_family;
  info.model = (base_family == 0x6 || base_family == 0xF) ? ((ext_model << 4) | base_model) : base_model;
  info.stepping = eax & 0xF;
  info.fma = ((ecx >> 12) & 1U) != 0;

  // Leaf 0x00000007 subleaf 0 & 1: AVX2, AVX-512F, AVX-512VL, VNNI, BF16
  __cpuid_count(0x00000007, 0, eax, ebx, ecx, edx);
  info.avx2 = ((ebx >> 5) & 1U) != 0;
  info.avx512f = ((ebx >> 16) & 1U) != 0;
  info.avx512vl = ((ebx >> 31) & 1U) != 0;
  info.avx512_vnni = ((ecx >> 11) & 1U) != 0;

  __cpuid_count(0x00000007, 1, eax, ebx, ecx, edx);
  info.avx512_bf16 = ((eax >> 5) & 1U) != 0;

  // Leaf 0x80000001: AMD Extended Features (SSE4a, RDTSCP)
  __cpuid(0x80000001, eax, ebx, ecx, edx);
  info.sse4a = ((ecx >> 6) & 1U) != 0;
  info.rdtscp = ((edx >> 27) & 1U) != 0;

  // Leaf 0x80000005: AMD L1 Cache & TLB Identifiers
  __cpuid(0x80000005, eax, ebx, ecx, edx);
  info.l1d_kb = (ecx >> 24) & 0xFFU;
  info.l1d_ways = (ecx >> 16) & 0xFFU;
  info.l1_line_bytes = ecx & 0xFFU;
  info.l1i_kb = (edx >> 24) & 0xFFU;

  // Leaf 0x80000006: AMD L2 & L3 Cache Identifiers
  __cpuid(0x80000006, eax, ebx, ecx, edx);
  info.l2_kb = (ecx >> 16) & 0xFFFFU;
  info.l2_line_bytes = ecx & 0xFFU;
  info.l3_kb = ((edx >> 18) & 0x3FFFU) * 512U;

  // Leaf 0x80000008: Physical & Virtual Address Size
  __cpuid(0x80000008, eax, ebx, ecx, edx);
  info.phys_addr_bits = eax & 0xFFU;
  info.virt_addr_bits = (eax >> 8) & 0xFFU;

  if (info.vendor == "AuthenticAMD") {
    if (info.family == 0x1A) {
      info.zen_generation = "Zen 5";
      info.is_amd_zen = true;
    } else if (info.family == 0x19 && info.avx512f) {
      info.zen_generation = "Zen 4";
      info.is_amd_zen = true;
    } else if (info.family == 0x19) {
      info.zen_generation = "Zen 3";
      info.is_amd_zen = true;
    } else if (info.family == 0x17 && info.model >= 0x30) {
      info.zen_generation = "Zen 2";
      info.is_amd_zen = true;
    } else if (info.family == 0x17) {
      info.zen_generation = "Zen 1";
      info.is_amd_zen = true;
    } else {
      info.zen_generation = "Unsupported AMD Family";
      info.is_amd_zen = false;
    }
  } else {
    info.zen_generation = "Unsupported Non-AMD CPU";
    info.is_amd_zen = false;
  }

  return info;
}

}  // namespace zenvec::amd_zen

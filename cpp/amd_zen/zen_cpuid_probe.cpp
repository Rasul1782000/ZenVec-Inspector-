#include "zen_cpuid.hpp"
#include <cstdio>

int main() {
  const auto z = zenvec::amd_zen::probe_zen_cpuid();
  std::printf(
      "{\"vendor\":\"%s\",\"family\":%u,\"model\":%u,\"stepping\":%u,"
      "\"is_amd_zen\":%s,\"zen_generation\":\"%s\","
      "\"l1d_kb\":%u,\"l1i_kb\":%u,\"l1_line_bytes\":%u,\"l1d_ways\":%u,"
      "\"l2_kb\":%u,\"l2_line_bytes\":%u,\"l3_kb\":%u,"
      "\"phys_addr_bits\":%u,\"virt_addr_bits\":%u,"
      "\"sse4a\":%s,\"avx2\":%s,\"fma\":%s,\"avx512f\":%s,"
      "\"avx512vl\":%s,\"avx512_bf16\":%s,\"avx512_vnni\":%s,\"rdtscp\":%s}\n",
      z.vendor.c_str(), z.family, z.model, z.stepping,
      z.is_amd_zen ? "true" : "false", z.zen_generation.c_str(),
      z.l1d_kb, z.l1i_kb, z.l1_line_bytes, z.l1d_ways,
      z.l2_kb, z.l2_line_bytes, z.l3_kb,
      z.phys_addr_bits, z.virt_addr_bits,
      z.sse4a ? "true" : "false",
      z.avx2 ? "true" : "false",
      z.fma ? "true" : "false",
      z.avx512f ? "true" : "false",
      z.avx512vl ? "true" : "false",
      z.avx512_bf16 ? "true" : "false",
      z.avx512_vnni ? "true" : "false",
      z.rdtscp ? "true" : "false");
  return 0;
}

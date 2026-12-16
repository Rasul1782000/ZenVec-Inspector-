#pragma once

#include <cstdint>
#include <cstring>
#include <linux/perf_event.h>
#include <sys/ioctl.h>
#include <sys/syscall.h>
#include <unistd.h>
#include <x86intrin.h>

namespace zenvec::amd_zen {

// AMD Family 17h/19h (Zen) Core PMU Event Selectors (PPR Reference)
constexpr uint64_t kZenEventCyclesNotHalted = 0x0076;
constexpr uint64_t kZenEventRetiredInstructions = 0x00C0;
constexpr uint64_t kZenEventRetiredSseAvxOps = 0x0003;  // ExRetSseAvxFlops (Zen 2/3/4)
constexpr uint64_t kZenEventL2CacheMiss = 0x0064;

inline uint64_t zen_rdtscp_begin() {
  unsigned int aux = 0;
  _mm_lfence();
  uint64_t tsc = __rdtscp(&aux);
  _mm_lfence();
  return tsc;
}

inline uint64_t zen_rdtscp_end() {
  unsigned int aux = 0;
  uint64_t tsc = __rdtscp(&aux);
  _mm_lfence();
  return tsc;
}

inline int open_perf_counter(uint32_t type, uint64_t config) {
  struct perf_event_attr pe;
  std::memset(&pe, 0, sizeof(pe));
  pe.type = type;
  pe.size = sizeof(pe);
  pe.config = config;
  pe.disabled = 1;
  pe.exclude_kernel = 1;
  pe.exclude_hv = 1;
  return static_cast<int>(syscall(__NR_perf_event_open, &pe, 0, -1, -1, 0));
}

struct ZenPmuGroup {
  int fd_cycles = -1;
  int fd_instructions = -1;
  int fd_cache_misses = -1;
  int fd_branch_misses = -1;
  bool active = false;

  void init() {
    fd_cycles = open_perf_counter(PERF_TYPE_HARDWARE, PERF_COUNT_HW_CPU_CYCLES);
    fd_instructions = open_perf_counter(PERF_TYPE_HARDWARE, PERF_COUNT_HW_INSTRUCTIONS);
    fd_cache_misses = open_perf_counter(PERF_TYPE_HARDWARE, PERF_COUNT_HW_CACHE_MISSES);
    fd_branch_misses = open_perf_counter(PERF_TYPE_HARDWARE, PERF_COUNT_HW_BRANCH_MISSES);
    active = (fd_cycles >= 0 && fd_instructions >= 0);
  }

  void start() {
    if (!active) return;
    if (fd_cycles >= 0) { ioctl(fd_cycles, PERF_EVENT_IOC_RESET, 0); ioctl(fd_cycles, PERF_EVENT_IOC_ENABLE, 0); }
    if (fd_instructions >= 0) { ioctl(fd_instructions, PERF_EVENT_IOC_RESET, 0); ioctl(fd_instructions, PERF_EVENT_IOC_ENABLE, 0); }
    if (fd_cache_misses >= 0) { ioctl(fd_cache_misses, PERF_EVENT_IOC_RESET, 0); ioctl(fd_cache_misses, PERF_EVENT_IOC_ENABLE, 0); }
    if (fd_branch_misses >= 0) { ioctl(fd_branch_misses, PERF_EVENT_IOC_RESET, 0); ioctl(fd_branch_misses, PERF_EVENT_IOC_ENABLE, 0); }
  }

  void stop(long long& cycles, long long& instructions, long long& cache_misses, long long& branch_misses) {
    if (!active) return;
    auto read_fd = [](int fd) -> long long {
      if (fd < 0) return -1;
      ioctl(fd, PERF_EVENT_IOC_DISABLE, 0);
      long long val = -1;
      if (read(fd, &val, sizeof(val)) != sizeof(val)) return -1;
      return val;
    };
    cycles = read_fd(fd_cycles);
    instructions = read_fd(fd_instructions);
    cache_misses = read_fd(fd_cache_misses);
    branch_misses = read_fd(fd_branch_misses);
  }

  ~ZenPmuGroup() {
    if (fd_cycles >= 0) close(fd_cycles);
    if (fd_instructions >= 0) close(fd_instructions);
    if (fd_cache_misses >= 0) close(fd_cache_misses);
    if (fd_branch_misses >= 0) close(fd_branch_misses);
  }
};

}  // namespace zenvec::amd_zen

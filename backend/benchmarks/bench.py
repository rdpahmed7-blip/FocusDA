import gc
import statistics
import time
import tracemalloc
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

SIZES = (1_000, 10_000, 50_000)
RUNS = 5


@dataclass(frozen=True)
class BenchResult:
    variant: str
    size: int
    median_ms: float
    peak_kb: float


def measure(fn: Callable[[Any], Any], payload: Any, runs: int = RUNS) -> tuple[float, float]:
    times_ms: list[float] = []
    peak_bytes = 0
    for _ in range(runs):
        gc.collect()
        tracemalloc.start()
        start = time.perf_counter()
        fn(payload)
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        _, current_peak = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        times_ms.append(elapsed_ms)
        peak_bytes = max(peak_bytes, current_peak)
    return statistics.median(times_ms), peak_bytes / 1024.0


def run_suite(
    name: str,
    variants: dict[str, Callable[[Any], Any]],
    payload_factory: Callable[[int], Any],
    assert_equal: Callable[[Any, Any], None],
    sizes: tuple[int, ...] = SIZES,
    runs: int = RUNS,
) -> list[BenchResult]:
    results: list[BenchResult] = []
    print(f"\n=== {name} ===")
    for size in sizes:
        payload = payload_factory(size)
        baseline_name = next(iter(variants))
        baseline_out = variants[baseline_name](payload)
        for v_name, fn in variants.items():
            if v_name != baseline_name:
                assert_equal(baseline_out, fn(payload))
            median_ms, peak_kb = measure(fn, payload, runs=runs)
            results.append(BenchResult(v_name, size, median_ms, peak_kb))
            print(f"  {size:>6} rows | {v_name:<22} | {median_ms:8.3f} ms | {peak_kb:9.1f} KiB")
    return results

# Benchmarks

All timings are the median of 5 runs measured with `time.perf_counter()`, and peak memory is measured with `tracemalloc` via `backend/benchmarks/bench.py` on Windows (Python 3.13.17, NumPy 2.2.5, pandas 2.2.3).

## Phase 4: Upload, Profiling, and Cleaning

### 1. Amount Parsing (`Rs. 12,000`, `PKR`, `(400)`, plain numbers)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_loop` | 11.098 | 43.5 |
| 1,000 | `v2_vectorized_str` | 27.492 | 169.6 |
| 1,000 | `v3_unique_map` | 2.264 | 57.7 |
| 1,000 | `v4_unique_translate` | 2.066 | 46.8 |
| 10,000 | `v1_loop` | 108.789 | 424.1 |
| 10,000 | `v2_vectorized_str` | 210.879 | 1,445.4 |
| 10,000 | `v3_unique_map` | 4.886 | 471.8 |
| 10,000 | `v4_unique_translate` | 2.689 | 415.9 |
| 50,000 | `v1_loop` | 613.392 | 2,128.4 |
| 50,000 | `v2_vectorized_str` | 1,162.932 | 7,132.2 |
| 50,000 | `v3_unique_map` | 11.144 | 2,079.0 |
| 50,000 | `v4_unique_translate` | **6.495** | **2,056.5** |

**Round 2** (improved >10% at 1k/10k, did not beat Round 1 at 50k)

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `r1_best_translate` | 1.935 | 47.5 |
| 1,000 | `r2_factorize_take` | 1.163 | 42.6 |
| 10,000 | `r1_best_translate` | 2.740 | 415.9 |
| 10,000 | `r2_factorize_take` | 1.733 | 338.7 |
| 50,000 | `r1_best_translate` | **7.415** | 2,056.5 |
| 50,000 | `r2_factorize_take` | 9.305 | 1,527.4 |

**Winner:** `v4_unique_translate` (fastest at 50,000 rows; 94x faster than Python loop and 179x faster than pandas `.str` regex chain).

### 2. Column Type Detection (`number`, `category`, `date`, `free_text`)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_full_parse` | 243.237 | 116.0 |
| 1,000 | `v2_unique_parse` | 79.886 | 90.4 |
| 1,000 | `v3_unique_vec_counts` | 56.428 | 44.9 |
| 10,000 | `v1_full_parse` | 86.256 | 986.4 |
| 10,000 | `v2_unique_parse` | 355.429 | 664.1 |
| 10,000 | `v3_unique_vec_counts` | 67.886 | 187.3 |
| 50,000 | `v1_full_parse` | 180.804 | 4,853.3 |
| 50,000 | `v2_unique_parse` | 1,257.754 | 3,242.3 |
| 50,000 | `v3_unique_vec_counts` | **92.172** | **925.2** |

**Round 2** (56% faster at 50,000 rows -> Round 3 triggered)

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `r1_best_vec_counts` | 70.261 | 45.0 |
| 1,000 | `r2_factorize_translate` | 66.527 | 67.4 |
| 1,000 | `r2_sample_then_fact` | 22.826 | 70.0 |
| 10,000 | `r1_best_vec_counts` | 75.417 | 187.2 |
| 10,000 | `r2_factorize_translate` | 67.951 | 512.9 |
| 10,000 | `r2_sample_then_fact` | 24.275 | 515.5 |
| 50,000 | `r1_best_vec_counts` | 88.054 | 925.1 |
| 50,000 | `r2_factorize_translate` | 75.762 | 2,263.4 |
| 50,000 | `r2_sample_then_fact` | **38.773** | 2,266.0 |

**Round 3** (did not beat Round 2 at 10k/50k -> stopped)

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `r2_sample_then_fact` | 24.346 | 70.5 |
| 1,000 | `r3_vc_fast_date` | 19.799 | 42.9 |
| 10,000 | `r2_sample_then_fact` | 24.268 | 515.4 |
| 10,000 | `r3_vc_fast_date` | 26.977 | 185.3 |
| 50,000 | `r2_sample_then_fact` | **41.907** | 2,266.0 |
| 50,000 | `r3_vc_fast_date` | 52.679 | 923.2 |

**Winner:** `r2_sample_then_fact` (`pd.factorize` + translate amount check + 20-value date probe before full date parse).

### 3. Deduplication

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_python_set` | 11.324 | 198.3 |
| 1,000 | `v2_drop_duplicates` | 2.753 | 76.4 |
| 1,000 | `v3_duplicated_mask` | 2.785 | 76.4 |
| 1,000 | `v4_hash_mask` | 3.908 | 68.1 |
| 10,000 | `v1_python_set` | 115.354 | 2,151.8 |
| 10,000 | `v2_drop_duplicates` | 4.248 | 596.3 |
| 10,000 | `v3_duplicated_mask` | 4.451 | 596.3 |
| 10,000 | `v4_hash_mask` | 5.022 | 575.0 |
| 50,000 | `v1_python_set` | 628.749 | 9,913.5 |
| 50,000 | `v2_drop_duplicates` | 18.120 | **2,647.0** |
| 50,000 | `v3_duplicated_mask` | 18.429 | 2,647.0 |
| 50,000 | `v4_hash_mask` | **15.389** | 2,776.5 |

**Round 2** (exact hash-collision verification check)

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `r1_best_hash_mask` | 5.235 | 68.1 |
| 1,000 | `r2_hash_exact` | 7.192 | 73.5 |
| 10,000 | `r1_best_hash_mask` | 7.323 | 575.0 |
| 10,000 | `r2_hash_exact` | 8.162 | 603.5 |
| 50,000 | `r1_best_hash_mask` | 17.348 | 2,776.3 |
| 50,000 | `r2_hash_exact` | 27.292 | 2,958.8 |

**Winner:** `v2_drop_duplicates` (`df.drop_duplicates(keep="first")`). Chosen over `v4_hash_mask` because `v4_hash_mask` cannot guarantee zero 64-bit hash collisions on arbitrary user text, and adding exact collision verification (`r2_hash_exact`) is slower than `drop_duplicates`.

### 4. Outlier Flags (1.5 × IQR, flag only)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_python_sort` | 15.619 | 42.1 |
| 1,000 | `v2_percentile` | 0.741 | 21.5 |
| 1,000 | `v3_nanquantile` | 0.723 | 21.9 |
| 1,000 | `v4_pandas_quantile` | 4.918 | 36.8 |
| 10,000 | `v1_python_sort` | 168.654 | 410.3 |
| 10,000 | `v2_percentile` | 0.922 | 170.4 |
| 10,000 | `v3_nanquantile` | 1.005 | 170.9 |
| 10,000 | `v4_pandas_quantile` | 6.401 | 256.1 |
| 50,000 | `v1_python_sort` | 817.634 | 2,085.6 |
| 50,000 | `v2_percentile` | 2.641 | 832.6 |
| 50,000 | `v3_nanquantile` | **2.015** | **833.0** |
| 50,000 | `v4_pandas_quantile` | 6.728 | 1,230.8 |

**Winner:** `v3_nanquantile` (`np.nanquantile` on finite values with vectorized bounds check; 405x faster than Python sort).

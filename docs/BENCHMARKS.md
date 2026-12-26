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

## Phase 5: Preprocessing, Split, and Metrics

### 1. Imputer (Numeric Median + Categorical Mode)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_python_loops` | 52.272 | 82.3 |
| 1,000 | `v2_nanmedian_unique` | 8.240 | 106.1 |
| 1,000 | `v3_factorize_bincount` | 4.166 | 98.1 |
| 1,000 | `v4_where_block` | 3.861 | 110.0 |
| 10,000 | `v1_python_loops` | 669.361 | 763.8 |
| 10,000 | `v2_nanmedian_unique` | 44.979 | 1,003.2 |
| 10,000 | `v3_factorize_bincount` | 7.475 | 852.3 |
| 10,000 | `v4_where_block` | 6.001 | 977.5 |
| 50,000 | `v1_python_loops` | 3,216.789 | 3,841.3 |
| 50,000 | `v2_nanmedian_unique` | 219.781 | 4,995.0 |
| 50,000 | `v3_factorize_bincount` | **17.452** | **3,977.3** |
| 50,000 | `v4_where_block` | 18.591 | 4,603.1 |

**Winner:** `v3_factorize_bincount` (`np.nanmedian` + `np.where(np.isnan(...))` scatter + `pd.factorize` / `np.bincount` mode; 184x faster than Python loops at 50,000 rows and lowest memory among vectorized variants).

### 2. Encoder (One-Hot with Boolean/Text Normalization)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_python_loop` | 15.307 | 88.0 |
| 1,000 | `v2_unique_map` | 5.080 | 152.7 |
| 1,000 | `v3_factorize_scatter` | 1.612 | 123.4 |
| 1,000 | `v4_factorize_eye` | 1.607 | 159.5 |
| 10,000 | `v1_python_loop` | 159.961 | 861.4 |
| 10,000 | `v2_unique_map` | 9.733 | 1,488.6 |
| 10,000 | `v3_factorize_scatter` | 4.320 | 1,178.1 |
| 10,000 | `v4_factorize_eye` | 5.156 | 1,565.7 |
| 50,000 | `v1_python_loop` | 823.664 | 4,298.9 |
| 50,000 | `v2_unique_map` | 30.794 | 7,426.1 |
| 50,000 | `v3_factorize_scatter` | 21.814 | **5,865.6** |
| 50,000 | `v4_factorize_eye` | **21.487** | 7,815.7 |

**Winner:** `v3_factorize_scatter` (`pd.factorize` + preallocated output with vectorized scatter; virtually identical speed to `v4_factorize_eye` at 50,000 rows while using 25% less peak memory).

### 3. Scaler (Mean/Std with Constant Column -> 0)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_python_loop` | 105.919 | 78.7 |
| 1,000 | `v2_numpy_two_pass` | 0.534 | 222.6 |
| 1,000 | `v3_numpy_inplace` | 0.393 | 222.1 |
| 1,000 | `v4_numpy_einsum` | 0.363 | 222.4 |
| 10,000 | `v1_python_loop` | 1,421.832 | 781.8 |
| 10,000 | `v2_numpy_two_pass` | 2.901 | 1,628.8 |
| 10,000 | `v3_numpy_inplace` | 2.964 | 1,628.3 |
| 10,000 | `v4_numpy_einsum` | 2.216 | 1,628.6 |
| 50,000 | `v1_python_loop` | 8,075.542 | 3,906.8 |
| 50,000 | `v2_numpy_two_pass` | 18.922 | 7,878.8 |
| 50,000 | `v3_numpy_inplace` | **10.404** | **7,878.3** |
| 50,000 | `v4_numpy_einsum` | 11.076 | 7,878.6 |

**Winner:** `v3_numpy_inplace` (centered in-place division; 776x faster than Python loops at 50,000 rows).

### 4. Stratified Train/Test Split (80/20)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_python_group` | 4.419 | 55.9 |
| 1,000 | `v2_argsort_split` | 1.011 | 43.5 |
| 1,000 | `v3_lexsort` | 0.969 | 35.8 |
| 1,000 | `v4_mask_loop` | 1.168 | 35.3 |
| 10,000 | `v1_python_group` | 46.285 | 558.1 |
| 10,000 | `v2_argsort_split` | 3.047 | 366.9 |
| 10,000 | `v3_lexsort` | 2.995 | 325.8 |
| 10,000 | `v4_mask_loop` | 2.174 | 325.3 |
| 50,000 | `v1_python_group` | 227.517 | 2,793.9 |
| 50,000 | `v2_argsort_split` | 12.171 | 1,804.4 |
| 50,000 | `v3_lexsort` | 11.606 | 1,614.9 |
| 50,000 | `v4_mask_loop` | **7.926** | **1,614.4** |

**Winner:** `v4_mask_loop` (`np.unique(..., return_inverse=True)` + per-class `np.flatnonzero` shuffle; 28.7x faster than Python grouping at 50,000 rows).

### 5. Classification Metrics (Confusion Matrix, Accuracy, Macro Precision/Recall)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_python_loop` | 4.228 | 16.8 |
| 1,000 | `v2_bincount` | 1.277 | 97.8 |
| 1,000 | `v3_add_at` | 1.260 | 97.8 |
| 1,000 | `v4_dot_onehot` | 1.568 | 98.7 |
| 10,000 | `v1_python_loop` | 48.022 | 157.5 |
| 10,000 | `v2_bincount` | 9.624 | 959.2 |
| 10,000 | `v3_add_at` | 9.131 | 959.2 |
| 10,000 | `v4_dot_onehot` | 9.861 | 959.2 |
| 50,000 | `v1_python_loop` | 254.719 | 782.5 |
| 50,000 | `v2_bincount` | **60.209** | 4,787.3 |
| 50,000 | `v3_add_at` | 60.684 | 4,787.3 |
| 50,000 | `v4_dot_onehot` | 64.019 | 4,787.3 |

**Round 2** (5.6x faster at 50,000 rows using `pd.factorize(..., sort=True)` instead of `np.unique` on object strings)

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `r1_unique_bincount` | 1.357 | 97.8 |
| 1,000 | `r2_factorize_bincount` | 1.205 | 114.5 |
| 10,000 | `r1_unique_bincount` | 10.782 | 959.2 |
| 10,000 | `r2_factorize_bincount` | 2.584 | 987.8 |
| 50,000 | `r1_unique_bincount` | 56.299 | 4,787.3 |
| 50,000 | `r2_factorize_bincount` | **10.010** | **4,410.8** |

**Winner:** `r2_factorize_bincount` (`pd.factorize(..., sort=True)` + `np.bincount`; 25.4x faster than Python loop at 50,000 rows).

### 6. Regression Metrics (R² and RMSE)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_python_loop` | 4.567 | 1.0 |
| 1,000 | `v2_numpy_vec` | 0.302 | 25.3 |
| 1,000 | `v3_numpy_dot` | 0.271 | 16.6 |
| 10,000 | `v1_python_loop` | 54.855 | 1.0 |
| 10,000 | `v2_numpy_vec` | 0.392 | 236.2 |
| 10,000 | `v3_numpy_dot` | 0.302 | 157.3 |
| 50,000 | `v1_python_loop` | 237.690 | 1.0 |
| 50,000 | `v2_numpy_vec` | **0.737** | 1,173.8 |
| 50,000 | `v3_numpy_dot` | 0.854 | **782.3** |

**Winner:** `v3_numpy_dot` (`np.dot(diff, diff)` avoids intermediate squared array allocation, using 33% less memory than `v2_numpy_vec` at 50,000 rows while staying under 1 ms).

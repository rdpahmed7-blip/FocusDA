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

## Phase 6: Models and Trainer

### 1. Linear Regression Solver (Ridge Normal Equations)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_normal_solve` | 0.459 | 134.9 |
| 1,000 | `v2_centered_solve` | 0.768 | 182.6 |
| 1,000 | `v3_lstsq` | 1.348 | 255.8 |
| 1,000 | `v4_cholesky` | 0.916 | 182.6 |
| 10,000 | `v1_normal_solve` | 1.905 | 1,328.9 |
| 10,000 | `v2_centered_solve` | 2.665 | 1,256.5 |
| 10,000 | `v3_lstsq` | 5.728 | 2,505.8 |
| 10,000 | `v4_cholesky` | 2.808 | 1,256.9 |
| 50,000 | `v1_normal_solve` | **7.873** | 6,641.4 |
| 50,000 | `v2_centered_solve` | 11.342 | **6,256.5** |
| 50,000 | `v3_lstsq` | 27.484 | 12,505.8 |
| 50,000 | `v4_cholesky` | 15.230 | 6,256.9 |

**Winner:** `v1_normal_solve` (`Xa.T @ Xa` with ridge diagonal and `np.linalg.solve`, falling back to `np.linalg.lstsq` if singular).

### 2. Logistic Regression Softmax Batch GD (100 iterations, 4 classes)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_loop_classes` | 60.289 | 262.5 |
| 1,000 | `v2_matmul` | 40.067 | 253.0 |
| 1,000 | `v3_inplace` | 35.259 | 182.2 |
| 10,000 | `v1_loop_classes` | 295.162 | 2,264.0 |
| 10,000 | `v2_matmul` | 255.561 | 2,254.5 |
| 10,000 | `v3_inplace` | 278.649 | 1,550.9 |
| 50,000 | `v1_loop_classes` | 2,112.780 | 11,014.0 |
| 50,000 | `v2_matmul` | 1,686.551 | 11,004.5 |
| 50,000 | `v3_inplace` | **1,066.976** | **7,488.4** |

**Winner:** `v3_inplace` (preallocated `logits` buffer with in-place `np.matmul`, `np.exp`, and gradient updates; 37% faster and 32% less memory than `v2_matmul` at 50,000 rows).

### 3. Histogram Decision Tree Best Split (256 bins)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_sorted_exact` | 84.162 | 10.2 |
| 1,000 | `v2_bincount_cumsum` | 2.106 | 30.0 |
| 1,000 | `v3_add_at_cumsum` | 2.525 | 32.2 |
| 10,000 | `v1_sorted_exact` | 257.898 | 89.1 |
| 10,000 | `v2_bincount_cumsum` | 2.897 | 99.5 |
| 10,000 | `v3_add_at_cumsum` | 5.834 | 88.3 |
| 50,000 | `v1_sorted_exact` | 1,166.259 | 439.6 |
| 50,000 | `v2_bincount_cumsum` | **8.494** | 412.0 |
| 50,000 | `v3_add_at_cumsum` | 10.692 | **88.4** |

**Winner:** `v2_bincount_cumsum` (`np.bincount` + `np.cumsum` over quantile-binned features; 137x faster than exact mask scan at 50,000 rows).

### 4. Chunked KNN Distance (`k=5`, 200 queries)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_loop_rows` | 22.056 | 182.2 |
| 1,000 | `v2_broadcast_chunk` | 35.634 | 11,074.2 |
| 1,000 | `v3_gemm_chunk` | 8.562 | 2,018.6 |
| 10,000 | `v1_loop_rows` | 345.853 | 1,658.8 |
| 10,000 | `v2_broadcast_chunk` | 331.232 | 110,074.2 |
| 10,000 | `v3_gemm_chunk` | 68.303 | 20,088.9 |
| 50,000 | `v1_loop_rows` | 1,440.810 | **8,221.3** |
| 50,000 | `v2_broadcast_chunk` | 1,741.159 | 550,074.2 |
| 50,000 | `v3_gemm_chunk` | **284.948** | 100,401.4 |

**Winner:** `v3_gemm_chunk` (`q_norm + train_norm - 2 * q_blk @ X_train.T` + `np.argpartition`; 5x faster than row loop and uses `chunk_size=32` in app code to keep peak distance buffers around ~50 MiB at 50,000 rows).

## Phase 7: Charts and Formula Evaluation

### 1. Chart Category Aggregation (25 categories -> top 11 + Other)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_python_dict` | 1.296 | 41.4 |
| 1,000 | `v2_pandas_groupby` | 2.291 | 54.7 |
| 1,000 | `v3_factorize_bincount` | **0.778** | 50.8 |
| 10,000 | `v1_python_dict` | 13.384 | 393.0 |
| 10,000 | `v2_pandas_groupby` | 2.449 | 420.9 |
| 10,000 | `v3_factorize_bincount` | **1.836** | 417.2 |
| 50,000 | `v1_python_dict` | 73.065 | 1,955.5 |
| 50,000 | `v2_pandas_groupby` | 5.734 | 1,819.7 |
| 50,000 | `v3_factorize_bincount` | **4.527** | **1,816.2** |

**Winner:** `v3_factorize_bincount` (`pd.factorize` + `np.bincount(..., weights=vals)`; 16x faster than Python dict loop at 50,000 rows).

### 2. Formula Column Evaluation + Lookup

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_linear_lookup` | 8.431 | 85.7 |
| 1,000 | `v2_dict_row_loop` | 3.568 | 96.7 |
| 1,000 | `v3_dict_vectorized` | **3.432** | 133.6 |
| 10,000 | `v1_linear_lookup` | 98.244 | 773.6 |
| 10,000 | `v2_dict_row_loop` | 42.688 | 906.8 |
| 10,000 | `v3_dict_vectorized` | **17.282** | 1,242.6 |
| 50,000 | `v1_linear_lookup` | 560.806 | 5,160.6 |
| 50,000 | `v2_dict_row_loop` | 240.028 | 5,394.0 |
| 50,000 | `v3_dict_vectorized` | **88.086** | 7,057.9 |

**Winner:** `v3_dict_vectorized` (pre-built dictionary index for O(1) lookup, finishing 50,000 rows in 88.1 ms, well under the 5-second limit).

## Phase 9: Formula Engine Column Evaluation + Lookup Hardening

### 1. Full AST `evaluate_formula_column` + `VLOOKUP` (`VLOOKUP(q, tbl, 2, FALSE) + 1`)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v2_records_dict_iat` | 257.855 | 385.7 |
| 1,000 | `v3_cols_dict_iat` | 322.651 | 200.4 |
| 1,000 | `v4_cols_dict_list` | **11.717** | **185.4** |
| 10,000 | `v2_records_dict_iat` | 2,680.009 | 3,351.9 |
| 10,000 | `v3_cols_dict_iat` | 2,510.483 | 1,545.6 |
| 10,000 | `v4_cols_dict_list` | **98.600** | 1,812.4 |
| 50,000 | `v2_records_dict_iat` | 16,450.972 | 17,731.5 |
| 50,000 | `v3_cols_dict_iat` | 12,385.010 | 8,699.6 |
| 50,000 | `v4_cols_dict_list` | **578.271** | 10,216.5 |

**Winner:** `v4_cols_dict_list` (extracting only referenced columns via `.tolist()` with a reused row dict + dictionary index + cached `.tolist()` return column instead of per-row `DataFrame.iat`; **28x faster** at 50,000 rows, finishing in **578.3 ms**, well under the 5-second limit).

## Document Alignment: Column Units and Values

Measured on Linux (Python 3.13) with the same script.

### 1. Rupee Column Detection (`is_rupee_column`)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_loop` | 1.221 | 9.2 |
| 1,000 | `v2_vectorized_str` | 2.789 | 141.7 |
| 1,000 | `v3_value_counts` | 1.810 | 42.4 |
| 1,000 | `v4_factorize` | 1.040 | 57.8 |
| 10,000 | `v1_loop` | 12.036 | 83.8 |
| 10,000 | `v2_vectorized_str` | 11.845 | 1,299.7 |
| 10,000 | `v3_value_counts` | 10.135 | 324.7 |
| 10,000 | `v4_factorize` | 6.970 | 480.2 |
| 50,000 | `v1_loop` | 60.638 | 434.5 |
| 50,000 | `v2_vectorized_str` | 50.492 | 6,487.1 |
| 50,000 | `v3_value_counts` | 48.914 | 1,601.5 |
| 50,000 | `v4_factorize` | **33.820** | 2,071.2 |

**Round 2** (no improvement, so the loop stopped)

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `r1_best_factorize` | 1.005 | 57.8 |
| 1,000 | `r2_slice_prefix` | 1.453 | 25.6 |
| 10,000 | `r1_best_factorize` | 6.969 | 480.2 |
| 10,000 | `r2_slice_prefix` | 10.875 | 236.5 |
| 50,000 | `r1_best_factorize` | **34.092** | 2,071.2 |
| 50,000 | `r2_slice_prefix` | 51.980 | 1,174.0 |

**Winner:** `v4_factorize` (checks each distinct value once, then counts rows by code).

### 2. Sorted Category Values for Input Lists

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_loop` | 3.053 | 3.0 |
| 1,000 | `v2_dropna_unique` | 0.588 | 59.1 |
| 1,000 | `v3_factorize` | 0.434 | 42.6 |
| 1,000 | `v4_value_counts` | 0.866 | 11.3 |
| 10,000 | `v1_loop` | 30.598 | 3.0 |
| 10,000 | `v2_dropna_unique` | 1.172 | 485.0 |
| 10,000 | `v3_factorize` | 0.819 | 338.7 |
| 10,000 | `v4_value_counts` | 1.180 | 19.0 |
| 50,000 | `v1_loop` | 152.283 | 3.0 |
| 50,000 | `v2_dropna_unique` | 6.821 | 2,149.5 |
| 50,000 | `v3_factorize` | **2.119** | 1,425.2 |
| 50,000 | `v4_value_counts` | 2.290 | 131.9 |

**Winner:** `v3_factorize` (one round only: a second set of variants was not written).

## Security Audit: File Width and Spreadsheet Formulas

Measured with the same script on Linux (Python 3.13.18), so compare these times only with each other.

### 1. Longest CSV Row (`widest_row`)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_csv_reader` | 5.619 | 237.6 |
| 1,000 | `v2_split_lines` | 4.403 | 248.8 |
| 1,000 | `v3_numpy_marks` | 2.377 | 248.7 |
| 1,000 | `v4_regex_fields` | 6.162 | 2.0 |
| 10,000 | `v1_csv_reader` | 32.910 | 2,513.2 |
| 10,000 | `v2_split_lines` | 25.496 | 2,533.9 |
| 10,000 | `v3_numpy_marks` | 20.369 | 2,533.7 |
| 10,000 | `v4_regex_fields` | 58.758 | 2.0 |
| 50,000 | `v1_csv_reader` | 169.265 | 13,214.6 |
| 50,000 | `v2_split_lines` | 130.815 | 12,779.3 |
| 50,000 | `v3_numpy_marks` | **106.327** | 12,779.1 |
| 50,000 | `v4_regex_fields` | 289.982 | 2.0 |

**Round 2** (under 10% faster, so the loop stopped)

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `r1_best_numpy_marks` | 2.422 | 248.7 |
| 1,000 | `r2_translate_numpy` | 2.343 | 248.7 |
| 1,000 | `r2_translate_split` | 2.686 | 248.7 |
| 10,000 | `r1_best_numpy_marks` | 20.977 | 2,533.7 |
| 10,000 | `r2_translate_numpy` | 20.898 | 2,533.7 |
| 10,000 | `r2_translate_split` | 25.238 | 2,533.7 |
| 50,000 | `r1_best_numpy_marks` | 109.923 | 12,779.1 |
| 50,000 | `r2_translate_numpy` | **107.965** | 12,779.1 |
| 50,000 | `r2_translate_split` | 128.807 | 12,779.1 |

**Winner:** `r2_translate_numpy` (drops quoted values, keeps only commas and line ends, measures the gaps). A 10 MB file of commas takes 0.01 s, one of quotes 0.4 s.

### 2. Formula Cells in Downloads (`escape_formulas`)

**Round 1**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `v1_loop` | 0.722 | 26.2 |
| 1,000 | `v2_vectorized_str` | 3.786 | 89.6 |
| 1,000 | `v3_unique_map` | 1.941 | 66.0 |
| 1,000 | `v4_mask_then_map` | 2.944 | 77.5 |
| 10,000 | `v1_loop` | 4.525 | 249.2 |
| 10,000 | `v2_vectorized_str` | 15.943 | 767.9 |
| 10,000 | `v3_unique_map` | 2.995 | 593.4 |
| 10,000 | `v4_mask_then_map` | 6.195 | 685.9 |
| 50,000 | `v1_loop` | 22.175 | 1,260.2 |
| 50,000 | `v2_vectorized_str` | 76.207 | 3,784.3 |
| 50,000 | `v3_unique_map` | **12.628** | 3,383.9 |
| 50,000 | `v4_mask_then_map` | 27.045 | 3,389.8 |

**Round 2**

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `r1_best_unique_map` | 1.454 | 66.4 |
| 1,000 | `r2_replace_changed` | 0.937 | 66.1 |
| 1,000 | `r2_factorize` | 0.809 | 54.0 |
| 10,000 | `r1_best_unique_map` | 3.301 | 593.4 |
| 10,000 | `r2_replace_changed` | 2.225 | 593.4 |
| 10,000 | `r2_factorize` | 4.105 | 480.2 |
| 50,000 | `r1_best_unique_map` | 12.989 | 3,383.9 |
| 50,000 | `r2_replace_changed` | **8.489** | 2,937.1 |
| 50,000 | `r2_factorize` | 21.755 | 2,071.2 |

**Round 3** (no improvement)

| Rows | Variant | Median (ms) | Peak Memory (KiB) |
| ---: | --- | ---: | ---: |
| 1,000 | `r2_best_replace` | 0.945 | 66.1 |
| 1,000 | `r3_prefix_first` | 0.920 | 66.0 |
| 1,000 | `r3_where_map` | 2.073 | 55.0 |
| 10,000 | `r2_best_replace` | 2.080 | 593.2 |
| 10,000 | `r3_prefix_first` | 2.095 | 593.2 |
| 10,000 | `r3_where_map` | 3.351 | 503.2 |
| 50,000 | `r2_best_replace` | **8.100** | 2,936.9 |
| 50,000 | `r3_prefix_first` | 8.845 | 2,936.9 |
| 50,000 | `r3_where_map` | 9.000 | 2,495.4 |

**Winner:** `r2_replace_changed` (checks each distinct value once, replaces only those that change).

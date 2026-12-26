import numpy as np


def train_test_split_indices(
    n_samples: int,
    test_size: float = 0.2,
    stratify: np.ndarray | None = None,
    seed: int = 42,
) -> tuple[np.ndarray, np.ndarray]:
    """Return seeded (train_indices, test_indices), optionally stratified by class."""
    if n_samples < 2:
        raise ValueError("n_samples must be at least 2.")
    if not (0.0 < test_size < 1.0):
        raise ValueError("test_size must be between 0 and 1.")

    rng = np.random.default_rng(seed)

    if stratify is None:
        perm = rng.permutation(n_samples)
        n_test = max(1, min(n_samples - 1, int(round(n_samples * test_size))))
        return np.sort(perm[n_test:]), np.sort(perm[:n_test])

    y_arr = np.asarray(stratify)
    if len(y_arr) != n_samples:
        raise ValueError("stratify length must match n_samples.")

    _, inv = np.unique(y_arr, return_inverse=True)
    n_classes = int(inv.max()) + 1
    train_parts: list[np.ndarray] = []
    test_parts: list[np.ndarray] = []
    for c in range(n_classes):
        grp = np.flatnonzero(inv == c)
        rng.shuffle(grp)
        n_test = max(1, min(len(grp) - 1, int(round(len(grp) * test_size)))) if len(grp) >= 2 else 0
        test_parts.append(grp[:n_test])
        train_parts.append(grp[n_test:])

    return np.sort(np.concatenate(train_parts)), np.sort(np.concatenate(test_parts))


def kfold_indices(
    n_samples: int,
    n_splits: int = 5,
    stratify: np.ndarray | None = None,
    seed: int = 42,
) -> list[tuple[np.ndarray, np.ndarray]]:
    """Return k-fold (train_indices, val_indices) pairs, optionally stratified."""
    if n_splits < 2:
        raise ValueError("n_splits must be at least 2.")
    if n_samples < n_splits:
        raise ValueError("n_samples must be at least n_splits.")

    rng = np.random.default_rng(seed)

    if stratify is None:
        perm = rng.permutation(n_samples)
        fold_arrays = np.array_split(perm, n_splits)
    else:
        y_arr = np.asarray(stratify)
        if len(y_arr) != n_samples:
            raise ValueError("stratify length must match n_samples.")
        _, inv = np.unique(y_arr, return_inverse=True)
        n_classes = int(inv.max()) + 1
        buckets: list[list[np.ndarray]] = [[] for _ in range(n_splits)]
        offset = 0
        for c in range(n_classes):
            grp = np.flatnonzero(inv == c)
            rng.shuffle(grp)
            for idx, sample_idx in enumerate(grp):
                buckets[(offset + idx) % n_splits].append(np.array([sample_idx], dtype=np.intp))
            offset = (offset + len(grp)) % n_splits
        fold_arrays = [np.concatenate(b) if b else np.empty(0, dtype=np.intp) for b in buckets]

    folds: list[tuple[np.ndarray, np.ndarray]] = []
    for k in range(n_splits):
        val_idx = np.sort(fold_arrays[k])
        train_idx = np.sort(np.concatenate([fold_arrays[j] for j in range(n_splits) if j != k]))
        folds.append((train_idx, val_idx))
    return folds

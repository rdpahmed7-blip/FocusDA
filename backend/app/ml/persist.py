import io
import json
from pathlib import Path

import numpy as np

from app.ml.preprocess import Pipeline

FORMAT_VERSION = 1


def serialize_pipeline(pipeline: Pipeline) -> tuple[bytes, bytes]:
    """Serialize a Pipeline into (json_bytes, compressed_npz_bytes) without pickle."""
    meta, arrays = pipeline.to_state()
    payload = {
        "format_version": FORMAT_VERSION,
        "pipeline": meta,
    }
    json_bytes = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    npz_buf = io.BytesIO()
    np.savez_compressed(npz_buf, **arrays)
    return json_bytes, npz_buf.getvalue()


def deserialize_pipeline(json_bytes: bytes, npz_bytes: bytes) -> Pipeline:
    """Deserialize a Pipeline from JSON and compressed .npz bytes with allow_pickle=False."""
    payload = json.loads(json_bytes.decode("utf-8"))
    if payload.get("format_version") != FORMAT_VERSION:
        raise ValueError(f"Unsupported pipeline format version: {payload.get('format_version')}")
    npz_buf = io.BytesIO(npz_bytes)
    with np.load(npz_buf, allow_pickle=False) as archive:
        arrays = {key: np.array(archive[key], copy=True) for key in archive.files}
    return Pipeline.from_state(payload["pipeline"], arrays)


def save_pipeline(pipeline: Pipeline, base_path: str | Path) -> tuple[Path, Path]:
    """Write <base_path>.json and <base_path>.npz to disk."""
    base = Path(base_path)
    base.parent.mkdir(parents=True, exist_ok=True)
    json_path = base.with_suffix(".json")
    npz_path = base.with_suffix(".npz")
    json_bytes, npz_bytes = serialize_pipeline(pipeline)
    json_path.write_bytes(json_bytes)
    npz_path.write_bytes(npz_bytes)
    return json_path, npz_path


def load_pipeline(base_path: str | Path) -> Pipeline:
    """Load <base_path>.json and <base_path>.npz from disk with allow_pickle=False."""
    base = Path(base_path)
    json_path = base.with_suffix(".json")
    npz_path = base.with_suffix(".npz")
    return deserialize_pipeline(json_path.read_bytes(), npz_path.read_bytes())

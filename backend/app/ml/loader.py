import io
from pathlib import Path

import pandas as pd

from app.core.errors import AppError
from app.services.plans import load_messages

ALLOWED_EXTENSIONS = {".csv", ".xlsx"}


def _trim_and_validate_headers(df: pd.DataFrame) -> pd.DataFrame:
    trimmed: list[str] = []
    seen: set[str] = set()
    duplicates: list[str] = []

    for col in df.columns:
        name = str(col).strip()
        if not name:
            raise AppError(
                400,
                "INVALID_HEADER",
                "One or more column headers are empty.",
                "Give every column a non-empty name and upload again.",
            )
        if name in seen and name not in duplicates:
            duplicates.append(name)
        seen.add(name)
        trimmed.append(name)

    if duplicates:
        joined = ", ".join(f"'{name}'" for name in duplicates)
        raise AppError(
            400,
            "DUPLICATE_HEADER",
            f"Duplicate column names found after trimming spaces: {joined}.",
            "Rename the duplicate columns so every header is unique and upload again.",
        )

    renamed = df.copy()
    renamed.columns = trimmed
    return renamed


def load_dataframe(
    filename: str,
    content: bytes,
    max_upload_mb: int,
    max_rows: int,
    file_size: int | None = None,
) -> pd.DataFrame:
    ext = Path(filename).suffix.lower()
    messages = load_messages()["file_errors"]
    if ext not in ALLOWED_EXTENSIONS:
        spec = messages["WRONG_FORMAT"]
        raise AppError(400, "WRONG_FORMAT", spec["message"], spec["fix"])

    # Callers stop reading just past the limit, so the reported size comes from the upload.
    size_bytes = max(len(content), file_size or 0)
    if size_bytes > max_upload_mb * 1024 * 1024:
        size_mb = round(size_bytes / (1024 * 1024), 1)
        spec = messages["FILE_TOO_LARGE"]
        raise AppError(
            400,
            "FILE_TOO_LARGE",
            spec["message"].format(size_mb=f"{size_mb:g}", limit_mb=max_upload_mb),
            spec["fix"],
        )

    if size_bytes == 0:
        spec = messages["NO_USABLE_COLUMNS"]
        raise AppError(400, "NO_USABLE_COLUMNS", spec["message"], spec["fix"])

    buffer = io.BytesIO(content)
    try:
        if ext == ".csv":
            try:
                df = pd.read_csv(buffer, encoding="utf-8", low_memory=False)
            except UnicodeDecodeError:
                buffer.seek(0)
                df = pd.read_csv(buffer, encoding="cp1252", low_memory=False)
        else:
            df = pd.read_excel(buffer, engine="openpyxl")
    except Exception as exc:
        spec = messages["WRONG_FORMAT"]
        raise AppError(400, "CORRUPT_FILE", spec["message"], spec["fix"]) from exc

    if len(df.columns) == 0:
        spec = messages["NO_USABLE_COLUMNS"]
        raise AppError(400, "NO_USABLE_COLUMNS", spec["message"], spec["fix"])

    df = _trim_and_validate_headers(df)

    if len(df) > max_rows:
        spec = messages["TOO_MANY_ROWS"]
        raise AppError(
            400,
            "TOO_MANY_ROWS",
            spec["message"].format(row_count=f"{len(df):,}", limit_rows=f"{max_rows:,}"),
            spec["fix"].format(limit_rows=f"{max_rows:,}"),
        )

    return df

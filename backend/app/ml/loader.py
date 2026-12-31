import io
import re
import zipfile
from pathlib import Path

import numpy as np
import pandas as pd

from app.core.errors import AppError
from app.services.plans import get_limits, load_messages

ALLOWED_EXTENSIONS = {".csv", ".xlsx"}
_QUOTED_VALUE = re.compile(rb'(?:^|(?<=[,\r\n]))"(?:[^"]|"")*+"')
_NOT_A_MARK = bytes(set(range(256)) - set(b",\r\n"))


def _trim_and_validate_headers(df: pd.DataFrame) -> pd.DataFrame:
    trimmed: list[str] = []
    seen: set[str] = set()
    duplicates: list[str] = []

    for position, col in enumerate(df.columns):
        # A name of spaces is no name; pandas marks a missing one like this.
        name = str(col).strip() or f"Unnamed: {position}"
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


def file_too_large_error(size_bytes: int, limit_mb: int) -> AppError:
    spec = load_messages()["file_errors"]["FILE_TOO_LARGE"]
    size_mb = round(size_bytes / (1024 * 1024), 1)
    return AppError(
        400,
        "FILE_TOO_LARGE",
        spec["message"].format(size_mb=f"{size_mb:g}", limit_mb=limit_mb),
        spec["fix"],
    )


def _too_many_rows_error(row_count: str, max_rows: int) -> AppError:
    spec = load_messages()["file_errors"]["TOO_MANY_ROWS"]
    return AppError(
        400,
        "TOO_MANY_ROWS",
        spec["message"].format(row_count=row_count, limit_rows=f"{max_rows:,}"),
        spec["fix"].format(limit_rows=f"{max_rows:,}"),
    )


def _too_many_columns_error(column_count: int, max_columns: int) -> AppError:
    spec = load_messages()["file_errors"]["TOO_MANY_COLUMNS"]
    return AppError(
        400,
        "TOO_MANY_COLUMNS",
        spec["message"].format(column_count=f"{column_count:,}", limit_columns=f"{max_columns:,}"),
        spec["fix"],
    )


def widest_row(content: bytes) -> int:
    """Count the values in the longest CSV row, ignoring commas and line breaks inside quotes."""
    if b'"' in content:
        content = _QUOTED_VALUE.sub(b"", content)
    marks = np.frombuffer(content.translate(None, _NOT_A_MARK), np.uint8)
    line_ends = np.flatnonzero(marks != ord(","))
    return int(np.diff(np.concatenate(([-1], line_ends, [len(marks)]))).max())


def _read_csv(content: bytes, max_columns: int) -> pd.DataFrame:
    # pandas builds every column before it can be counted, which takes minutes for a wide file.
    column_count = widest_row(content)
    if column_count > max_columns:
        raise _too_many_columns_error(column_count, max_columns)
    try:
        df = pd.read_csv(io.BytesIO(content), encoding="utf-8", low_memory=False)
    except UnicodeDecodeError:
        df = pd.read_csv(io.BytesIO(content), encoding="cp1252", low_memory=False)
    # pandas turns the extra values of longer rows into an index and shifts the other columns.
    if len(df) and not isinstance(df.index, pd.RangeIndex):
        raise ValueError("Some rows have more values than the header has names.")
    return df


def _read_xlsx(buffer: io.BytesIO, max_rows: int) -> pd.DataFrame:
    """Read a workbook without letting a small file unpack into endless work."""
    with zipfile.ZipFile(buffer) as archive:
        unpacked = sum(entry.file_size for entry in archive.infolist())
    limit_mb = int(get_limits()["max_unpacked_mb"])
    if unpacked > limit_mb * 1024 * 1024:
        raise file_too_large_error(unpacked, limit_mb)
    df = pd.read_excel(buffer, engine="openpyxl", nrows=max_rows + 1)
    if len(df) > max_rows:
        raise _too_many_rows_error(f"more than {max_rows:,}", max_rows)
    return df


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
        raise file_too_large_error(size_bytes, max_upload_mb)

    if size_bytes == 0:
        spec = messages["NO_USABLE_COLUMNS"]
        raise AppError(400, "NO_USABLE_COLUMNS", spec["message"], spec["fix"])

    max_columns = int(get_limits()["max_columns"])
    try:
        if ext == ".csv":
            df = _read_csv(content, max_columns)
        else:
            df = _read_xlsx(io.BytesIO(content), max_rows)
    except AppError:
        raise
    except Exception as exc:
        spec = messages["WRONG_FORMAT"]
        raise AppError(400, "CORRUPT_FILE", spec["message"], spec["fix"]) from exc

    if len(df.columns) == 0:
        spec = messages["NO_USABLE_COLUMNS"]
        raise AppError(400, "NO_USABLE_COLUMNS", spec["message"], spec["fix"])

    if len(df.columns) > max_columns:
        raise _too_many_columns_error(len(df.columns), max_columns)

    df = _trim_and_validate_headers(df)

    if len(df) > max_rows:
        raise _too_many_rows_error(f"{len(df):,}", max_rows)

    return df

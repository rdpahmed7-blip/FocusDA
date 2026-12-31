import contextlib
import io
import json
import re
from collections.abc import Iterable, Iterator
from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

import pandas as pd
from fastapi import APIRouter, Depends, Header, Request
from fastapi.responses import Response
from starlette.datastructures import FormData

from app.api.analyses import (
    charged_step,
    column_types_map,
    require_idempotency_key,
    require_owned_analysis,
)
from app.api.uploads import form_file, form_text, upload_form
from app.core.auth import AuthenticatedUser
from app.core.errors import AppError
from app.core.rate_limit import enforce_rate_limit
from app.core.roles import require_verified_user
from app.ml.cleaner import dataframe_to_csv_bytes, escape_formulas
from app.ml.formulas import FormulaError, compile_formula, load_formula_config, referenced_names
from app.ml.formulas.parser import (
    ASTNode,
    BinOpNode,
    BoolNode,
    CallNode,
    IdentNode,
    NumberNode,
    StringNode,
    UnaryOpNode,
)
from app.ml.loader import load_dataframe
from app.ml.persist import deserialize_pipeline
from app.ml.predict import predict_batch, predict_single, predict_what_if
from app.schemas.phase8 import FormulaValidateRequest, PredictSingleRequest, WhatIfRequest
from app.services.plans import (
    get_batch_prediction_cost,
    get_limits,
    get_lookup_cost,
    get_single_prediction_cost,
    get_what_if_cost,
    load_messages,
)
from app.services.storage import AnalysisRepository, StorageService
from app.services.tokens import TokenService

router = APIRouter(prefix="/api/v1", tags=["predictions"])
# A leading digit would be read as a number by the formula tokenizer.
LOOKUP_NAME_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


@contextlib.contextmanager
def explain_bad_inputs() -> Iterator[None]:
    """Turn a rejected value into a message the user can act on."""
    try:
        yield
    except ValueError as exc:
        raise AppError(
            400,
            "INVALID_PREDICTION_INPUT",
            str(exc),
            "Use the same input columns and category values as the training file.",
        ) from exc


def _load_trained_pipeline(
    analysis: dict[str, Any],
    storage_service: StorageService,
) -> tuple[Any, list[str], list[dict[str, Any]] | None]:
    if analysis.get("status") != "trained" or not analysis.get("model_path"):
        raise AppError(
            409,
            "MODEL_NOT_TRAINED",
            "Train a model before running predictions.",
            "Run training on this analysis first.",
        )
    model_base = str(analysis["model_path"])
    json_bytes = storage_service.download_bytes(f"{model_base}.json")
    npz_bytes = storage_service.download_bytes(f"{model_base}.npz")
    pipeline = deserialize_pipeline(json_bytes, npz_bytes)
    inputs = [str(c) for c in (analysis.get("inputs") or [])]
    ranges = analysis.get("ranges")
    return pipeline, inputs, ranges


def _request_content(
    analysis: dict[str, Any], sent: bytes, lookup_ids: Iterable[str] = ()
) -> bytes:
    """Describe everything that decides the answer, so that only an exact repeat is free."""
    model = [analysis.get(key) for key in ("label", "inputs", "ranges", "model_name", "metrics")]
    return json.dumps([model, sorted(lookup_ids)], default=str).encode() + sent


@router.get("/functions")
def get_formula_functions(
    _user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    return load_formula_config()


def _infer_formula_type(node: ASTNode, column_types: dict[str, str]) -> str:
    if isinstance(node, NumberNode | UnaryOpNode):
        return "number"
    if isinstance(node, StringNode):
        return "category"
    if isinstance(node, BoolNode):
        return "boolean"
    if isinstance(node, IdentNode):
        return column_types.get(node.name, "any")
    if isinstance(node, BinOpNode):
        if node.op == "&":
            return "category"
        if node.op in {"=", "<>", "<", "<=", ">", ">="}:
            return "boolean"
        return "number"
    if isinstance(node, CallNode):
        if node.name in {
            "SUM",
            "AVERAGE",
            "MIN",
            "MAX",
            "COUNT",
            "COUNTIF",
            "SUMIF",
            "AVERAGEIF",
            "SUMPRODUCT",
            "ROUND",
            "ABS",
            "POWER",
            "MOD",
            "MATCH",
        }:
            return "number"
        if node.name in {"AND", "OR", "NOT", "ISBLANK"}:
            return "boolean"
        if node.name == "IF" and len(node.args) >= 2:
            return _infer_formula_type(node.args[1], column_types)
        if node.name == "IFERROR" and len(node.args) >= 1:
            return _infer_formula_type(node.args[0], column_types)
    return "any"


@router.post("/analyses/{analysis_id}/formulas/validate")
def validate_formula(
    request: Request,
    analysis_id: UUID,
    body: FormulaValidateRequest,
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    enforce_rate_limit(request, "formula_validate", str(user.id))
    analysis_repo: AnalysisRepository = request.app.state.analysis_repo
    analysis = require_owned_analysis(analysis_repo, analysis_id, user.id, datetime.now(UTC))
    column_types = column_types_map(analysis)
    try:
        ast = compile_formula(body.formula)
        result_type = _infer_formula_type(ast, column_types)
        if body.target_input is not None:
            if body.target_input not in column_types:
                return {
                    "valid": False,
                    "result_type": None,
                    "error": f"#REF!: Unknown target input '{body.target_input}'.",
                    "position": 0,
                }
            expected = column_types[body.target_input]
            if expected == "number" and result_type == "category":
                return {
                    "valid": False,
                    "result_type": result_type,
                    "error": (
                        f"#VALUE!: Formula must return a number for input '{body.target_input}'."
                    ),
                    "position": 0,
                }
        return {"valid": True, "result_type": result_type, "error": None, "position": None}
    except FormulaError as exc:
        return {
            "valid": False,
            "result_type": None,
            "error": f"{exc.code}: {exc.message}",
            "position": exc.position,
        }


@router.post("/analyses/{analysis_id}/lookup-tables", status_code=201)
def upload_lookup_table(
    request: Request,
    analysis_id: UUID,
    form: FormData = Depends(upload_form),  # noqa: B008
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    key = require_idempotency_key(idempotency_key)
    enforce_rate_limit(request, "lookup_upload", str(user.id))
    file = form_file(form)
    clean_name = form_text(form, "name").strip()
    if not LOOKUP_NAME_RE.match(clean_name):
        raise AppError(
            400,
            "INVALID_LOOKUP_NAME",
            "Table names use letters, digits and underscores, and cannot start with a digit.",
            "Rename the lookup table and upload it again.",
        )

    settings = request.app.state.settings
    analysis_repo: AnalysisRepository = request.app.state.analysis_repo
    storage_service: StorageService = request.app.state.storage_service
    token_service: TokenService = request.app.state.token_service

    analysis = require_owned_analysis(analysis_repo, analysis_id, user.id, datetime.now(UTC))
    tables = analysis_repo.list_lookup_tables(analysis_id)
    max_tables = int(get_limits()["max_lookup_tables"])
    if len(tables) >= max_tables:
        raise AppError(
            409,
            "TOO_MANY_LOOKUP_TABLES",
            f"An analysis can have {max_tables} lookup tables.",
            "Use one of the tables you already uploaded.",
        )
    if any(row["name"] == clean_name for row in tables):
        raise AppError(
            409,
            "DUPLICATE_LOOKUP_NAME",
            f"A lookup table named '{clean_name}' already exists.",
            "Choose a different name and upload it again.",
        )
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    raw_bytes = file.file.read(max_bytes + 1)
    df = load_dataframe(
        filename=file.filename or "",
        content=raw_bytes,
        max_upload_mb=settings.MAX_UPLOAD_MB,
        max_rows=settings.LOOKUP_MAX_ROWS,
        file_size=file.size,
    )
    table_id = uuid4()
    file_path = f"analyses/{user.id}/{analysis_id}/lookups/{table_id}.csv"
    expires_at = datetime.fromisoformat(str(analysis["expires_at"]).replace("Z", "+00:00"))
    with charged_step(
        token_service,
        user_id=user.id,
        cost=get_lookup_cost(),
        idempotency_key=key,
        reason="lookup_table_upload",
        analysis_id=analysis_id,
    ):
        storage_service.upload_bytes(file_path, dataframe_to_csv_bytes(df), "text/csv")
        try:
            row = analysis_repo.create_lookup_table(
                table_id=table_id,
                analysis_id=analysis_id,
                name=clean_name,
                file_path=file_path,
                columns=[str(c) for c in df.columns],
                row_count=len(df),
                expires_at=expires_at,
            )
        except Exception:
            with contextlib.suppress(Exception):
                storage_service.delete_object(file_path)
            raise
    return {
        "id": row["id"],
        "name": clean_name,
        "columns": [str(c) for c in df.columns],
        "row_count": len(df),
    }


@router.post("/analyses/{analysis_id}/predict")
def predict_one(
    request: Request,
    analysis_id: UUID,
    body: PredictSingleRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    key = require_idempotency_key(idempotency_key)
    enforce_rate_limit(request, "predict", str(user.id))
    analysis_repo: AnalysisRepository = request.app.state.analysis_repo
    storage_service: StorageService = request.app.state.storage_service
    token_service: TokenService = request.app.state.token_service

    analysis = require_owned_analysis(analysis_repo, analysis_id, user.id, datetime.now(UTC))
    pipeline, inputs, ranges = _load_trained_pipeline(analysis, storage_service)
    with (
        charged_step(
            token_service,
            user_id=user.id,
            cost=get_single_prediction_cost(),
            idempotency_key=key,
            reason="predict_single",
            analysis_id=analysis_id,
            content=_request_content(analysis, body.model_dump_json().encode()),
        ),
        explain_bad_inputs(),
    ):
        prediction, range_label = predict_single(
            pipeline,
            body.values,
            inputs,
            column_types=column_types_map(analysis),
            ranges=ranges,
        )
    return {"prediction": prediction, "range_label": range_label}


@router.post("/analyses/{analysis_id}/predict/batch")
def predict_batch_file(
    request: Request,
    analysis_id: UUID,
    form: FormData = Depends(upload_form),  # noqa: B008
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> Response:
    key = require_idempotency_key(idempotency_key)
    enforce_rate_limit(request, "predict_batch", str(user.id))
    file = form_file(form)
    settings = request.app.state.settings
    analysis_repo: AnalysisRepository = request.app.state.analysis_repo
    storage_service: StorageService = request.app.state.storage_service
    token_service: TokenService = request.app.state.token_service

    analysis = require_owned_analysis(analysis_repo, analysis_id, user.id, datetime.now(UTC))
    pipeline, inputs, ranges = _load_trained_pipeline(analysis, storage_service)

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    raw_bytes = file.file.read(max_bytes + 1)
    df = load_dataframe(
        filename=file.filename or "",
        content=raw_bytes,
        max_upload_mb=settings.MAX_UPLOAD_MB,
        max_rows=settings.MAX_ROWS,
        file_size=file.size,
    )
    missing = [name for name in inputs if name not in df.columns]
    if missing:
        spec = load_messages()["file_errors"]["MISSING_COLUMNS"]
        raise AppError(
            400,
            "MISSING_COLUMNS",
            spec["message"].format(columns=", ".join(missing)),
            spec["fix"],
        )
    with (
        charged_step(
            token_service,
            user_id=user.id,
            cost=get_batch_prediction_cost(max(1, len(df))),
            idempotency_key=key,
            reason="predict_batch",
            analysis_id=analysis_id,
            content=_request_content(analysis, raw_bytes),
        ),
        explain_bad_inputs(),
    ):
        out_df = predict_batch(
            pipeline,
            df,
            inputs,
            column_types=column_types_map(analysis),
            ranges=ranges,
        )
    csv_bytes = dataframe_to_csv_bytes(escape_formulas(out_df))

    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="predictions.csv"'},
    )


@router.post("/analyses/{analysis_id}/predict/what-if")
def predict_what_if_scenarios(
    request: Request,
    analysis_id: UUID,
    body: WhatIfRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(require_verified_user),  # noqa: B008
) -> dict[str, Any]:
    key = require_idempotency_key(idempotency_key)
    enforce_rate_limit(request, "predict_what_if", str(user.id))
    if not body.scenarios:
        raise AppError(
            400,
            "EMPTY_SCENARIOS",
            "Provide at least one scenario.",
            "Add a scenario and try again.",
        )

    analysis_repo: AnalysisRepository = request.app.state.analysis_repo
    storage_service: StorageService = request.app.state.storage_service
    token_service: TokenService = request.app.state.token_service

    analysis = require_owned_analysis(analysis_repo, analysis_id, user.id, datetime.now(UTC))
    pipeline, inputs, ranges = _load_trained_pipeline(analysis, storage_service)
    lookup_rows = analysis_repo.list_lookup_tables(analysis_id)

    with (
        charged_step(
            token_service,
            user_id=user.id,
            cost=get_what_if_cost(len(body.scenarios)),
            idempotency_key=key,
            reason="predict_what_if",
            analysis_id=analysis_id,
            content=_request_content(
                analysis, body.model_dump_json().encode(), [str(row["id"]) for row in lookup_rows]
            ),
        ),
        explain_bad_inputs(),
    ):
        used = referenced_names(body.formulas.values())
        lookups = {
            str(row["name"]): pd.read_csv(
                io.BytesIO(storage_service.download_bytes(str(row["file_path"])))
            )
            for row in lookup_rows
            if row["name"] in used
        }
        results = predict_what_if(
            pipeline,
            body.scenarios,
            inputs,
            column_types=column_types_map(analysis),
            formulas=body.formulas or None,
            lookup_tables=lookups or None,
            ranges=ranges,
        )

    return {"predictions": results}

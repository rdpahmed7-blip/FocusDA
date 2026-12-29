from fastapi.testclient import TestClient

from app.config import Settings
from app.core.errors import AppError
from app.main import create_app
from tests.conftest import TEST_ENV


def _create_test_client() -> TestClient:
    settings = Settings(_env_file=None, **TEST_ENV)
    return TestClient(create_app(settings), raise_server_exceptions=False)


def test_health_returns_ok() -> None:
    client = _create_test_client()
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_cors_allows_configured_origin() -> None:
    client = _create_test_client()
    response = client.get("/api/v1/health", headers={"Origin": "http://localhost:5173"})
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_not_found_uses_error_format() -> None:
    client = _create_test_client()
    response = client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert set(body.keys()) == {"code", "message", "fix"}
    assert body["code"] == "NOT_FOUND"


def test_app_error_uses_error_format() -> None:
    settings = Settings(_env_file=None, **TEST_ENV)
    application = create_app(settings)

    @application.get("/api/v1/test-app-error")
    def raise_app_error() -> None:
        raise AppError(400, "BAD_INPUT", "Invalid input.", "Correct the input and retry.")

    client = TestClient(application, raise_server_exceptions=False)
    response = client.get("/api/v1/test-app-error")
    assert response.status_code == 400
    assert response.json() == {
        "code": "BAD_INPUT",
        "message": "Invalid input.",
        "fix": "Correct the input and retry.",
    }


def test_unexpected_error_hides_internal_details() -> None:
    settings = Settings(_env_file=None, **TEST_ENV)
    application = create_app(settings)

    @application.get("/api/v1/test-boom")
    def raise_boom() -> None:
        raise RuntimeError("sensitive internal detail")

    client = TestClient(application, raise_server_exceptions=False)
    response = client.get("/api/v1/test-boom")
    assert response.status_code == 500
    body = response.json()
    assert set(body.keys()) == {"code", "message", "fix"}
    assert body["code"] == "INTERNAL_ERROR"
    assert "sensitive" not in body["message"]


def test_unexpected_error_is_readable_by_the_browser() -> None:
    app = create_app(Settings(**TEST_ENV))

    @app.get("/boom")
    def boom() -> None:
        raise RuntimeError("secret detail")

    origin = Settings(**TEST_ENV).cors_origins_list[0]
    response = TestClient(app).get("/boom", headers={"Origin": origin})

    assert response.status_code == 500
    assert response.headers["access-control-allow-origin"] == origin

"""Tests de integración de límites HTTP (T4.2)."""

from typing import cast

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.ratelimit import DailyBudget, SlidingWindowLimiter, parse_limits
from app.main import create_app


class FakeClock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


def test_rate_limit_returns_429_with_retry_after() -> None:
    with TestClient(create_app()) as client:
        app = cast(FastAPI, client.app)
        app.state.chat_limiter = SlidingWindowLimiter(parse_limits("1/minute"), clock=FakeClock())

        first = client.post("/api/chat", json={"message": "hola"})
        assert first.status_code == 503

        second = client.post("/api/chat", json={"message": "hola"})
        assert second.status_code == 429
        assert second.headers["Retry-After"] == "60"
        assert second.json() == {"code": "rate_limited", "retry_after_s": 60}


def test_daily_budget_returns_429() -> None:
    with TestClient(create_app()) as client:
        app = cast(FastAPI, client.app)
        app.state.chat_budget = DailyBudget(1, clock=lambda: 0.0)

        first = client.post("/api/chat", json={"message": "hola"})
        assert first.status_code == 503

        second = client.post("/api/chat", json={"message": "hola"})
        assert second.status_code == 429
        assert second.json() == {"code": "daily_budget_exhausted"}


def test_body_too_large_is_rejected_with_413() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/api/contact",
            content=b"x" * 20000,
            headers={"content-type": "application/json"},
        )

        assert response.status_code == 413
        assert response.json() == {"code": "payload_too_large"}


def test_validation_error_uses_uniform_envelope() -> None:
    """El 422 de pydantic lleva el mismo envelope que el resto de errores.

    Sin el handler propio, FastAPI devuelve `{"detail": [...]}` y el frontend
    (que solo lee `code`) vería `http_422`. Además no se filtra ni el input
    reflejado ni el `ctx` interno del validador.
    """
    with TestClient(create_app()) as client:
        response = client.post("/api/contact", json={"email": "no-es-un-email"})

    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "validation_error"
    detail = body["detail"]
    assert isinstance(detail, list) and detail
    for error in detail:
        assert set(error) <= {"loc", "msg", "type"}
    # Ni el valor recibido ni claves internas (input/ctx/url) salen al cliente.
    assert "no-es-un-email" not in response.text
    assert '"input"' not in response.text
    assert '"ctx"' not in response.text


def test_forged_xff_from_untrusted_peer_cannot_evade_rate_limit() -> None:
    """Un cliente directo que forje X-Forwarded-For sigue contando por su IP real."""
    with TestClient(create_app(), client=("203.0.113.7", 40000)) as client:
        app = cast(FastAPI, client.app)
        app.state.chat_limiter = SlidingWindowLimiter(parse_limits("1/minute"), clock=FakeClock())

        first = client.post(
            "/api/chat", json={"message": "hola"}, headers={"X-Forwarded-For": "9.9.9.9"}
        )
        second = client.post(
            "/api/chat", json={"message": "hola"}, headers={"X-Forwarded-For": "8.8.8.8"}
        )

    assert first.status_code == 503  # sin claves en test, pero el limitador cuenta
    assert second.status_code == 429  # misma IP real: el XFF forjado no cambia la clave


def test_xff_from_trusted_proxy_rewrites_the_client() -> None:
    """El proxy de confianza sí aporta la IP del cliente original."""
    with TestClient(create_app(), client=("127.0.0.1", 40001)) as client:
        app = cast(FastAPI, client.app)
        app.state.chat_limiter = SlidingWindowLimiter(parse_limits("1/minute"), clock=FakeClock())

        statuses = [
            client.post(
                "/api/chat", json={"message": "hola"}, headers={"X-Forwarded-For": forwarded}
            ).status_code
            for forwarded in ("9.9.9.9", "8.8.8.8", "9.9.9.9")
        ]

    # Cada IP forjada por el proxy de confianza es una clave distinta; la
    # tercera petición repite la primera y por eso cae en el límite.
    assert statuses == [503, 503, 429]

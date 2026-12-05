"""Aplicación FastAPI de CV Web (factory + lifespan)."""

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.trustedhost import TrustedHostMiddleware
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.core.config import get_settings
from app.core.latency import LATENCY
from app.core.logging import setup_logging
from app.core.ratelimit import (
    DailyBudget,
    DailyBudgetExceeded,
    RateLimitExceeded,
    SlidingWindowLimiter,
    parse_limits,
)
from app.core.security import (
    BodySizeLimitMiddleware,
    RequestIdMiddleware,
    SecurityHeadersMiddleware,
)
from app.features.chat.router import router as chat_router
from app.features.contact.router import router as contact_router
from app.features.contact.service import ContactService
from app.features.feedback.router import router as feedback_router
from app.features.feedback.service import FeedbackService
from app.features.feedback.store import FeedbackStore
from app.features.health.router import router as health_router
from app.llm.base import Message
from app.llm.factory import build_providers
from app.llm.health import HealthMonitor, MonitorConfig
from app.llm.router import LLMRouter
from app.rag.embeddings import OllamaEmbedder
from app.rag.prompts import PromptBuilder
from app.rag.retriever import ChatRetriever, Retriever
from app.rag.store import ChromaStore, StoreConfigMismatch

logger = logging.getLogger("cvweb")


async def _warmup(router: LLMRouter) -> None:
    """Precalienta el modelo y deja una muestra real de latencia.

    Best-effort: si no hay proveedores (o están caídos) no pasa nada, pero en
    cuanto uno responde la web tiene p50/p95 reales que mostrar.
    """
    try:
        routed = await router.stream(
            [Message(role="user", content="ping")], temperature=0.2, max_tokens=1
        )
        async for _ in routed:
            break
        await routed.aclose()
        if routed.meta.first_token_ms is not None:
            LATENCY.record(routed.meta.first_token_ms)
        logger.info(
            "llm_warmup_done",
            extra={"provider": routed.meta.provider, "first_token_ms": routed.meta.first_token_ms},
        )
    except Exception:
        logger.info("llm_warmup_skipped")


# Códigos legibles por máquina para errores HTTP de la API (envelope uniforme).
_ERROR_CODES: dict[int, str] = {
    400: "bad_request",
    401: "unauthorized",
    403: "forbidden",
    405: "method_not_allowed",
    413: "payload_too_large",
    415: "unsupported_media_type",
    422: "validation_error",
    429: "rate_limited",
    503: "service_unavailable",
}


async def _rate_limit_handler(_: Request, exc: Exception) -> JSONResponse:
    retry_after = exc.retry_after_s if isinstance(exc, RateLimitExceeded) else 60
    return JSONResponse(
        status_code=429,
        content={"code": "rate_limited", "retry_after_s": retry_after},
        headers={"Retry-After": str(retry_after)},
    )


async def _daily_budget_handler(_: Request, __: Exception) -> JSONResponse:
    return JSONResponse(status_code=429, content={"code": "daily_budget_exhausted"})


async def _http_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    if isinstance(exc, StarletteHTTPException):
        if exc.status_code == 404:
            return JSONResponse(status_code=404, content={"code": "not_found"})
        # Envelope uniforme: `code` legible por máquina + `detail` original.
        # El frontend solo lee `code`; `detail` se conserva para depuración.
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "code": _ERROR_CODES.get(exc.status_code, f"http_{exc.status_code}"),
                "detail": exc.detail,
            },
            headers=exc.headers,
        )
    return JSONResponse(status_code=500, content={"code": "internal"})


async def _unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    logger.error("unhandled_error: %s", type(exc).__name__)
    return JSONResponse(status_code=500, content={"code": "internal"})


async def _validation_error_handler(_: Request, exc: Exception) -> JSONResponse:
    """422 de pydantic con el mismo envelope que el resto de errores HTTP.

    Sin el handler, FastAPI devuelve `{"detail": [...]}` y el frontend (que solo
    lee `code`) vería `http_422`. Se sanitiza a `loc`/`msg`/`type`: ni el input
    reflejado ni `ctx` interno del validador salen al cliente.
    """
    if not isinstance(exc, RequestValidationError):
        return JSONResponse(status_code=500, content={"code": "internal"})
    errors = [
        {
            "loc": [str(part) for part in error.get("loc", ())],
            "msg": str(error.get("msg", "")),
            "type": str(error.get("type", "")),
        }
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"code": "validation_error", "detail": errors})


def create_app() -> FastAPI:
    settings = get_settings()
    setup_logging("INFO")

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        missing = settings.missing_required()
        if missing:
            message = "Faltan variables obligatorias: " + ", ".join(missing)
            if settings.is_production:
                raise RuntimeError(message)
            logger.warning("%s (en desarrollo se deshabilitan los servicios afectados)", message)

        providers = build_providers(settings)
        if settings.app_env == "test":
            from app.testing import FakeProvider

            providers = [FakeProvider(), *providers]
        if not providers:
            logger.warning("Sin proveedores LLM configurados; el chat responderá 503")
        monitor = HealthMonitor(
            providers,
            config=MonitorConfig(
                ttl_s=settings.llm_health_ttl_s,
                health_timeout_s=max(settings.llm_connect_timeout_s * 2, 2.0),
            ),
        )
        llm_router = LLMRouter(
            providers,
            monitor,
            first_token_timeout_s=settings.llm_first_token_timeout_s,
            max_concurrency=settings.llm_max_concurrency,
        )
        await monitor.start()

        prompt_builder = PromptBuilder()
        embedder: OllamaEmbedder | None = None
        store: ChromaStore | None = None
        retriever: ChatRetriever | None = None
        if settings.app_env == "test":
            from app.testing import TestRetriever

            retriever = TestRetriever()
        elif settings.embed_url:
            try:
                store = ChromaStore(
                    settings.chroma_path,
                    embed_model=settings.embed_model,
                    read_only=True,
                )
                embedder = OllamaEmbedder(settings.embed_url, settings.embed_model)
                retriever = Retriever(
                    embedder,
                    store,
                    top_k=settings.rag_top_k,
                    min_score=settings.rag_min_score,
                    corpus_prefix=settings.rag_context_prefix,
                )
            except StoreConfigMismatch as exc:
                logger.error("Índice incompatible; asistente deshabilitado: %s", exc)

        app.state.prompt_builder = prompt_builder
        app.state.retriever = retriever
        app.state.embedder = embedder
        app.state.store = store

        app.state.chat_limiter = SlidingWindowLimiter(parse_limits(settings.rate_limit_chat))
        app.state.contact_limiter = SlidingWindowLimiter(parse_limits(settings.rate_limit_contact))
        app.state.feedback_limiter = SlidingWindowLimiter(
            parse_limits(settings.rate_limit_feedback)
        )
        app.state.chat_budget = DailyBudget(settings.daily_chat_budget)
        app.state.contact_budget = DailyBudget(settings.daily_contact_budget)

        app.state.contact_service = ContactService(settings)
        app.state.feedback_service = FeedbackService(
            FeedbackStore(Path(settings.data_path) / "feedback.db")
        )
        app.state.health_monitor = monitor
        app.state.llm_router = llm_router

        # Latencia persistente + precalentado: la web muestra p50/p95 reales
        # nada más arrancar (no se queda en «recopilando métricas»).
        # Sin DATA_PATH (tests) se queda en memoria y no toca disco.
        if settings.data_path:
            LATENCY.set_persist_path(Path(settings.data_path) / "latency.json")
        if settings.app_env != "test" and providers:
            app.state.warmup_task = asyncio.create_task(_warmup(llm_router))
        else:
            app.state.warmup_task = None

        try:
            yield
        finally:
            warmup_task = getattr(app.state, "warmup_task", None)
            if warmup_task is not None:
                warmup_task.cancel()
            await monitor.stop()
            for provider in providers:
                await provider.aclose()
            if embedder is not None:
                await embedder.aclose()

    app = FastAPI(
        title="CV Web API",
        version="0.1.0",
        lifespan=lifespan,
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None if settings.is_production else "/redoc",
        openapi_url=None if settings.is_production else "/openapi.json",
    )

    # IP real del cliente SOLO si el peer inmediato es un proxy de confianza
    # (TRUSTED_PROXY_IPS). Sin esto, quien alcance el puerto podría forjar
    # `X-Forwarded-For` y saltarse el rate-limit por IP. Va en la app (y no
    # solo en los flags de uvicorn) para valer igual en local, systemd y Docker.
    app.add_middleware(ProxyHeadersMiddleware, trusted_hosts=settings.trusted_proxy_ips)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        # Sin cookies ni auth por sesión: credenciales CORS solo abrirían la
        # puerta a CSRF si algún día se añadieran sin revisarlo.
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    hosts = [host.strip() for host in settings.allowed_hosts.split(",") if host.strip()]
    if hosts:
        app.add_middleware(TrustedHostMiddleware, allowed_hosts=hosts)
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(RequestIdMiddleware)
    app.add_middleware(BodySizeLimitMiddleware, max_bytes=settings.max_body_bytes)
    app.add_exception_handler(RateLimitExceeded, _rate_limit_handler)
    app.add_exception_handler(DailyBudgetExceeded, _daily_budget_handler)
    app.add_exception_handler(StarletteHTTPException, _http_exception_handler)
    app.add_exception_handler(RequestValidationError, _validation_error_handler)
    app.add_exception_handler(Exception, _unhandled_exception_handler)

    app.include_router(health_router)
    app.include_router(chat_router)
    app.include_router(contact_router)
    app.include_router(feedback_router)

    # Estáticos del frontend (monolito, Opción A). El mount va después de los routers.
    dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True), name="static")

    return app


app = create_app()

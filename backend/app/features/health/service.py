"""Cálculo del estado público del servicio (T2.6)."""

from typing import Literal, TypedDict

from app.llm.health import ProviderState, ProviderStatus


class ProviderPublic(TypedDict):
    name: str
    state: str


class LlmStatus(TypedDict, total=False):
    llm: Literal["online", "degraded", "offline"]
    tier: Literal["gpu", "cpu"]
    # Latencia al primer token (p50/p95) de las ultimas 24 h; None si aun no
    # hay muestras. Se rellena en el endpoint /api/status.
    p50_ms: float | None
    p95_ms: float | None
    samples: int
    # Estado por proveedor (solo nombre y estado: sin IPs ni modelos internos).
    providers: list[ProviderPublic]


def _is_failing(status: ProviderStatus) -> bool:
    """Fallo pendiente: abajo o con un fallo sin compensar (histéresis)."""
    return status.state is ProviderState.DOWN or status.consecutive_failures > 0


def public_providers(statuses: list[ProviderStatus]) -> list[ProviderPublic]:
    """Estado por proveedor para el público.

    La histéresis puede mantener `UP` con fallos pendientes (un fallo aislado no
    degrada al instante); para el visitante eso es «degradado», no «activo».
    """
    providers: list[ProviderPublic] = []
    for status in statuses:
        state = status.state.value
        if status.state is ProviderState.UP and status.consecutive_failures > 0:
            state = ProviderState.DEGRADED.value
        providers.append({"name": status.name, "state": state})
    return providers


def llm_status(statuses: list[ProviderStatus]) -> LlmStatus:
    states = {status.state for status in statuses}
    checked = [status for status in statuses if status.last_check_s is not None]
    # Si todas las comprobaciones hechas fallan, no se puede decir «online»
    # aunque la histéresis mantenga algún proveedor en UP (arranque en frío).
    all_failing = bool(checked) and all(_is_failing(status) for status in checked)

    llm: Literal["online", "degraded", "offline"]
    if ProviderState.UP in states and not all_failing:
        llm = "online"
    elif ProviderState.DEGRADED in states or ProviderState.UP in states:
        llm = "degraded"
    else:
        llm = "offline"

    tower = next((status for status in statuses if status.name == "tower"), None)
    # «gpu» solo con la torre arriba Y sin fallos pendientes: ni la foto
    # inicial ni un fallo aislado mienten sobre el proveedor que sirve.
    tier: Literal["gpu", "cpu"] = (
        "gpu"
        if tower is not None and tower.state is ProviderState.UP and tower.consecutive_failures == 0
        else "cpu"
    )
    return {"llm": llm, "tier": tier}

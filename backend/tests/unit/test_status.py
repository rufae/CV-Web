"""Tests del estado público del servicio (T2.6)."""

from app.features.health.service import llm_status, public_providers
from app.llm.health import ProviderState, ProviderStatus


def _status(name: str, state: ProviderState) -> ProviderStatus:
    return ProviderStatus(name=name, state=state)


def test_offline_without_providers() -> None:
    assert llm_status([]) == {"llm": "offline", "tier": "cpu"}


def test_online_when_any_provider_is_up() -> None:
    result = llm_status([_status("tower", ProviderState.DOWN), _status("dell", ProviderState.UP)])

    assert result == {"llm": "online", "tier": "cpu"}


def test_degraded_when_only_degraded_providers() -> None:
    result = llm_status([_status("tower", ProviderState.DEGRADED)])

    assert result == {"llm": "degraded", "tier": "cpu"}


def test_tier_is_gpu_only_when_tower_is_up() -> None:
    result = llm_status(
        [_status("tower", ProviderState.UP), _status("dell", ProviderState.DEGRADED)]
    )

    assert result == {"llm": "online", "tier": "gpu"}


def test_public_provider_is_degraded_with_pending_failures() -> None:
    # Histéresis: un fallo aislado no baja el estado interno, pero el público
    # no debe mostrar «activo» con fallos pendientes.
    tower = _status("tower", ProviderState.UP)
    tower.consecutive_failures = 1

    assert public_providers([tower, _status("dell", ProviderState.UP)]) == [
        {"name": "tower", "state": "degraded"},
        {"name": "dell", "state": "up"},
    ]


def test_public_provider_keeps_down_and_degraded() -> None:
    statuses = [
        _status("tower", ProviderState.DOWN),
        _status("dell", ProviderState.DEGRADED),
    ]

    assert public_providers(statuses) == [
        {"name": "tower", "state": "down"},
        {"name": "dell", "state": "degraded"},
    ]

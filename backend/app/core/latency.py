"""Latencia del primer token (p50/p95 de las últimas 24 h) para el estado en vivo.

El histograma de Prometheus (`CHAT_FIRST_TOKEN`) ya registra cada muestra, pero
calcular cuantiles exactos desde sus buckets es aproximado. Aquí se guardan las
muestras (una por respuesta) y se calculan percentiles exactos; el proceso corre
con un único worker, así que el estado es consistente.

Las muestras se persisten en `latency.json` (dentro de `DATA_PATH`) para que un
reinicio no borre el historial: la web no vuelve a quedarse en
«recopilando métricas» tras cada despliegue.
"""

import json
import os
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

WINDOW_S = 24 * 3600


@dataclass(frozen=True)
class LatencyStats:
    samples: int
    p50_ms: float | None
    p95_ms: float | None


def _percentil(ordenados: list[float], q: float) -> float:
    if not ordenados:
        return 0.0
    indice = min(len(ordenados) - 1, max(0, round(q * (len(ordenados) - 1))))
    return ordenados[indice]


class LatencyTracker:
    """Muestras de primer token de las últimas `window_s` segundos.

    Con `persist_path` las muestras sobreviven a reinicios del proceso.
    """

    def __init__(
        self,
        window_s: float = WINDOW_S,
        clock: Callable[[], float] = time.time,
        persist_path: Path | None = None,
    ) -> None:
        self._muestras: deque[tuple[float, float]] = deque()
        self._window_s = window_s
        self._clock = clock
        self._persist_path: Path | None = None
        self.set_persist_path(persist_path)

    def set_persist_path(self, path: Path | None) -> None:
        """Habilita la persistencia y carga el historial previo de la ventana."""
        self._persist_path = path
        if path is not None:
            self._load()

    def record(self, first_token_ms: float) -> None:
        if first_token_ms is None or first_token_ms < 0:
            return
        self._purge()
        self._muestras.append((self._clock(), float(first_token_ms)))
        self._save()

    def stats(self) -> LatencyStats:
        self._purge()
        if not self._muestras:
            return LatencyStats(0, None, None)
        valores = sorted(valor for _, valor in self._muestras)
        return LatencyStats(
            samples=len(valores),
            p50_ms=round(_percentil(valores, 0.50), 1),
            p95_ms=round(_percentil(valores, 0.95), 1),
        )

    def reset(self) -> None:
        self._muestras.clear()
        self._save()

    def _purge(self) -> None:
        limite = self._clock() - self._window_s
        while self._muestras and self._muestras[0][0] < limite:
            self._muestras.popleft()

    def _load(self) -> None:
        if self._persist_path is None or not self._persist_path.is_file():
            return
        try:
            data = json.loads(self._persist_path.read_text(encoding="utf-8"))
            muestras = data.get("samples", []) if isinstance(data, dict) else []
            limite = self._clock() - self._window_s
            for par in muestras:
                if isinstance(par, list) and len(par) == 2:
                    ts, ms = float(par[0]), float(par[1])
                    if ts >= limite and ms >= 0:
                        self._muestras.append((ts, ms))
        except (OSError, ValueError, TypeError):
            # historial corrupto: se empieza de cero
            self._muestras.clear()

    def _save(self) -> None:
        if self._persist_path is None:
            return
        payload = json.dumps(
            {"window_s": self._window_s, "samples": [[ts, ms] for ts, ms in self._muestras]},
            separators=(",", ":"),
        )
        tmp = self._persist_path.with_suffix(".json.tmp")
        try:
            self._persist_path.parent.mkdir(parents=True, exist_ok=True)
            tmp.write_text(payload, encoding="utf-8")
            os.replace(tmp, self._persist_path)
        except OSError:
            # sin disco (o read-only): las métricas siguen viviendo en memoria
            pass


LATENCY = LatencyTracker()

import { useSyncExternalStore } from 'react';

import {
  getJourney,
  subscribeJourney,
  type JourneyStage,
} from '@/experience/chat-journey';
import { useI18n } from '@/shared/lib/i18n';

/**
 * Mini-trazador del recorrido DENTRO del chat (Bloque 3 · ronda 4).
 *
 * Mientras la consulta vuela por el pipeline en 3D, el chat muestra los
 * mismos cuatro pasos: quién habla ahora, qué ya pasó y dónde se cortó.
 * Es la pieza que hace legible el recorrido cuando el chat se abre desde
 * OTRA escena (no hay que devolver la cámara ni el scroll: el trazador
 * flota junto al chat y al cerrar no se pierde nada).
 *
 * Con `prefers-reduced-motion` o en la versión simple el mismo componente
 * sirve como lista de pasos estática (sin canvas no hay vuelo que ver).
 *
 * Se suscribe al módulo `chat-journey` con `useSyncExternalStore`: el chat
 * no re-renderiza por fotograma, solo cuando cambia la etapa.
 */

const STEPS = ['retrieval', 'guards', 'router', 'response'] as const;
type Step = (typeof STEPS)[number];
type StepState = 'pending' | 'active' | 'done' | 'danger';

function stateFor(step: Step, stage: JourneyStage, reached: number): StepState | null {
  const index = STEPS.indexOf(step);
  switch (stage) {
    case 'idle':
      return null;
    case 'refused':
      // El recorrido se corta EN guardarraíles (índice 1).
      if (index < 1) return 'done';
      if (index === 1) return 'danger';
      return 'pending';
    case 'error':
      if (index < reached) return 'done';
      if (index === reached) return 'danger';
      return 'pending';
    case 'done':
      return 'done';
    default: {
      const current = STEPS.indexOf(stage as Step);
      if (index < current) return 'done';
      if (index === current) return 'active';
      return 'pending';
    }
  }
}

export function Journey() {
  const { t } = useI18n();
  // Snapshot primitivo: el módulo es mutable, React necesita valor estable.
  const snapshot = useSyncExternalStore(
    subscribeJourney,
    () => {
      const state = getJourney();
      return `${state.stage}:${state.reached}`;
    },
    () => 'idle:0',
  );
  const [stage, reachedText] = snapshot.split(':');
  const reached = Number(reachedText ?? 0);
  if (stage === 'idle') return null;

  const labels: Record<Step, string> = {
    retrieval: t.aiLab.pipelineNodes.retrieval,
    guards: t.aiLab.pipelineNodes.guards,
    router: t.aiLab.pipelineNodes.router,
    response: t.aiLab.pipelineNodes.response,
  };

  return (
    <ol
      aria-label={t.chat.journey}
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border/60 px-4 py-2.5"
    >
      {STEPS.map((step) => {
        const state = stateFor(step, stage as JourneyStage, reached);
        if (state === null) return null;
        return (
          <li
            key={step}
            data-state={state}
            aria-current={state === 'active' ? 'step' : undefined}
            className="journey-step flex items-center gap-1.5 text-xs"
          >
            <span aria-hidden="true" className="journey-dot" />
            <span className="journey-label">{labels[step]}</span>
          </li>
        );
      })}
    </ol>
  );
}

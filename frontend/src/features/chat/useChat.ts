import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import { streamChat } from '@/shared/api/chatStream';
import { ApiError } from '@/shared/api/client';
import type { ErrorData, ServerEvent } from '@/shared/api/types';
import type { Lang } from '@/content/types';
import {
  journeyDone,
  journeyError,
  journeyMeta,
  journeyRefused,
  journeyReset,
  journeySend,
  journeySources,
  journeyToken,
} from '@/experience/chat-journey';
import { useExperience } from '@/experience/store';

import {
  buildHistory,
  chatReducer,
  initialChatState,
  type ChatAction,
  type ChatState,
} from './chatReducer';
import { chatPersistence } from './persistence';

function mapEvent(event: ServerEvent): ChatAction | null {
  switch (event.event) {
    case 'meta':
      return {
        type: 'meta',
        messageId: event.data.message_id,
        promptVersion: event.data.prompt_version,
        tier: event.data.tier,
      };
    case 'sources':
      return { type: 'sources', sources: event.data.sources };
    case 'token':
      return { type: 'token', text: event.data.t };
    case 'refusal':
      return { type: 'refusal', message: event.data.message, reason: event.data.reason };
    case 'done':
      return {
        type: 'done',
        firstTokenMs: event.data.first_token_ms,
        totalMs: event.data.total_ms,
      };
    case 'error':
      return { type: 'error', error: event.data };
    default:
      return null;
  }
}

export interface UseChat {
  state: ChatState;
  /** La petición supera el presupuesto de respuesta (72 s) sin primer token. */
  stalled: boolean;
  /** Sin primer token a los 10 s: "cargando el modelo…". */
  slow: boolean;
  send: (text: string) => Promise<void>;
  stop: () => void;
  retry: () => Promise<void>;
  reset: () => void;
}

export interface UseChatOptions {
  persist?: boolean;
}

/**
 * `crypto.randomUUID` solo existe en contextos seguros (HTTPS o localhost).
 * La web puede servirse por HTTP en la red local (p. ej. http://cv-web.home),
 * así que se usa un fallback para que el chat funcione igual.
 */
export function newMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function useChat(lang: Lang = 'es', options: UseChatOptions = {}): UseChat {
  const persist = options.persist !== false;
  const [state, dispatch] = useReducer(chatReducer, initialChatState, (initial): ChatState => ({
    ...initial,
    messages: persist ? chatPersistence.load() : [],
  }));
  const stateRef = useRef(state);
  const abortRef = useRef<AbortController | null>(null);
  const firstTokenRef = useRef(false);
  const bufferRef = useRef('');
  const frameRef = useRef<number | null>(null);
  const lastPromptRef = useRef<string | null>(null);
  const [stalled, setStalled] = useState(false);
  const [slow, setSlow] = useState(false);
  // Las fuentes del turno iluminan la nube mientras dura la respuesta y se
  // atenúan después (Bloque 3): el temporizador vive aquí, no en el 3D.
  const sourcesTimer = useRef(0);
  const slowTimer = useRef(0);

  const lightSourcesFor = useCallback((ms: number) => {
    window.clearTimeout(sourcesTimer.current);
    sourcesTimer.current = window.setTimeout(() => {
      useExperience.setState({ sources: [] });
    }, ms);
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(sourcesTimer.current);
      window.clearTimeout(slowTimer.current);
    },
    [],
  );

  stateRef.current = state;

  useEffect(() => {
    if (persist) {
      chatPersistence.save(state.messages);
    }
  }, [persist, state.messages]);

  const flushTokens = useCallback(() => {
    frameRef.current = null;
    if (bufferRef.current !== '') {
      const text = bufferRef.current;
      bufferRef.current = '';
      dispatch({ type: 'token', text });
    }
  }, []);

  const scheduleFlush = useCallback(() => {
    if (frameRef.current !== null) {
      return;
    }
    if (typeof requestAnimationFrame === 'function') {
      frameRef.current = requestAnimationFrame(flushTokens);
    } else {
      frameRef.current = window.setTimeout(flushTokens, 16);
    }
  }, [flushTokens]);

  const run = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (trimmed === '') {
        return;
      }
      lastPromptRef.current = trimmed;
      firstTokenRef.current = false;
      dispatch({
        type: 'send',
        text: trimmed,
        userMessageId: newMessageId(),
        assistantMessageId: newMessageId(),
      });
      // LA CONSULTA SALE HACIA RECUPERACIÓN (recorrido en vivo).
      journeySend();
      window.clearTimeout(sourcesTimer.current);

      const controller = new AbortController();
      abortRef.current = controller;

      // Presupuesto de respuesta: si no llega NADA en 72 s, la UI deja de estar
      // muda y ofrece reintentar (nunca un spinner infinito).
      const stallTimer = window.setTimeout(() => setStalled(true), 72_000);
      // Latencia alta: a los 10 s sin primer token el chat deja de estar mudo.
      window.clearTimeout(slowTimer.current);
      setSlow(false);
      slowTimer.current = window.setTimeout(() => setSlow(true), 10_000);
      const touch = () => {
        window.clearTimeout(stallTimer);
        setStalled(false);
      };

      try {
        await streamChat(
          { message: trimmed, history: buildHistory(stateRef.current.messages), lang },
          {
            signal: controller.signal,
            onEvent: (event) => {
              touch();
              if (event.event === 'token') {
                // Primer token: la consulta llega a RESPUESTA y se apaga el
                // aviso de "cargando el modelo…".
                if (!firstTokenRef.current) {
                  firstTokenRef.current = true;
                  journeyToken();
                  window.clearTimeout(slowTimer.current);
                  setSlow(false);
                }
                bufferRef.current += event.data.t;
                scheduleFlush();
                return;
              }
              flushTokens();
              // Las fuentes del turno iluminan la nube 3D mientras dura la
              // respuesta (y se atenúan después, ver lightSourcesFor).
              if (event.event === 'sources') {
                useExperience.setState({
                  sources: event.data.sources.map((s) => ({ source_key: s.source_key, title: s.title })),
                });
                journeySources();
              }
              if (event.event === 'meta') {
                journeyMeta(event.data.tier);
              }
              if (event.event === 'refusal') {
                journeyRefused();
                lightSourcesFor(1500);
              }
              if (event.event === 'done') {
                journeyDone();
                lightSourcesFor(6000);
              }
              if (event.event === 'error') {
                journeyError();
                window.clearTimeout(slowTimer.current);
                setSlow(false);
              }
              const action = mapEvent(event);
              if (action !== null) {
                dispatch(action);
              }
            },
          },
        );
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          journeyReset();
          dispatch({ type: 'stop' });
        } else {
          journeyError();
          const data: ErrorData =
            error instanceof ApiError
              ? {
                  code: 'provider_unavailable',
                  message: 'El asistente no está disponible ahora mismo.',
                  retry_after_s: error.retryAfter ?? null,
                }
              : {
                  code: 'internal',
                  message: 'Ocurrió un error inesperado. Inténtalo más tarde.',
                  retry_after_s: null,
                };
          dispatch({ type: 'error', error: data });
        }
      } finally {
        touch();
        flushTokens();
        window.clearTimeout(slowTimer.current);
        setSlow(false);
        abortRef.current = null;
      }
    },
    [flushTokens, scheduleFlush, lang, lightSourcesFor],
  );

  const send = useCallback((text: string) => run(text), [run]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: 'stop' });
  }, []);

  const retry = useCallback(async () => {
    // Reintenta limpio: aborta lo que siga vivo y vuelve a lanzar la consulta.
    abortRef.current?.abort();
    if (lastPromptRef.current !== null) {
      await run(lastPromptRef.current);
    }
  }, [run]);

  const reset = useCallback(() => {
    chatPersistence.clear();
    journeyReset();
    useExperience.setState({ sources: [] });
    dispatch({ type: 'reset' });
  }, []);

  return { state, stalled, slow, send, stop, retry, reset };
}

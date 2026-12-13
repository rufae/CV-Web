// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DONE_LINGER_MS,
  GUARDS_DWELL_MS,
  REFUSED_LINGER_MS,
  getJourney,
  isTravelling,
  journeyDone,
  journeyError,
  journeyMeta,
  journeyRefused,
  journeyReset,
  journeySend,
  journeySources,
  journeyToken,
  subscribeJourney,
} from '../chat-journey';

describe('recorrido en vivo de la consulta (chat → pipeline)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    journeyReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('al enviar sale hacia recuperación', () => {
    journeySend();
    expect(getJourney().stage).toBe('retrieval');
    expect(isTravelling()).toBe(true);
  });

  it('con `meta` antes que `sources` (orden real del backend) el router se alcanza igual', () => {
    journeySend();
    journeyMeta('gpu'); // llega primero: solo apunta el proveedor
    expect(getJourney().stage).toBe('retrieval');
    expect(getJourney().provider).toBe('gpu');

    journeySources(); // fuentes → guardarraíles
    expect(getJourney().stage).toBe('guards');
    expect(getJourney().sourcesSeen).toBe(true);

    vi.advanceTimersByTime(GUARDS_DWELL_MS); // dwell de evaluación
    expect(getJourney().stage).toBe('router');
  });

  it('el primer token lleva a respuesta', () => {
    journeySend();
    journeyMeta('cpu');
    journeySources();
    vi.advanceTimersByTime(GUARDS_DWELL_MS);
    journeyToken();
    expect(getJourney().stage).toBe('response');
    expect(getJourney().provider).toBe('cpu');
  });

  it('nunca retrocede: un `sources` tardío no baja de router', () => {
    journeySend();
    journeyMeta('gpu');
    journeySources();
    vi.advanceTimersByTime(GUARDS_DWELL_MS);
    journeyToken();
    journeySources();
    expect(getJourney().stage).toBe('response');
  });

  it('el rechazo corta en guardarraíles con peligro y se apaga solo', () => {
    journeySend();
    journeyMeta('gpu');
    journeySources();
    journeyRefused();
    expect(getJourney().stage).toBe('refused');
    vi.advanceTimersByTime(GUARDS_DWELL_MS + 10);
    expect(getJourney().stage).toBe('refused'); // el dwell no lo reanuda
    vi.advanceTimersByTime(REFUSED_LINGER_MS);
    expect(getJourney().stage).toBe('idle');
  });

  it('el error corta y vuelve a la calma; el done también', () => {
    journeySend();
    journeyError();
    expect(getJourney().stage).toBe('error');
    vi.advanceTimersByTime(DONE_LINGER_MS + 10);
    expect(getJourney().stage).toBe('idle');

    journeySend();
    journeyDone();
    expect(getJourney().stage).toBe('done');
    expect(isTravelling()).toBe(false); // regresa al scroll
    vi.advanceTimersByTime(DONE_LINGER_MS + 10);
    expect(getJourney().stage).toBe('idle');
  });

  it('el rechazo no es "viajando" para la posición, pero sí el estado de peligro', () => {
    journeySend();
    journeyRefused();
    expect(isTravelling()).toBe(true); // la consulta queda cortada en el nodo
    journeyDone(); // el `done` posterior NO pisa el corte
    expect(getJourney().stage).toBe('refused');
    vi.advanceTimersByTime(REFUSED_LINGER_MS + 10);
    expect(getJourney().stage).toBe('idle');
    expect(isTravelling()).toBe(false);
  });

  it('suscripción: los listeners ven cada cambio y se dan de baja', () => {
    const seen: string[] = [];
    const off = subscribeJourney(() => seen.push(getJourney().stage));
    journeySend();
    journeySources();
    off();
    journeyDone();
    expect(seen).toEqual(['retrieval', 'guards']);
  });

  it('reached solo avanza (para pintar el trazador del chat)', () => {
    journeySend();
    journeyMeta('gpu');
    journeySources();
    expect(getJourney().reached).toBe(1);
    vi.advanceTimersByTime(GUARDS_DWELL_MS);
    expect(getJourney().reached).toBe(2);
    journeyToken();
    expect(getJourney().reached).toBe(3);
    journeyReset();
    expect(getJourney().reached).toBe(0);
  });
});

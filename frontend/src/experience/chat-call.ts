/**
 * Micro-momento del CTA "Hablar con Rafita" (Bloque 4 · ronda 4).
 *
 * Sin dependencias (lo lee el chunk 3D y lo escribe el DOM): al pulsar el
 * CTA la consulta abandona el scroll, vuela hacia el chat y el panel abre
 * con el foco en el campo de entrada. La llamada caduca sola (2,2 s) para
 * que la consulta vuelva a su sitio del scroll sin gestos extra.
 */

/** Duración del vuelo hacia el chat (ms). */
export const CHAT_CALL_MS = 2200;

export const chatCall = {
  /** `performance.now()` hasta el que la consulta vuela hacia el chat. */
  until: 0,
  /** El panel debe llevar el foco al campo de entrada al abrirse. */
  focusRequested: false,
};

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** El CTA (u otro disparador) pidió que la consulta vaya hacia el chat. */
export function callChat(): void {
  chatCall.until = now() + CHAT_CALL_MS;
  chatCall.focusRequested = true;
}

/** ¿Sigue vigente el vuelo? */
export function chatCallActive(at: number = now()): boolean {
  return at < chatCall.until;
}

/** Consumo único del foco (solo lo pide quien abre el chat). */
export function consumeChatFocus(): boolean {
  const requested = chatCall.focusRequested;
  chatCall.focusRequested = false;
  return requested;
}

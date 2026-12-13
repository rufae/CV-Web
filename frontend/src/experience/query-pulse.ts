/**
 * Pulso de "Respuesta" de la consulta, sin dependencias.
 *
 * Vive aparte de `query-state.ts` a propósito: la escena de contacto (bundle
 * inicial) solo necesita disparar el pulso, y `query-state` importa three.
 * Importarlo desde el contacto metía three.js entero en el bundle inicial
 * (medido: 107 → 213 kB gzip, por encima del presupuesto de 155). El lado 3D
 * (Query) consume el valor en su frame.
 */
export const queryPulse = { value: 0 };

/** Dispara el pulso de "Respuesta" (se apaga solo en Query). */
export function pulseQuery(): void {
  queryPulse.value = 1;
}

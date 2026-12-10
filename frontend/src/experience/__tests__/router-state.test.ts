import { describe, expect, it } from 'vitest';

import { routerView } from '../router-state';

describe('routerView — un único estado principal', () => {
  it('sin ningún nodo responde → offline, sin filas', () => {
    const view = routerView('down', undefined, undefined);
    expect(view.offline).toBe(true);
    expect(view.serving).toBeNull();
    expect(view.rows).toHaveLength(0);
  });

  it('ambos en línea → atiende SOLO el del tier (nunca dos "atendiendo")', () => {
    const gpu = routerView('up', 'up', 'gpu');
    expect(gpu.serving).toBe('tower');
    expect(gpu.rows.filter((r) => r.serving)).toHaveLength(1);

    const cpu = routerView('up', 'up', 'cpu');
    expect(cpu.serving).toBe('dell');
    expect(cpu.rows.filter((r) => r.serving)).toHaveLength(1);
  });

  it('si el tier está caído, atiende el otro', () => {
    expect(routerView('down', 'up', 'gpu').serving).toBe('dell');
    expect(routerView('up', 'down', 'cpu').serving).toBe('tower');
  });

  it('un solo nodo en línea → ese atiende; el otro marcado caído', () => {
    const view = routerView('up', 'down', 'gpu');
    expect(view.rows).toEqual([
      { key: 'tower', up: true, serving: true },
      { key: 'dell', up: false, serving: false },
    ]);
  });

  it('degradado cuenta como disponible', () => {
    expect(routerView('degraded', 'down', 'cpu').serving).toBe('tower');
  });
});

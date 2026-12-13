// @vitest-environment jsdom
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  journeyMeta,
  journeyRefused,
  journeyReset,
  journeySend,
  journeySources,
} from '@/experience/chat-journey';
import { initialChatState, type ChatStatus } from '../chatReducer';
import { ChatPanel } from '../ChatPanel';
import { Journey } from '../Journey';

let container: HTMLDivElement;
let root: Root;

function render(element: ReactElement): void {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(element);
  });
}

function steps(): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('.journey-step'));
}

function panel(status: ChatStatus, slow: boolean): ReactElement {
  return (
    <ChatPanel
      mode="floating"
      state={{ ...initialChatState, status }}
      stalled={false}
      slow={slow}
      onClose={() => undefined}
      onSend={async () => undefined}
      onStop={() => undefined}
      onRetry={async () => undefined}
      onReset={() => undefined}
      onFeedback={() => undefined}
    />
  );
}

describe('trazador del recorrido dentro del chat', () => {
  beforeEach(() => {
    journeyReset();
    window.__journeyLog = [];
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it('no se pinta sin recorrido (estado vacío)', () => {
    render(<Journey />);
    expect(steps()).toHaveLength(0);
  });

  it('pinta los cuatro pasos y avanza con los eventos del chat', () => {
    vi.useFakeTimers();
    render(<Journey />);
    act(() => journeySend());
    expect(steps()).toHaveLength(4);
    expect(container.querySelector('[data-state="active"]')?.textContent).toContain('ecuperaci');
    expect(container.querySelectorAll('[data-state="done"]')).toHaveLength(0);

    act(() => journeySources());
    expect(container.querySelector('[data-state="active"]')?.textContent).toContain('uardarra');
    expect(container.querySelectorAll('[data-state="done"]')).toHaveLength(1);

    act(() => journeyMeta('gpu'));
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(container.querySelectorAll('[data-state="done"]')).toHaveLength(2);
    // Un solo paso en curso (aria-current="step").
    expect(container.querySelectorAll('[aria-current="step"]')).toHaveLength(1);
  });

  it('marca solo guardarraíles en peligro cuando el chat rechaza', () => {
    render(<Journey />);
    act(() => journeySend());
    act(() => journeySources());
    act(() => journeyRefused());
    expect(container.querySelectorAll('[data-state="danger"]')).toHaveLength(1);
    expect(container.querySelector('[data-state="danger"]')?.textContent).toContain('uardarra');
    expect(container.querySelectorAll('[data-state="done"]')).toHaveLength(1);
  });

  it('muestra "cargando el modelo…" con latencia alta en curso', () => {
    render(panel('retrieving', true));
    expect(container.textContent).toContain('Cargando el modelo');
  });

  it('no lo muestra cuando ya hay primer token', () => {
    render(panel('streaming', false));
    expect(container.textContent).not.toContain('Cargando el modelo');
  });
});

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';

interface ParsedCount {
  prefix: string;
  target: number;
  decimals: number;
  separator: string;
  suffix: string;
}

/**
 * Parte una cifra con formato («0,983», «100 %», «8/8», «1,2 s») para poder
 * animarla; devuelve `null` cuando el valor no es numérico («—», texto).
 */
export function parseCount(value: string): ParsedCount | null {
  const match = /^([^\d+-]*)(\d+(?:[.,]\d+)?)(.*)$/.exec(value);
  if (match === null) {
    return null;
  }
  const [, prefix, num, suffix] = match;
  const separator = num.includes(',') ? ',' : '.';
  const decimals =
    separator !== '.' && num.includes(separator) ? num.slice(num.indexOf(separator) + 1).length : 0;
  const target = Number(num.replace(',', '.'));
  if (!Number.isFinite(target)) {
    return null;
  }
  return { prefix, target, decimals, separator, suffix };
}

function formatCount(parsed: ParsedCount, value: number): string {
  let text = value.toFixed(parsed.decimals);
  if (parsed.decimals > 0 && parsed.separator === ',') {
    text = text.replace('.', ',');
  }
  return `${parsed.prefix}${text}${parsed.suffix}`;
}

interface CountUpResult {
  ref: RefObject<HTMLDivElement | null>;
  display: string;
}

/**
 * Cuenta desde 0 hasta el valor cuando el elemento entra en pantalla (una vez)
 * y re-anima si el valor cambia después (p. ej. la latencia en vivo).
 * Con `prefers-reduced-motion` se muestra el valor final sin animar.
 */
export function useCountUp(value: string): CountUpResult {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const parsed = useMemo(() => parseCount(value), [value]);
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(0);

  useEffect(() => {
    if (parsed === null) {
      setDisplay(value);
      return;
    }
    if (reduce === true) {
      fromRef.current = parsed.target;
      setDisplay(value);
      return;
    }
    if (!inView) {
      // Todavía no se ve: se parte de cero para que el conteo sea visible.
      setDisplay(formatCount(parsed, 0));
      return;
    }
    const from = fromRef.current;
    const to = parsed.target;
    if (from === to) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const duration = 850;
    let frame = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      setDisplay(formatCount(parsed, from + (to - from) * eased));
      if (k < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        fromRef.current = to;
        setDisplay(value);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, parsed, inView, reduce]);

  return { ref, display };
}

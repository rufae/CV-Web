import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

type RevealFrom = 'up' | 'left' | 'right';

interface RevealProps {
  children: ReactNode;
  delay?: number;
  /** Dirección de entrada: por defecto desde abajo; columnas laterales usan left/right. */
  from?: RevealFrom;
  className?: string;
}

const OFFSET: Record<RevealFrom, { x?: number; y?: number }> = {
  up: { y: 14 },
  left: { x: -28 },
  right: { x: 28 },
};

/** Entrada en scroll: opacidad + desplazamiento corto, 400 ms, una sola vez. */
export function Reveal({ children, delay = 0, from = 'up', className }: RevealProps) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce === true ? false : { opacity: 0, ...OFFSET[from] }}
      whileInView={reduce === true ? undefined : { opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

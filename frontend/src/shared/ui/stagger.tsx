import type { ElementType, ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

type StaggerTag = 'div' | 'ul' | 'ol' | 'li';

const TAGS: Record<StaggerTag, ElementType> = {
  div: motion.div,
  ul: motion.ul,
  ol: motion.ol,
  li: motion.li,
};

const EASE = [0.2, 0.7, 0.1, 1] as const;

interface StaggerProps {
  children: ReactNode;
  /** Etiqueta HTML del contenedor (respeta la semántica de la lista). */
  as?: StaggerTag;
  /** Retardo del primer hijo, en segundos. */
  delay?: number;
  className?: string;
}

/**
 * Contenedor de lista que entra escalonada al llegar a la pantalla: los hijos
 * aparecen uno tras otro (`staggerChildren`) en una sola pasada de scroll.
 * Con `prefers-reduced-motion` no se anima nada.
 */
export function Stagger({ children, as = 'div', delay = 0, className }: StaggerProps) {
  const reduce = useReducedMotion();
  const Tag = TAGS[as];
  return (
    <Tag
      className={className}
      initial={reduce === true ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, amount: 0.25 }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: 0.06, delayChildren: delay } },
      }}
    >
      {children}
    </Tag>
  );
}

interface StaggerItemProps {
  children: ReactNode;
  as?: StaggerTag;
  className?: string;
}

/** Hijo de un <Stagger>: opacidad + desplazamiento corto (8 px). */
export function StaggerItem({ children, as = 'div', className }: StaggerItemProps) {
  const reduce = useReducedMotion();
  const Tag = TAGS[as];
  return (
    <Tag
      className={className}
      variants={
        reduce === true
          ? undefined
          : {
              hidden: { opacity: 0, y: 8 },
              show: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.35, ease: EASE },
              },
            }
      }
    >
      {children}
    </Tag>
  );
}

import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useFocusTrap } from '@/shared/lib/useFocusTrap';

import { scroll } from '../scroll';

/**
 * Comportamiento compartido de todos los paneles: foco atrapado, Escape,
 * bloqueo de scroll de fondo (Lenis + body) mientras están abiertos.
 */
function usePanel(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, open);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    scroll.lenis?.stop();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      scroll.lenis?.start();
    };
  }, [open, onClose]);

  return ref;
}

interface PanelShellProps {
  open: boolean;
  onClose: () => void;
  label: string;
  className?: string;
  children: ReactNode;
}

/**
 * Panel lateral inmersivo: portal a <body> (para quedar POR ENCIMA del nav),
 * backdrop que cierra al hacer clic (no hace falta Escape), y
 * `data-lenis-prevent` para que la rueda scrollee el panel (Lenis no lo
 * intercepta).
 */
export function PanelShell({ open, onClose, label, className = '', children }: PanelShellProps) {
  const ref = usePanel(open, onClose);

  if (!open) return null;

  return createPortal(
    <>
      {/* Backdrop: clic para cerrar (además de Escape y la X). */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-[45] bg-black/50 backdrop-blur-[2px]"
      />
      <aside
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        data-lenis-prevent
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border bg-surface/95 backdrop-blur-xl ${className}`}
      >
        {children}
      </aside>
    </>,
    document.body,
  );
}

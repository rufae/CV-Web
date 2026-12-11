import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Sección-escena: encuadre común + beat de entrada escalonado.
 *
 * El contenido se revela con retardo por grupos (`Reveal`, máx. 3 en
 * movimiento) cuando la sección entra en pantalla. En modo estático y con
 * `prefers-reduced-motion` el CSS deja todo visible desde el principio.
 */
export function SceneSection({
  id,
  children,
  className = 'flex min-h-[110vh] items-center',
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (el === null) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={ref} id={id} data-shown={shown ? 'true' : 'false'} className={className}>
      {children}
    </section>
  );
}

/** Grupo de entrada con retardo (beat): order 0 entra primero, 2 al final. */
export function Reveal({ order = 0, className = '', children }: { order?: number; className?: string; children: ReactNode }) {
  return <div className={`reveal reveal-${order} ${className}`}>{children}</div>;
}

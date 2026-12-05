import { useCountUp } from '@/shared/lib/use-count-up';

import { cn } from './utils';

interface MetricTileProps {
  value: string;
  label: string;
  note?: string;
  className?: string;
}

/** Tile de métrica: valor mono tabular animado al entrar en pantalla + etiqueta + nota. */
export function MetricTile({ value, label, note, className }: MetricTileProps) {
  const { ref, display } = useCountUp(value);
  // Los valores largos (p. ej. «plan→ejecuta→evalúa») bajan de escala y pueden
  // partir línea para no desbordar la celda en móvil.
  const long = value.length > 9;
  return (
    <div className={cn('rounded-xl border border-border bg-surface p-4', className)}>
      <div
        ref={ref}
        className={cn(
          'tabular font-semibold text-foreground [overflow-wrap:anywhere]',
          long ? 'text-base leading-snug' : 'text-2xl leading-none',
        )}
      >
        {display}
      </div>
      <div className="mt-2 text-[0.8125rem] leading-snug text-muted-foreground">{label}</div>
      {note !== undefined && (
        <div className="mt-1 font-mono text-xs text-muted-foreground">{note}</div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';

import { FACTS } from '@/content/facts';

export interface EvalReport {
  date?: string;
  embed_model?: string;
  top_k?: number;
  min_score?: number;
  cases?: number;
  passed?: boolean;
  gates?: {
    recall_at_k?: number;
    refusal_recall?: number;
    leaks?: number;
  };
  metrics?: {
    recall_at_k?: number;
    mrr?: number;
    hit_rate?: number;
    refusal_recall?: number;
    refusal_precision?: number;
    leaks?: number;
    answerable?: number;
    refusal_cases?: number;
    injection_cases?: number;
    injection_refused?: number;
  };
}

/**
 * Sin informe no hay cifras: el fallback está VACÍO a propósito. Mostrar un
 * valor inventado mientras carga el informe sería publicar una métrica que
 * nadie ha medido; la UI muestra "—" hasta que llegue el dato real.
 */
const FALLBACK: EvalReport = {};

/** Lee el informe de evaluación copiado en build (`/eval-latest.json`). */
export function useEvalReport(): EvalReport {
  const [report, setReport] = useState<EvalReport>(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    fetch('/eval-latest.json')
      .then((response) => (response.ok ? (response.json() as Promise<EvalReport>) : null))
      .then((data) => {
        if (!cancelled && data !== null) {
          setReport(data);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return report;
}

export function formatPercent(value: number | undefined, digits = 1): string {
  if (value === undefined) {
    return '—';
  }
  return `${(value * 100).toFixed(digits).replace('.', ',')} %`;
}

export function formatDecimal(value: number | undefined, digits = 3): string {
  if (value === undefined) {
    return '—';
  }
  return value.toFixed(digits).replace('.', ',');
}

/**
 * Sustituye los placeholders `{{métrica}}` del contenido con los valores del
 * informe de evaluación. Las métricas publicadas NUNCA se escriben a mano:
 * si el informe no trae el dato, se muestra "—".
 */
export function fillReportPlaceholders(text: string, report: EvalReport): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    const metrics = (report.metrics ?? {}) as Record<string, number | undefined>;
    if (key === 'capstone') {
      return FACTS.education?.find((entry) => entry.id === 'master-iia')?.capstone ?? '—';
    }
    if (key === 'cases') {
      return report.cases === undefined ? '—' : String(report.cases);
    }
    const value = metrics[key];
    if (value === undefined) return '—';
    if (key === 'refusal_recall') return formatPercent(value, 0);
    if (key === 'leaks') return String(value);
    return formatDecimal(value);
  });
}

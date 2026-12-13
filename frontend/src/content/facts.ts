import raw from './facts.json';

export interface ExperienceFact {
  company: string;
  role: string;
  period: string;
  location: string;
  type: string;
  description: string;
  responsibilities: string[];
  technologies: string[];
}

export interface EducationFact {
  id: string;
  title: string;
  center: string;
  /** Periodo en texto (la única fuente de fechas de la trayectoria). */
  period: string;
  /** Fecha de entrega del capstone (si aplica). */
  capstone?: string;
}

export interface SkillFact {
  name: string;
}

export interface SkillCategoryFact {
  title: string;
  skills: SkillFact[];
}

/**
 * Campos vivos de `facts.json` (los consume la web o sus tests).
 *
 * El bloque `facts` del vault canónico solo contiene lo que de verdad se lee:
 * `experience` y `education` alimentan la escena Trayectoria y `{{capstone}}`
 * del informe; `skills` es la fuente que vigila la clasificación de la órbita.
 * Perfil, proyectos, certificaciones e idiomas viven en `content/es|en.ts`
 * (y en sus notas del vault): aquí serían una segunda fuente divergente.
 *
 * Los porcentajes de dominio (`level`) se eliminaron: el CV no los publica y
 * nada los renderizaba (datos inventados de la v1).
 */
export interface Facts {
  generated_at: string;
  experience: ExperienceFact[];
  education: EducationFact[];
  skills: SkillCategoryFact[];
}

/** Fuente única de verdad: generada desde el vault público (ADR-0004). */
export const FACTS = raw as Facts;

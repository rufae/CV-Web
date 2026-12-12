import raw from './facts.json';

export interface ProfileFact {
  name: string;
  role: string;
  location: string;
  summary: string;
}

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

export interface ProjectFact {
  name: string;
  description: string;
  technologies: string[];
  url: string;
  type: string;
}

export interface SkillFact {
  name: string;
  level: number;
}

export interface SkillCategoryFact {
  title: string;
  skills: SkillFact[];
}

export interface Facts {
  generated_at: string;
  profile: ProfileFact;
  experience: ExperienceFact[];
  education: EducationFact[];
  projects: ProjectFact[];
  skills: SkillCategoryFact[];
  certifications: string[];
  languages: string[];
}

/** Fuente única de verdad: generada desde el vault público (ADR-0004). */
export const FACTS = raw as Facts;

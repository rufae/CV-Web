import { describe, expect, it } from 'vitest';

import type { Dictionary } from '@/content/dictionary';
import { EN } from '@/content/en';
import { ES } from '@/content/es';
import { FACTS } from '@/content/facts';

/**
 * La órbita del stack clasifica tecnologías en tres niveles (a diario / en
 * proyectos / aprendiendo). facts.json es la fuente de verdad de las skills:
 * este test vigila que la clasificación no la contradiga (el caso real: AWS
 * aparecía como "aprendiendo" aunque facts.json la lista como skill y hay
 * proyectos desplegados en ella).
 */
const norm = (s: string) => s.toLowerCase();

function levels(d: Dictionary) {
  return {
    daily: d.stack.groups.flatMap((g) => g.daily),
    projects: d.stack.groups.flatMap((g) => g.projects),
    learning: d.stack.now.learning,
  };
}

describe('stack: la órbita es coherente con facts.json', () => {
  for (const [lang, d] of [
    ['ES', ES],
    ['EN', EN],
  ] as const) {
    it(`${lang}: ninguna tecnología está en dos niveles a la vez`, () => {
      const { daily, projects, learning } = levels(d);
      const all = [...daily, ...projects, ...learning].map(norm);
      expect(new Set(all).size).toBe(all.length);
    });

    it(`${lang}: AWS es una skill real y no se presenta como "aprendiendo"`, () => {
      const skills = FACTS.skills.flatMap((g) => g.skills.map((s) => norm(s.name)));
      expect(skills).toContain('aws');
      const { daily, projects, learning } = levels(d);
      expect(learning.map(norm)).not.toContain('aws');
      expect([...daily, ...projects].map(norm)).toContain('aws');
    });

    it(`${lang}: LangChain y LangGraph son aptitudes (CV), no "aprendiendo"`, () => {
      const skills = FACTS.skills.flatMap((g) => g.skills.map((s) => norm(s.name)));
      expect(skills).toContain('langchain');
      expect(skills).toContain('langgraph');
      const { daily, projects, learning } = levels(d);
      const used = [...daily, ...projects].map(norm);
      expect(learning.map(norm)).not.toContain('langchain');
      expect(learning.map(norm)).not.toContain('langgraph');
      expect(used).toContain('langchain');
      expect(used).toContain('langgraph');
    });

    it(`${lang}: el stack del CV está clasificado (MongoDB, Scrum, AWS)`, () => {
      const skills = FACTS.skills.flatMap((g) => g.skills.map((s) => norm(s.name)));
      const { daily, projects, learning } = levels(d);
      const used = [...daily, ...projects].map(norm);
      for (const name of ['mongodb', 'scrum', 'aws']) {
        expect(skills, `${name} falta en facts.json`).toContain(name);
        expect(used, `${name} no está clasificado en la órbita`).toContain(name);
        expect(learning.map(norm), `${name} se presenta como aprendizaje`).not.toContain(name);
      }
    });

    it(`${lang}: lo que facts marca como aprendizaje no se muestra como uso diario`, () => {
      const emerging = (FACTS.skills.find((g) => /learning/i.test(g.title))?.skills ?? []).map(
        (s) => norm(s.name),
      );
      for (const tech of levels(d).daily) {
        expect(emerging, `${tech} es diario pero facts lo marca como aprendizaje`).not.toContain(
          norm(tech),
        );
      }
    });

    it(`${lang}: las etiquetas de anillo cubren los tres niveles`, () => {
      expect(d.stack.ringLabels).toHaveLength(3);
      expect(new Set(d.stack.ringLabels).size).toBe(3);
      if (lang === 'ES') {
        expect(d.stack.ringLabels.map(norm)).toEqual(['a diario', 'en proyectos', 'aprendiendo']);
      }
      // El núcleo es corto: debe caber en el círculo central.
      expect(d.stack.core.length).toBeLessThanOrEqual(3);
    });

    it(`${lang}: la órbita etiqueta como máximo 12 nodos y sin repetir`, () => {
      // Mismo recorte que StackScene (shortNames: ≤16 caracteres, 5/4/3).
      const short = (items: string[], count: number) =>
        items.filter((name) => name.length <= 16).slice(0, count);
      const { daily, projects, learning } = levels(d);
      const orbit = [
        ...short(daily, 5),
        ...short(projects, 4),
        ...short(learning, 3),
      ].map(norm);
      expect(orbit).toHaveLength(12);
      expect(new Set(orbit).size).toBe(12);
    });
  }
});

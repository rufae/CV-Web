import { ArrowUpRight, Github } from 'lucide-react';

import { useI18n } from '@/shared/lib/i18n';
import { Reveal } from '@/shared/ui/reveal';
import { Section, SectionHeader } from '@/shared/ui/section';

import { CaseStudyCard } from './CaseStudyCard';

export function Projects() {
  const { t } = useI18n();
  const [featured, ...rest] = t.projects.items;

  return (
    <Section id="projects">
      <Reveal>
        <SectionHeader
          eyebrow={t.projects.eyebrow}
          title={t.projects.title}
          lead={t.projects.lead}
        />
      </Reveal>

      <Reveal>
        <CaseStudyCard study={featured} featured />
      </Reveal>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {rest.map((study, index) => (
          <Reveal key={study.id} delay={Math.min(index, 3) * 0.06}>
            <CaseStudyCard study={study} />
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="text-xl font-semibold text-foreground">{t.projects.othersTitle}</h3>
          <a
            href="https://github.com/rufae?tab=repositories"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-strong hover:underline"
          >
            <Github className="h-4 w-4" aria-hidden="true" />
            {t.projects.githubProfile}
          </a>
        </div>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {t.projects.others.map((repo) => (
            <li key={repo.name}>
              <a
                href={repo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-full flex-col gap-2 rounded-xl border border-border bg-surface p-4 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:bg-surface-subtle hover:shadow-elevated"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{repo.name}</span>
                  <span className="mono-label rounded-md bg-surface-subtle px-2 py-0.5 text-muted-foreground">
                    {repo.language}
                  </span>
                </span>
                <span className="text-sm leading-snug text-muted-foreground">
                  {repo.description}
                </span>
                <span className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-accent-strong opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  {repo.url.replace('https://github.com/', '')}
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  );
}

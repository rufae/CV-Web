import type Lenis from 'lenis';

/** Instancia Lenis compartida (la monta Experience; la leen el nav y paneles). */
export const scroll = { lenis: null as Lenis | null };

export function scrollToId(id: string) {
  const element = document.getElementById(id);
  if (element === null) return;
  if (scroll.lenis !== null) {
    scroll.lenis.scrollTo(element, { offset: 0, duration: 1.4 });
  } else {
    element.scrollIntoView({ behavior: 'smooth' });
  }
}

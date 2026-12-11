import { create } from 'zustand';

export type Quality = 'high' | 'medium' | 'low' | 'none';

export interface ChatSource {
  source_key: string;
  title: string;
}

interface ExperienceState {
  /** Progreso global de scroll 0..1 (Lenis). */
  progress: number;
  /** Escena activa (0..5). */
  scene: number;
  /** Tier de calidad de render. */
  quality: Quality;
  /** Fuentes del último turno de chat (para iluminar la nube). */
  sources: ChatSource[];
  /** Panel de chat abierto (launcher discreto). */
  chatOpen: boolean;
  /** El usuario pidió la versión simple (sin WebGL). */
  simpleMode: boolean;
  /** Modo estático efectivo (sin WebGL | reduced-motion | simpleMode). */
  staticMode: boolean;
  /** Entrada de trayectoria resaltada (hover/foco/centro del scroll). */
  trajFocus: number | null;
  setProgress: (p: number) => void;
  setScene: (s: number) => void;
  setQuality: (q: Quality) => void;
  setSources: (sources: ChatSource[]) => void;
  setChatOpen: (open: boolean) => void;
  setSimpleMode: (simple: boolean) => void;
  setStaticMode: (isStatic: boolean) => void;
  setTrajFocus: (index: number | null) => void;
}

/** Tier inicial: en móvil/táctil se empieza en 'low' (5k puntos, sin
 *  postprocesado) para no cargar 25k en el primer render; el resto en 'high'. */
function detectInitialQuality(): Quality {
  if (typeof window === 'undefined') return 'high';
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const narrow = window.innerWidth < 1024;
  return coarse && narrow ? 'low' : 'high';
}

export const useExperience = create<ExperienceState>((set) => ({
  progress: 0,
  scene: 0,
  quality: detectInitialQuality(),
  sources: [],
  chatOpen: false,
  simpleMode: false,
  staticMode: false,
  trajFocus: null,
  setProgress: (p) => set({ progress: p }),
  setScene: (s) => set({ scene: s }),
  setQuality: (q) => set({ quality: q }),
  setSources: (sources) => set({ sources }),
  setChatOpen: (chatOpen) => set({ chatOpen }),
  setSimpleMode: (simpleMode) => set({ simpleMode }),
  setStaticMode: (staticMode) => set({ staticMode }),
  setTrajFocus: (trajFocus) => set({ trajFocus }),
}));

/** Índice de escena según el progreso (0..1). */
export function sceneFromProgress(progress: number): number {
  if (progress < 0.1) return 0;
  if (progress < 0.35) return 1;
  if (progress < 0.55) return 2;
  if (progress < 0.75) return 3;
  if (progress < 0.9) return 4;
  return 5;
}

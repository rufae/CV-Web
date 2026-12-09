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
  setProgress: (p: number) => void;
  setScene: (s: number) => void;
  setQuality: (q: Quality) => void;
  setSources: (sources: ChatSource[]) => void;
  setChatOpen: (open: boolean) => void;
}

export const useExperience = create<ExperienceState>((set) => ({
  progress: 0,
  scene: 0,
  quality: 'high',
  sources: [],
  chatOpen: false,
  setProgress: (p) => set({ progress: p }),
  setScene: (s) => set({ scene: s }),
  setQuality: (q) => set({ quality: q }),
  setSources: (sources) => set({ sources }),
  setChatOpen: (chatOpen) => set({ chatOpen }),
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

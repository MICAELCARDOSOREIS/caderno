import type {
  FocusDurationPreset,
  FocusGuidanceCard,
  FocusTimerStatus,
} from "./focusTypes";

export const MIN_FOCUS_DURATION_MINUTES = 1;
export const MAX_FOCUS_DURATION_MINUTES = 180;
export const BREAK_DURATION_THRESHOLD_MINUTES = 15;

export const FOCUS_CIRCLE_RADIUS = 112;
export const FOCUS_CIRCLE_CENTER = 128;
export const FOCUS_CIRCLE_CIRCUMFERENCE = 2 * Math.PI * FOCUS_CIRCLE_RADIUS;

export const DURATION_PRESETS: FocusDurationPreset[] = [
  { minutes: 25, label: "25 min", kind: "Foco" },
  { minutes: 50, label: "50 min", kind: "Foco" },
  { minutes: 90, label: "90 min", kind: "Foco" },
  { minutes: 5, label: "Pausa 5m", kind: "Pausa" },
  { minutes: 15, label: "Pausa 15m", kind: "Pausa" },
];

export const GUIDANCE_CARDS: FocusGuidanceCard[] = [
  {
    title: "Antes de começar",
    description:
      "Deixe só o que é necessário à mão e escolha uma tarefa para este bloco.",
  },
  {
    title: "Uma tarefa por sessão",
    description:
      "Use os 25 minutos para avançar nessa prioridade. Ao terminar, faça uma pausa antes de decidir o próximo passo.",
  },
];

export const FOCUS_STATUS_LABELS: Record<FocusTimerStatus, string> = {
  idle: "Pronto para iniciar",
  running: "Em foco",
  paused: "Pausado",
  completed: "Sessão concluída",
};

export const FOCUS_PRIMARY_ACTION_LABELS: Record<FocusTimerStatus, string> = {
  idle: "Iniciar foco",
  running: "Pausar",
  paused: "Retomar",
  completed: "Iniciar foco",
};

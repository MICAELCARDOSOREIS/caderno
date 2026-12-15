import type { StickerStyle, Art } from "@/shared/types/diary";
import type { ChatMessage, ChatMode } from "@/shared/types/domain";
import { DomainError, QuotaExceededError } from "@/shared/model/errors/DomainErrors";

export interface ChatModelOption {
  id: string;
  label: string;
  modelId: string;
}

export interface AiConfigResult {
  models: ChatModelOption[];
}

export interface ChatAttachment {
  id: string;
  kind: "file" | "link" | "image";
  label: string;
  content: string;
  imageDataUrl?: string;
}

export interface ChatHistoryEntry {
  role: "user" | "assistant";
  content: string;
}

export interface SendChatMessageInput {
  model: string;
  content: string;
  history: ChatHistoryEntry[];
  figure: boolean;
  styleOverride?: StickerStyle;
  includeDay: boolean;
  future: boolean;
  documentId?: string;
  research?: string;
  context?: string;
  memory?: string;
  mode?: ChatMode;
  images?: string[];
  signal?: AbortSignal;
  onStreamDelta?: (partialText: string) => void;
}

export interface SendChatMessageResult {
  local?: boolean;
  content?: string;
  art?: Art;
  suggestedTask?: ChatMessage["suggestedTask"];
  proposals?: ChatMessage["proposals"];
  remaining?: number;
}

export interface OmniTool {
  name: string;
  description?: string;
  inputSchema: object;
}

export interface OmniToolRunInput {
  token: string;
  tool?: string;
  args?: Record<string, unknown>;
}

export interface OmniToolRunResult {
  tools?: OmniTool[];
  output?: string;
  failed?: boolean;
  error?: string;
}

export interface SlashCommandItem {
  cmd: string;
  label: string;
  template: string;
}

export interface SlideItem {
  title: string;
  bullets: string[];
}

export interface SlidesDeck {
  title: string;
  slides: SlideItem[];
}

export interface DocumentPreview {
  title: string;
  content: string;
}

export interface LocalHelpReply {
  text: string;
  topic?: string;
  route?: string;
  label?: string;
  troubleshooting?: boolean;
}

export class ChatRateLimitError extends QuotaExceededError {
  readonly retryAfter: number;

  constructor(message: string, retryAfter: number) {
    super(message, "CHAT_RATE_LIMIT", 429, { retryAfter });
    this.retryAfter = retryAfter;
  }
}

export class ChatAbortedError extends DomainError {
  constructor(message = "Resposta interrompida pelo usuário.") {
    super(message, "CHAT_ABORTED", 499);
  }
}

export interface ChatModeOption {
  id: ChatMode;
  label: string;
}

export const CHAT_MODES: ChatModeOption[] = [
  { id: "editorial", label: "Modo: Editorial" },
  { id: "direto", label: "Modo: Direto" },
  { id: "professor", label: "Modo: Professor" },
  { id: "revisor", label: "Modo: Revisor técnico" },
];

export const SLASH_COMMANDS: SlashCommandItem[] = [
  { cmd: "/figura", label: "Figurinha retrô (die-cut)", template: "/figura " },
  { cmd: "/selo", label: "Selo picotado retrô", template: "/selo " },
  { cmd: "/poster", label: "Pôster retrô para o diário", template: "/poster " },
  {
    cmd: "/mapa",
    label: "Mapa mental",
    template: "Crie um mapa mental mostrando as relações entre os conceitos de ",
  },
  {
    cmd: "/semana",
    label: "Organizar estudos",
    template:
      "Organize minha semana de estudos nos horários livres. Proponha tarefas com datas e horários para eu aprovar. Matérias e disponibilidade: ",
  },
  {
    cmd: "/ritmo",
    label: "Analisar hábitos",
    template:
      "Analise os registros dos últimos sete dias por hábito. Considere a frequência de cada um e sugira um ajuste realista.",
  },
  {
    cmd: "/leitura",
    label: "Conversar com documento",
    template:
      "Resuma o trecho do documento selecionado. Destaque os argumentos e diga quais pontos o trecho não esclarece.",
  },
  {
    cmd: "/plano",
    label: "Plano de 7 dias",
    template: "Monte um plano de 7 dias com sessões diárias às 19:00 para ",
  },
  {
    cmd: "/doc",
    label: "Documento / Relatório",
    template:
      "Escreva um documento bem estruturado (com títulos ##, resumo executivo e tabela se útil) sobre ",
  },
  {
    cmd: "/slides",
    label: "Criar slides",
    template:
      "Crie um roteiro estruturado em slides (com títulos ## Slide 1: ...) sobre ",
  },
  {
    cmd: "/hoje",
    label: "Organizar meu dia",
    template: "Organize meu dia de hoje com blocos de foco e pausas.",
  },
  {
    cmd: "/meta",
    label: "Criar meta",
    template: "Crie uma meta com etapas práticas para ",
  },
  {
    cmd: "/habito",
    label: "Sugerir hábito",
    template: "Sugira um hábito leve diário para ",
  },
  {
    cmd: "/resumo",
    label: "Resumir pendências",
    template: "Resuma minhas pendências e prioridades de hoje.",
  },
  {
    cmd: "/estudo",
    label: "Buscar estudos (Crossref)",
    template: "O que os estudos recentes mostram sobre ",
  },
  {
    cmd: "/flashcards",
    label: "Criar flashcards",
    template:
      "Crie 8 flashcards objetivos no formato Pergunta / Resposta sobre ",
  },
  {
    cmd: "/codigo",
    label: "Revisar ou explicar código",
    template:
      "Explique passo a passo, aponte possíveis bugs e sugira melhorias para este código:\n\n",
  },
  {
    cmd: "/html",
    label: "Protótipo HTML/CSS",
    template:
      "Crie uma página HTML/CSS completa e responsiva em bloco ```html para ",
  },
  {
    cmd: "/tabela",
    label: "Tabela comparativa",
    template:
      "Monte uma tabela comparativa em Markdown com critérios objetivos entre ",
  },
];

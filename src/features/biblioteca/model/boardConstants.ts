import { mapFormat } from "@/shared/lib/map-format";
import type { BoardMark } from "@/shared/lib/studio";
import type { LibraryItem, SemanticRole } from "@/shared/types/domain";
import type { BoardTemplate, LibraryFilter, StudyMode } from "./libraryTypes";

export const LIBRARY_FILTER_OPTIONS: {
  key: LibraryFilter;
  label: string;
  matchType?: LibraryItem["type"];
}[] = [
  { key: "Todos", label: "Todos" },
  { key: "Documentos", label: "Documentos", matchType: "Documento" },
  { key: "Livros", label: "Livros", matchType: "Livro" },
  { key: "Links", label: "Links", matchType: "Link" },
];

export const LIBRARY_TYPE_ROLE_MAP: Record<LibraryItem["type"], SemanticRole> = {
  Documento: "work",
  Livro: "personal",
  Link: "habit",
};

export const LIBRARY_TYPES: LibraryItem["type"][] = ["Documento", "Livro", "Link"];

export const SHEET_WIDTH = 800;
export const SHEET_HEADER = 48;
export const BOARD_CARD_WIDTH = 256;
export const BOARD_CARD_HEIGHT = 186;

export const FRAME_MIN_W = 280;
export const FRAME_MIN_H = 200;
export const FRAME_MAX_W = 2400;
export const FRAME_MAX_H = 1800;

export const MAP_NODE_WIDTH = 232;
export const MAP_CIRCLE_Y = 98;
export const MAP_BODY_Y = MAP_CIRCLE_Y + 120;
export const MAP_NODE_MIN_HEIGHT = MAP_BODY_Y + 122;
export const MAP_HEADER_HEIGHT = 48;

export const MAP_INKS = {
  marrom: "#563b30",
  azul: "#2469a4",
  vermelho: "#b43b26",
} as const;

export const DEFAULT_BOARD_MARK: BoardMark = { kind: "nota", tone: "work" };

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: "brainstorm",
    name: "Brainstorm em 3 etapas",
    category: "Ideação",
    description:
      "Moldura pronta com notas adesivas para ideias, prioridades, dúvidas e próximos passos.",
    tone: "focus",
  },
  {
    id: "swot",
    name: "Matriz SWOT",
    category: "Estratégia",
    description: "Quatro quadrantes visuais para Forças, Fraquezas, Oportunidades e Ameaças.",
    tone: "work",
  },
  {
    id: "fluxograma",
    name: "Fluxograma de processo",
    category: "Diagrama",
    description: "Diagrama Mermaid editável pronto para mapear decisões e etapas de um fluxo.",
    tone: "habit",
  },
  {
    id: "estudo",
    name: "Mapa de estudo",
    category: "Aprendizado",
    description: "Mapa mental em cartões com tema central, conceitos-chave, exemplos e revisão.",
    tone: "personal",
  },
  {
    id: "projeto",
    name: "Quadro de projeto (3 colunas)",
    category: "Execução",
    description:
      "Moldura com colunas A fazer, Em andamento e Concluído usando notas na grade.",
    tone: "work",
  },
  {
    id: "cornell",
    name: "Método Cornell",
    category: "Estudo",
    description:
      "Estrutura clássica com coluna de tópicos-chave, anotações principais e síntese final.",
    tone: "personal",
  },
  {
    id: "eisenhower",
    name: "Matriz de Prioridades (Eisenhower)",
    category: "Priorização",
    description:
      "Quatro quadrantes para separar o que fazer agora, agendar, delegar ou eliminar.",
    tone: "urgent",
  },
  {
    id: "weekly-review",
    name: "Revisão Semanal Visual",
    category: "Planejamento",
    description:
      "Moldura para revisar conquistas, pendências, aprendizados e foco da próxima semana.",
    tone: "habit",
  },
];

export const EMPTY_MERMAID_CODE = "flowchart LR";

export const DEFAULT_MERMAID_CODE = `flowchart LR
  A[Ideia] --> B{Faz sentido?}
  B -->|Sim| C(Prototipar)
  B -->|Não| D[Arquivar]
  C --> E((Lançar))`;

export const STUDY_MODES: Record<StudyMode, string> = {
  Traduzir: "Traduza para o idioma solicitado, mantendo os títulos e as referências.",
  Exercícios: "Crie exercícios graduais com gabarito comentado em seção separada.",
  Feynman: "Explique com palavras simples, use analogias e aponte lacunas na explicação do estudante.",
  Relações: "Identifique relações entre conceitos e justifique com trechos das fontes.",
  Revisar: "Analise os erros do estudante, explique cada correção e proponha uma revisão.",
  Níveis: "Resuma em três níveis de dificuldade, do iniciante ao avançado.",
  Perguntar: "Responda à pergunta.",
  Resumir: "Resuma os pontos centrais de cada fonte.",
  Flashcards:
    "Escreva cartões de revisão, uma linha por cartão, no formato pergunta | resposta [fonte].",
  Tarefas: "Extraia ações concretas, uma por linha, sem introdução.",
  "Mapa mental": mapFormat,
  Comparar: "Compare as fontes, identificando diferenças e pontos em comum.",
  Buscar:
    "Classifique as fontes por proximidade conceitual da consulta, mesmo sem termos iguais. Liste apenas fontes relevantes, explicando o motivo e citando seus números.",
};

export const READER_QUICK_ACTIONS = [
  {
    label: "Ajeitar tudo",
    instruction:
      "Transforme este texto livre em um documento bem estruturado, corrigindo ortografia e pontuação, dividindo em seções claras com títulos (##) e listas objetivas quando útil, mantendo 100% das ideias originais.",
  },
  {
    label: "Estilo TCC",
    instruction:
      "Reescreva em tom acadêmico/profissional (estilo TCC), com títulos numerados (## 1. Introdução, etc.), parágrafos coesos, correção gramatical e zero clichês.",
  },
  {
    label: "Melhorar",
    instruction:
      "Melhore a clareza, fluidez e gramática do texto mantendo o sentido original.",
  },
  {
    label: "Resumir",
    instruction: "Resuma os pontos principais de forma objetiva com tópicos.",
  },
  {
    label: "Corrigir",
    instruction: "Corrija ortografia, pontuação e concordância sem alterar o estilo.",
  },
  {
    label: "Continuar",
    instruction:
      "Continue escrevendo a partir do final do texto mantendo o mesmo tom e tema.",
  },
] as const;

export const BOARD_AI_ACTIONS = [
  {
    id: "mindmap",
    label: "Gerar mapa mental",
    hint: "Cria ramos estruturados a partir de um tema.",
  },
  {
    id: "mermaid",
    label: "Gerar fluxograma",
    hint: "Cria um diagrama Mermaid editável.",
  },
  {
    id: "summary",
    label: "Resumir seleção",
    hint: "Sintetiza os itens selecionados em uma nota.",
    needsSelection: true,
  },
  {
    id: "cluster",
    label: "Agrupar seleção",
    hint: "Organiza itens selecionados em grupos temáticos.",
    needsSelection: true,
  },
] as const;

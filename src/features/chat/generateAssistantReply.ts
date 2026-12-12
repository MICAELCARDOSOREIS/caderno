import type { ChatMessage, TaskCategory } from "@/shared/types/domain";

function formatCurrentTime(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function extractTimeFromPrompt(prompt: string): string | null {
  const match = prompt.match(/\b([01]?\d|2[0-3])(?:[h:]([0-5]\d)|h)\b/i);
  if (!match) return null;
  const hour = match[1].padStart(2, "0");
  const minute = (match[2] ?? "00").padStart(2, "0");
  return `${hour}:${minute}`;
}

function inferCategory(prompt: string): TaskCategory {
  const lower = prompt.toLowerCase();
  const personalKeywords = [
    "mercado",
    "casa",
    "leitura",
    "livro",
    "treino",
    "academia",
    "pessoal",
    "médico",
    "medico",
    "família",
    "familia",
  ];
  if (personalKeywords.some((kw) => lower.includes(kw))) {
    return "personal";
  }
  return "work";
}

function shouldSuggestTask(prompt: string): boolean {
  const lower = prompt.toLowerCase();
  const actionKeywords = [
    "agenda",
    "agendar",
    "organizar",
    "tarde",
    "manhã",
    "manha",
    "noite",
    "tarefa",
    "bloco",
    "foco",
    "revisar",
    "reunião",
    "reuniao",
    "enviar",
    "proposta",
    "mercado",
    "ler",
    "leitura",
    "estudar",
    "horário",
    "horario",
    "encaixar",
    "planejar",
  ];
  return (
    actionKeywords.some((kw) => lower.includes(kw)) ||
    extractTimeFromPrompt(prompt) !== null
  );
}

function buildSuggestedTitle(prompt: string, category: TaskCategory): string {
  const lower = prompt.toLowerCase();
  if (lower.includes("proposta")) return "Revisar proposta de arquitetura";
  if (lower.includes("planilha") || lower.includes("relatório")) {
    return "Revisar indicadores e relatório";
  }
  if (lower.includes("mercado")) return "Passar no mercado";
  if (lower.includes("leitura") || lower.includes("ler")) {
    return "Bloco de leitura";
  }
  if (lower.includes("foco")) return "Sessão de foco profundo";
  if (lower.includes("tarde")) return "Bloco de organização da tarde";
  return category === "personal"
    ? "Compromisso pessoal sugerido"
    : "Bloco de trabalho sugerido";
}

/**
 * Gera uma resposta estruturada local do assistente em pt-BR,
 * incluindo uma sugestão aplicável à Agenda quando o pedido envolve
 * planejamento, horários ou tarefas.
 */
export function generateAssistantReply(
  prompt: string
): Omit<ChatMessage, "id"> {
  const trimmed = prompt.trim();
  const timestamp = formatCurrentTime();

  const requestedTime = extractTimeFromPrompt(trimmed);
  if (!requestedTime && /\b\d{1,2}(?:h\d*|:\d+)\b/i.test(trimmed)) {
    return {
      sender: "assistant",
      content: "Esse horário é inválido. Use um horário de 00:00 a 23:59.",
      timestamp,
    };
  }

  if (!shouldSuggestTask(trimmed)) {
    return {
      sender: "assistant",
      content:
        "Entendido. Se quiser transformar isso em um compromisso na sua agenda, me diga o assunto e o horário desejado.",
      timestamp,
    };
  }

  const category = inferCategory(trimmed);
  const time = requestedTime ?? (category === "personal" ? "19:00" : "16:00");
  const title = buildSuggestedTitle(trimmed, category);

  return {
    sender: "assistant",
    content: `Posso reservar um bloco às ${time} para "${title}". Confira os detalhes abaixo antes de aplicar à sua agenda.`,
    timestamp,
    suggestedTask: {
      title,
      subtitle: "Sugestão local para hoje",
      category,
      time,
      applied: false,
    },
  };
}

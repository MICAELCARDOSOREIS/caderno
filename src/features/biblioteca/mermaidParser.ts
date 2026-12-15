export type MermaidShape = "rect" | "round" | "diamond" | "circle";

export interface MermaidNode {
  id: string;
  label: string;
  shape: MermaidShape;
  x: number;
  y: number;
  w: number;
  h: number;
  tone: "work" | "focus" | "personal" | "habit" | "done";
}

export interface MermaidEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  dashed: boolean;
  thick: boolean;
}

export interface SequenceParticipant {
  id: string;
  label: string;
  x: number;
}

export interface SequenceMessage {
  id: string;
  from: string;
  to: string;
  label: string;
  dashed: boolean;
  y: number;
}

export interface ParsedMermaid {
  kind: "flowchart" | "sequence" | "mindmap";
  direction: "TD" | "LR";
  width: number;
  height: number;
  nodes: MermaidNode[];
  edges: MermaidEdge[];
  participants?: SequenceParticipant[];
  messages?: SequenceMessage[];
  error?: string;
}

const NODE_W = 148;
const NODE_H = 48;

function parseNodeToken(raw: string): { id: string; label: string; shape: MermaidShape } {
  const token = raw.trim();
  const circle = token.match(/^([A-Za-z0-9_-]+)\s*\(\((.+)\)\)$/);
  if (circle) return { id: circle[1], label: circle[2].trim(), shape: "circle" };
  const diamond = token.match(/^([A-Za-z0-9_-]+)\s*\{(.+)\}$/);
  if (diamond) return { id: diamond[1], label: diamond[2].trim(), shape: "diamond" };
  const round = token.match(/^([A-Za-z0-9_-]+)\s*\((.+)\)$/);
  if (round) return { id: round[1], label: round[2].trim(), shape: "round" };
  const rect = token.match(/^([A-Za-z0-9_-]+)\s*\[(.+)\]$/);
  if (rect) return { id: rect[1], label: rect[2].trim(), shape: "rect" };
  const cleanId = token.replace(/[^A-Za-z0-9_-]/g, "") || "node";
  return { id: cleanId, label: token, shape: "rect" };
}

function parseFlowchart(lines: string[], header: string): ParsedMermaid {
  const dirMatch = header.match(/\b(LR|RL|TD|TB|BT)\b/i);
  const direction: "TD" | "LR" = dirMatch && /LR|RL/i.test(dirMatch[1]) ? "LR" : "TD";

  const nodeMap = new Map<string, { id: string; label: string; shape: MermaidShape }>();
  const edges: MermaidEdge[] = [];
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  const ensureNode = (raw: string) => {
    const parsed = parseNodeToken(raw);
    const existing = nodeMap.get(parsed.id);
    if (!existing || (existing.label === existing.id && parsed.label !== parsed.id)) {
      nodeMap.set(parsed.id, parsed);
    }
    if (!inDegree.has(parsed.id)) inDegree.set(parsed.id, 0);
    if (!adj.has(parsed.id)) adj.set(parsed.id, []);
    return parsed.id;
  };

  for (const line of lines) {
    const edgeMatch = line.match(
      /^(.+?)\s*(-->|-.->|==>|---)\s*(?:\|([^|]+)\|)?\s*(.+)$/,
    );
    if (edgeMatch) {
      const [, left, arrow, pipeLabel, right] = edgeMatch;
      const fromId = ensureNode(left);
      const toId = ensureNode(right);
      edges.push({
        id: `${fromId}-${toId}-${edges.length}`,
        from: fromId,
        to: toId,
        label: (pipeLabel ?? "").trim(),
        dashed: arrow === "-.->",
        thick: arrow === "==>",
      });
      adj.get(fromId)!.push(toId);
      inDegree.set(toId, (inDegree.get(toId) ?? 0) + 1);
      continue;
    }
    if (/^[A-Za-z0-9_-]+\s*[\[\(\{]/.test(line)) {
      ensureNode(line);
    }
  }

  if (!nodeMap.size) {
    return {
      kind: "flowchart",
      direction,
      width: 360,
      height: 160,
      nodes: [],
      edges: [],
      error: "Adicione conexões como A[Início] --> B[Próximo passo].",
    };
  }

  // Camadas por BFS a partir das raízes (inDegree === 0)
  const level = new Map<string, number>();
  const queue: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) {
      level.set(id, 0);
      queue.push(id);
    }
  }
  if (!queue.length) {
    const first = nodeMap.keys().next().value!;
    level.set(first, 0);
    queue.push(first);
  }
  while (queue.length) {
    const cur = queue.shift()!;
    const curLevel = level.get(cur) ?? 0;
    for (const next of adj.get(cur) ?? []) {
      if (!level.has(next)) {
        level.set(next, curLevel + 1);
        queue.push(next);
      }
    }
  }
  for (const id of nodeMap.keys()) {
    if (!level.has(id)) level.set(id, 0);
  }

  const layers = new Map<number, string[]>();
  for (const [id, lv] of level) {
    const list = layers.get(lv) ?? [];
    list.push(id);
    layers.set(lv, list);
  }

  const sortedLevels = [...layers.keys()].sort((a, b) => a - b);
  const maxPerLayer = Math.max(...sortedLevels.map(lv => layers.get(lv)!.length));
  const gapX = direction === "LR" ? 200 : 182;
  const gapY = direction === "LR" ? 86 : 104;
  const pad = 36;

  const nodes: MermaidNode[] = [];
  const tones: MermaidNode["tone"][] = ["focus", "work", "personal", "habit", "done"];

  for (const lv of sortedLevels) {
    const ids = layers.get(lv)!;
    ids.forEach((id, idx) => {
      const meta = nodeMap.get(id)!;
      const w = meta.shape === "diamond" ? 132 : Math.max(NODE_W, Math.min(200, meta.label.length * 8.2 + 34));
      const h = meta.shape === "diamond" ? 64 : meta.shape === "circle" ? 56 : NODE_H;
      const centerOffset = ((maxPerLayer - ids.length) / 2);
      const x =
        direction === "LR"
          ? pad + lv * gapX
          : pad + (idx + centerOffset) * gapX;
      const y =
        direction === "LR"
          ? pad + (idx + centerOffset) * gapY
          : pad + lv * gapY;

      nodes.push({
        id,
        label: meta.label,
        shape: meta.shape,
        x: Math.round(x),
        y: Math.round(y),
        w: Math.round(w),
        h,
        tone: meta.shape === "diamond" ? "focus" : tones[lv % tones.length],
      });
    });
  }

  const maxX = Math.max(...nodes.map(n => n.x + n.w)) + pad;
  const maxY = Math.max(...nodes.map(n => n.y + n.h)) + pad;

  return {
    kind: "flowchart",
    direction,
    width: Math.max(360, maxX),
    height: Math.max(180, maxY),
    nodes,
    edges,
  };
}

function parseSequence(lines: string[]): ParsedMermaid {
  const participantMap = new Map<string, string>();
  const rawMessages: { from: string; to: string; label: string; dashed: boolean }[] = [];

  for (const line of lines) {
    const pMatch = line.match(/^participant\s+([A-Za-z0-9_-]+)(?:\s+as\s+(.+))?$/i);
    if (pMatch) {
      participantMap.set(pMatch[1], (pMatch[2] ?? pMatch[1]).trim());
      continue;
    }
    const msgMatch = line.match(/^([A-Za-z0-9_][A-Za-z0-9_-]*?)\s*(-->>|->>|-->|->)\s*([A-Za-z0-9_][A-Za-z0-9_-]*)\s*:\s*(.*)$/);
    if (msgMatch) {
      const [, from, arrow, to, label] = msgMatch;
      if (!participantMap.has(from)) participantMap.set(from, from);
      if (!participantMap.has(to)) participantMap.set(to, to);
      rawMessages.push({
        from,
        to,
        label: label.trim(),
        dashed: arrow.startsWith("--"),
      });
    }
  }

  if (!participantMap.size) {
    return {
      kind: "sequence",
      direction: "LR",
      width: 380,
      height: 180,
      nodes: [],
      edges: [],
      error: "Use linhas como Usuario->>Sistema: Enviar pedido.",
    };
  }

  const gap = 170;
  const pad = 44;
  const participants: SequenceParticipant[] = [...participantMap.entries()].map(([id, label], idx) => ({
    id,
    label,
    x: pad + 60 + idx * gap,
  }));

  const messages: SequenceMessage[] = rawMessages.map((m, idx) => ({
    id: `msg-${idx}`,
    ...m,
    y: 96 + idx * 52,
  }));

  const width = Math.max(380, pad * 2 + participants.length * gap);
  const height = Math.max(200, 128 + messages.length * 52);

  return {
    kind: "sequence",
    direction: "LR",
    width,
    height,
    nodes: [],
    edges: [],
    participants,
    messages,
  };
}

function parseMindmap(rawLines: string[]): ParsedMermaid {
  const entries = rawLines
    .map(raw => {
      const indent = raw.match(/^\s*/)?.[0].length ?? 0;
      const label = raw.trim().replace(/^root\((.+)\)$/, "$1").replace(/^[\(\[\{]+|[\)\]\}]+$/g, "");
      return { indent, label };
    })
    .filter(e => e.label.length > 0);

  if (!entries.length) {
    return {
      kind: "mindmap",
      direction: "LR",
      width: 380,
      height: 180,
      nodes: [],
      edges: [],
      error: "Escreva itens indentados abaixo de mindmap.",
    };
  }

  const stack: { indent: number; id: string; depth: number }[] = [];
  const tempNodes: { id: string; label: string; depth: number }[] = [];
  const edges: MermaidEdge[] = [];

  entries.forEach((entry, idx) => {
    const id = `mm-${idx}`;
    while (stack.length && stack[stack.length - 1].indent >= entry.indent) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    const depth = parent ? parent.depth + 1 : 0;
    tempNodes.push({ id, label: entry.label, depth });
    if (parent) {
      edges.push({ id: `e-${idx}`, from: parent.id, to: id, label: "", dashed: false, thick: false });
    }
    stack.push({ indent: entry.indent, id, depth });
  });

  const byDepth = new Map<number, typeof tempNodes>();
  for (const n of tempNodes) {
    const list = byDepth.get(n.depth) ?? [];
    list.push(n);
    byDepth.set(n.depth, list);
  }

  const tones: MermaidNode["tone"][] = ["focus", "work", "personal", "habit"];
  const nodes: MermaidNode[] = [];
  const pad = 32;
  const maxRows = Math.max(...[...byDepth.values()].map(l => l.length));

  for (const [depth, list] of byDepth) {
    const offset = (maxRows - list.length) / 2;
    list.forEach((item, idx) => {
      nodes.push({
        id: item.id,
        label: item.label,
        shape: depth === 0 ? "round" : "rect",
        x: pad + depth * 195,
        y: pad + Math.round((idx + offset) * 68),
        w: Math.max(132, Math.min(184, item.label.length * 8 + 30)),
        h: 44,
        tone: tones[depth % tones.length],
      });
    });
  }

  const width = Math.max(380, Math.max(...nodes.map(n => n.x + n.w)) + pad);
  const height = Math.max(180, Math.max(...nodes.map(n => n.y + n.h)) + pad);

  return {
    kind: "mindmap",
    direction: "LR",
    width,
    height,
    nodes,
    edges,
  };
}

export function parseMermaid(code: string): ParsedMermaid {
  const rawLines = code
    .split(/\r?\n/)
    .filter(l => l.trim().length > 0 && !l.trim().startsWith("%%"));

  if (!rawLines.length) {
    return {
      kind: "flowchart",
      direction: "TD",
      width: 360,
      height: 160,
      nodes: [],
      edges: [],
      error: "Escreva um diagrama Mermaid (flowchart, sequenceDiagram ou mindmap).",
    };
  }

  const header = rawLines[0].trim();
  const body = rawLines.slice(1);

  if (/^sequenceDiagram\b/i.test(header)) {
    return parseSequence(body.map(l => l.trim()));
  }
  if (/^mindmap\b/i.test(header)) {
    return parseMindmap(body);
  }
  if (/^(flowchart|graph)\b/i.test(header)) {
    return parseFlowchart(body.map(l => l.trim()), header);
  }
  return parseFlowchart(rawLines.map(l => l.trim()), "flowchart TD");
}

export const DEFAULT_MERMAID_CODE = `flowchart LR
  A[Ideia] --> B{Faz sentido?}
  B -->|Sim| C(Prototipar)
  B -->|Não| D[Arquivar]
  C --> E((Lançar))`;

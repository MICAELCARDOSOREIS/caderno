import type { MindMapBranch } from "./MindMapDiagram";

export const MAP_STEP = 270;
export const MAP_CARD_WIDTH = 190;
export const MAP_GAP = MAP_STEP - MAP_CARD_WIDTH; // 80
export const MAP_PAD_X = 34;

export interface RoleTone {
  accent: string;
  tint: string;
}

export interface MapPalette {
  isLight: boolean;
  isHighContrast: boolean;
  surfaceBg: string;
  cardBg: string;
  elevatedBg: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  dotColor: string;
  roles: {
    focus: RoleTone;
    habit: RoleTone;
    work: RoleTone;
    personal: RoleTone;
  };
}

export interface WrapResult {
  lines: string[];
  hadWordBreak: boolean;
}

export type MeasureTextFn = (text: string) => number;

/**
 * Quebra texto respeitando fronteiras de palavras.
 * Quando `allowWordBreak` é falso, nunca parte palavras ao meio e apenas sinaliza `hadWordBreak`
 * para que o algoritmo de ajuste de fonte reduza o tamanho antes de recorrer à quebra interna.
 */
export function wrapTextLines(
  text: string,
  maxWidth: number,
  measure: MeasureTextFn,
  allowWordBreak = true
): WrapResult {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: [], hadWordBreak: false };

  const lines: string[] = [];
  let current = "";
  let hadWordBreak = false;

  for (const word of words) {
    if (!current) {
      if (measure(word) <= maxWidth) {
        current = word;
        continue;
      }
      hadWordBreak = true;
      if (!allowWordBreak) {
        lines.push(word);
        continue;
      }
      let chunk = "";
      for (const ch of word) {
        if (chunk && measure(chunk + ch) > maxWidth) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      current = chunk;
      continue;
    }

    const candidate = `${current} ${word}`;
    if (measure(candidate) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (measure(word) <= maxWidth) {
        current = word;
      } else {
        hadWordBreak = true;
        if (!allowWordBreak) {
          lines.push(word);
          current = "";
        } else {
          let chunk = "";
          for (const ch of word) {
            if (chunk && measure(chunk + ch) > maxWidth) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
  }

  if (current) lines.push(current);
  return { lines, hadWordBreak };
}

/**
 * Ajusta o tamanho do título do conceito para caber sem partir palavras ao meio.
 * Só recorre à quebra interna de palavra se uma palavra isolada exceder o limite mesmo em `minSize`.
 */
export function fitConceptTitle(
  title: string,
  maxWidth: number,
  measureAt: (size: number, text: string) => number,
  {
    maxSize = 18,
    minSize = 12,
    maxLines = 2,
  }: { maxSize?: number; minSize?: number; maxLines?: number } = {}
): { lines: string[]; size: number } {
  const clean = title.trim() || "Conceito";

  for (let size = maxSize; size >= minSize; size -= 1) {
    const result = wrapTextLines(clean, maxWidth, (t) => measureAt(size, t), false);
    if (!result.hadWordBreak && result.lines.length <= maxLines) {
      return { lines: result.lines, size };
    }
  }

  // Tenta ainda manter palavras inteiras com 3 linhas em tamanho mínimo antes de quebrar palavra
  const threeLines = wrapTextLines(clean, maxWidth, (t) => measureAt(minSize, t), false);
  if (!threeLines.hadWordBreak && threeLines.lines.length <= 3) {
    return { lines: threeLines.lines, size: minSize };
  }

  const fallback = wrapTextLines(clean, maxWidth, (t) => measureAt(minSize, t), true);
  return { lines: fallback.lines, size: minSize };
}

export function getMapCanvasWidth(count: number): number {
  return MAP_STEP * count - 12;
}

export function selectRoleForBranch(
  index: number,
  count: number,
  roles: MapPalette["roles"]
): RoleTone {
  if (count <= 1) return roles.work;
  if (count === 2) return index === 0 ? roles.focus : roles.work;
  if (count === 3) return [roles.focus, roles.work, roles.personal][index] ?? roles.work;
  const order = [roles.focus, roles.habit, roles.work, roles.personal];
  return order[index % order.length];
}

function readToken(css: CSSStyleDeclaration, name: string, fallback: string): string {
  const value = css.getPropertyValue(name).trim();
  return value || fallback;
}

function hexToRgba(color: string, alpha: number): string {
  const hex = color.trim();
  const match = hex.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return color;
  const raw = match[1];
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : raw;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveMapPalette(canvas: HTMLCanvasElement): MapPalette {
  const css = getComputedStyle(canvas);
  const panel =
    canvas.closest("[data-panel]")?.getAttribute("data-panel") ??
    (typeof document !== "undefined" ? document.documentElement.getAttribute("data-panel") : null);
  const isLight = panel === "claro";
  const isHighContrast = panel === "contraste";

  const surfaceBg = readToken(css, "--surface-dark-bg", isLight ? "#f6f6f5" : "#121212");
  const cardBg = readToken(css, "--surface-dark-card", isLight ? "#ffffff" : "#1a1a1a");
  const elevatedBg = readToken(css, "--surface-dark-elevated", isLight ? "#eaeae8" : "#222222");
  const border = readToken(css, "--surface-dark-border", isLight ? "#d4d4d1" : "#2a2a2a");
  const textPrimary = readToken(css, "--text-dark-primary", isLight ? "#111111" : "#f5f5f5");
  const textSecondary = readToken(css, "--text-dark-secondary", isLight ? "#494947" : "#b5b5b2");
  const textMuted = readToken(css, "--text-dark-muted", isLight ? "#5c5c5a" : "#979795");

  return {
    isLight,
    isHighContrast,
    surfaceBg,
    cardBg,
    elevatedBg,
    border,
    textPrimary,
    textSecondary,
    textMuted,
    dotColor: isLight
      ? "rgba(17, 17, 17, 0.085)"
      : isHighContrast
        ? "rgba(255, 255, 255, 0.14)"
        : "rgba(255, 255, 255, 0.06)",
    roles: {
      focus: {
        accent: readToken(css, "--role-focus", isLight ? "#86430c" : "#e89b54"),
        tint: readToken(css, "--role-focus-bg", isLight ? "#fff1e4" : "#241b14"),
      },
      habit: {
        accent: readToken(css, "--role-habit", isLight ? "#165c79" : "#67b7dc"),
        tint: readToken(css, "--role-habit-bg", isLight ? "#e5f6fc" : "#15232b"),
      },
      work: {
        accent: readToken(css, "--role-work", isLight ? "#204fa3" : "#5b8def"),
        tint: readToken(css, "--role-work-bg", isLight ? "#eaf1ff" : "#162033"),
      },
      personal: {
        accent: readToken(css, "--role-personal", isLight ? "#613da6" : "#9b7ede"),
        tint: readToken(css, "--role-personal-bg", isLight ? "#f2ecff" : "#201a2e"),
      },
    },
  };
}

function drawRoundedTopPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  angle: number,
  color: string,
  size = 8.5
) {
  const spread = 0.46;
  const backX1 = tipX - size * Math.cos(angle - spread);
  const backY1 = tipY - size * Math.sin(angle - spread);
  const backX2 = tipX - size * Math.cos(angle + spread);
  const backY2 = tipY - size * Math.sin(angle + spread);
  const notchX = tipX - size * 0.72 * Math.cos(angle);
  const notchY = tipY - size * 0.72 * Math.sin(angle);

  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(backX1, backY1);
  ctx.lineTo(notchX, notchY);
  ctx.lineTo(backX2, backY2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawAnchorDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accent: string,
  ringBg: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = ringBg;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.restore();
}

function drawRelationPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  accent: string,
  palette: MapPalette,
  fontFamily: string,
  maxPillWidth: number
) {
  const clean = text.trim();
  if (!clean) return;

  let fontSize = 11.5;
  ctx.font = `600 ${fontSize}px ${fontFamily}`;
  let textW = ctx.measureText(clean).width;
  const padX = 7;

  while (textW + padX * 2 > maxPillWidth && fontSize > 9.5) {
    fontSize -= 0.5;
    ctx.font = `600 ${fontSize}px ${fontFamily}`;
    textW = ctx.measureText(clean).width;
  }

  const pillW = Math.min(maxPillWidth, Math.ceil(textW + padX * 2));
  const pillH = 21;
  const x = cx - pillW / 2;
  const y = cy - pillH / 2;

  ctx.save();
  // Recorte sutil com o fundo da prancheta para separar a pílula da linha do conector
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, pillW + 4, pillH + 4, (pillH + 4) / 2);
  ctx.fillStyle = palette.surfaceBg;
  ctx.fill();

  ctx.beginPath();
  ctx.roundRect(x, y, pillW, pillH, pillH / 2);
  ctx.fillStyle = palette.isLight ? palette.cardBg : palette.elevatedBg;
  ctx.fill();
  ctx.strokeStyle = palette.isHighContrast ? accent : hexToRgba(accent, palette.isLight ? 0.38 : 0.44);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.fillStyle = palette.isHighContrast ? palette.textPrimary : accent;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(clean, cx, cy + 0.5, pillW - padX * 2 + 2);
  ctx.restore();
}

export async function drawMap(canvas: HTMLCanvasElement, branches: MindMapBranch[]) {
  if (!branches.length) return;

  const css = getComputedStyle(canvas);
  const displayFont =
    css.getPropertyValue("--font-display").trim() ||
    css.getPropertyValue("--font-inter").trim() ||
    "ui-sans-serif, system-ui, sans-serif";
  const bodyFont =
    css.getPropertyValue("--font-inter").trim() || "ui-sans-serif, system-ui, sans-serif";

  const primaryDisplay = displayFont.split(",")[0].trim();
  const primaryBody = bodyFont.split(",")[0].trim();

  if (typeof document !== "undefined" && document.fonts) {
    await Promise.allSettled([
      document.fonts.load(`600 18px ${primaryDisplay}`, "Inteligência Artificial"),
      document.fonts.load(`400 13px ${primaryBody}`, "Inferências e padrões"),
      document.fonts.load(`600 12px ${primaryBody}`, "implementa"),
    ]);
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponível");
  const c = ctx;

  const palette = resolveMapPalette(canvas);
  const count = branches.length;
  const cardPadX = 14;
  const dotSpace = 15; // bolinha 7px + gap 8px
  const titleMaxW = MAP_CARD_WIDTH - cardPadX * 2 - dotSpace;
  const bodySingleMaxW = MAP_CARD_WIDTH - cardPadX * 2;
  const bodyListMaxW = bodySingleMaxW - 11;
  const bodyFontSize = 13;
  const bodyLineH = 19.5;
  const itemGap = 6;

  const layouts = branches.map((branch, index) => {
    const fittedTitle = fitConceptTitle(
      branch.title,
      titleMaxW,
      (size, text) => {
        c.font = `600 ${size}px ${displayFont}`;
        return c.measureText(text).width;
      },
      { maxSize: 17.5, minSize: 12, maxLines: 2 }
    );

    const rawItems = branch.items.length ? branch.items : ["Sem descrição ainda."];
    const isList = rawItems.length > 1;
    const itemMaxW = isList ? bodyListMaxW : bodySingleMaxW;
    c.font = `400 ${bodyFontSize}px ${bodyFont}`;

    const itemBlocks = rawItems.map((item) =>
      wrapTextLines(item, itemMaxW, (t) => c.measureText(t).width, true).lines
    );

    const totalBodyLines = itemBlocks.reduce((acc, lines) => acc + Math.max(1, lines.length), 0);
    const bodyContentH =
      totalBodyLines * bodyLineH + Math.max(0, itemBlocks.length - 1) * itemGap;

    const titleLineH = Math.round(fittedTitle.size * 1.22);
    const headerContentH = fittedTitle.lines.length * titleLineH;

    return {
      role: selectRoleForBranch(index, count, palette.roles),
      titleLines: fittedTitle.lines,
      titleSize: fittedTitle.size,
      titleLineH,
      headerContentH,
      isList,
      itemBlocks,
      bodyContentH,
    };
  });

  const headerH = Math.max(54, Math.max(...layouts.map((l) => l.headerContentH)) + 26);
  const bodyH = Math.max(92, Math.max(...layouts.map((l) => l.bodyContentH)) + 28);
  const cardH = headerH + bodyH;

  const hasBidirectional = branches
    .slice(0, -1)
    .some((branch) => Boolean(branch.relation?.trim() && branch.reverse?.trim()));

  const topMargin = hasBidirectional ? 68 : 34;
  const bottomMargin = hasBidirectional ? 68 : 34;

  const width = getMapCanvasWidth(count);
  const height = Math.round(topMargin + cardH + bottomMargin);
  const ratio = Math.min(2, 8192 / width, 8192 / height, Math.sqrt(14000000 / (width * height)));
  if (ratio < 0.5) throw new Error("Dimensão de mapa excede o limite do canvas");

  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  c.setTransform(ratio, 0, 0, ratio, 0, 0);

  // 1. Fundo da prancheta integrado ao tema ativo
  c.fillStyle = palette.surfaceBg;
  c.fillRect(0, 0, width, height);

  // Micro-malha pontilhada de caderno técnico
  c.fillStyle = palette.dotColor;
  const gridStep = 20;
  for (let gx = 16; gx <= width - 16; gx += gridStep) {
    for (let gy = 16; gy <= height - 16; gy += gridStep) {
      c.beginPath();
      c.arc(gx, gy, 0.9, 0, Math.PI * 2);
      c.fill();
    }
  }

  c.lineJoin = "round";
  c.lineCap = "round";

  const cardY = topMargin;
  const cardBottom = cardY + cardH;
  const cardRadius = 14;

  // 2. Cartões de conceito
  layouts.forEach((layout, i) => {
    const cardX = MAP_PAD_X + MAP_STEP * i;
    const { role } = layout;

    // Elevação sutil no modo claro
    c.save();
    if (palette.isLight) {
      c.shadowColor = "rgba(17, 17, 17, 0.055)";
      c.shadowBlur = 14;
      c.shadowOffsetY = 4;
    }
    c.beginPath();
    c.roundRect(cardX, cardY, MAP_CARD_WIDTH, cardH, cardRadius);
    c.fillStyle = palette.cardBg;
    c.fill();
    c.restore();

    // Zona superior tingida sutilmente com o papel semântico do nó
    c.save();
    drawRoundedTopPath(c, cardX, cardY, MAP_CARD_WIDTH, headerH, cardRadius);
    c.fillStyle = palette.isLight
      ? hexToRgba(role.tint, 0.65)
      : palette.isHighContrast
        ? palette.cardBg
        : role.tint;
    c.fill();
    c.restore();

    // Divisória hairline entre cabeçalho e corpo
    c.beginPath();
    c.moveTo(cardX + 0.5, cardY + headerH);
    c.lineTo(cardX + MAP_CARD_WIDTH - 0.5, cardY + headerH);
    c.strokeStyle = palette.isHighContrast
      ? palette.border
      : hexToRgba(role.accent, palette.isLight ? 0.18 : 0.22);
    c.lineWidth = 1;
    c.stroke();

    // Borda externa do cartão
    c.beginPath();
    c.roundRect(cardX + 0.5, cardY + 0.5, MAP_CARD_WIDTH - 1, cardH - 1, cardRadius);
    c.strokeStyle = palette.isHighContrast
      ? palette.border
      : palette.isLight
        ? palette.border
        : hexToRgba(role.accent, 0.28);
    c.lineWidth = palette.isHighContrast ? 1.4 : 1.1;
    c.stroke();

    // Ponto-âncora e título em Host Grotesk
    const titleBlockH = layout.titleLines.length * layout.titleLineH;
    const titleStartY = cardY + (headerH - titleBlockH) / 2 + layout.titleLineH / 2;
    const dotCx = cardX + cardPadX + 3.5;
    const dotCy = titleStartY;

    // Halo discreto + ponto central semântico
    c.beginPath();
    c.arc(dotCx, dotCy, 6, 0, Math.PI * 2);
    c.fillStyle = hexToRgba(role.accent, palette.isLight ? 0.16 : 0.22);
    c.fill();

    c.beginPath();
    c.arc(dotCx, dotCy, 3, 0, Math.PI * 2);
    c.fillStyle = role.accent;
    c.fill();

    c.font = `600 ${layout.titleSize}px ${displayFont}`;
    c.fillStyle = palette.textPrimary;
    c.textAlign = "left";
    c.textBaseline = "middle";

    const textX = cardX + cardPadX + dotSpace;
    layout.titleLines.forEach((line, lineIdx) => {
      c.fillText(line, textX, titleStartY + lineIdx * layout.titleLineH, titleMaxW);
    });

    // Corpo do cartão em Inter (alinhado à esquerda)
    c.font = `400 ${bodyFontSize}px ${bodyFont}`;
    c.fillStyle = palette.textSecondary;
    c.textAlign = "left";
    c.textBaseline = "middle";

    let cursorY = cardY + headerH + 14 + bodyLineH / 2;
    layout.itemBlocks.forEach((lines, blockIdx) => {
      if (layout.isList) {
        c.beginPath();
        c.arc(cardX + cardPadX + 2.5, cursorY, 2, 0, Math.PI * 2);
        c.fillStyle = hexToRgba(role.accent, 0.72);
        c.fill();
        c.fillStyle = palette.textSecondary;
      }

      const lineX = layout.isList ? cardX + cardPadX + 11 : cardX + cardPadX;
      const lineMaxW = layout.isList ? bodyListMaxW : bodySingleMaxW;
      lines.forEach((line) => {
        c.fillText(line, lineX, cursorY, lineMaxW);
        cursorY += bodyLineH;
      });

      if (blockIdx < layout.itemBlocks.length - 1) {
        cursorY += itemGap;
      }
    });
  });

  // 3. Conectores e pílulas de relação (desenhados após os cartões para sobreposição limpa)
  for (let i = 0; i < count - 1; i += 1) {
    const branch = branches[i];
    const relation = branch.relation?.trim() ?? "";
    const reverse = branch.reverse?.trim() ?? "";

    const cardAX = MAP_PAD_X + MAP_STEP * i;
    const cardBX = MAP_PAD_X + MAP_STEP * (i + 1);
    const fromRole = layouts[i].role;
    const toRole = layouts[i + 1].role;

    if (relation && reverse) {
      // Loop de retroalimentação: arco superior (ida A → B) e arco inferior (volta B → A)
      const ax = cardAX + MAP_CARD_WIDTH * 0.68;
      const bx = cardBX + MAP_CARD_WIDTH * 0.32;
      const midX = (ax + bx) / 2;
      const arcDepth = 38;
      const ctrlOffset = arcDepth * 2;

      // Arco superior: A → B
      const topStartY = cardY;
      const topEndY = cardY - 2;
      const topCtrlY = cardY - ctrlOffset;
      const topStroke = palette.isHighContrast ? palette.textPrimary : toRole.accent;

      c.save();
      c.strokeStyle = hexToRgba(topStroke, palette.isLight ? 0.78 : 0.85);
      c.lineWidth = 1.75;
      c.beginPath();
      c.moveTo(ax, topStartY);
      c.quadraticCurveTo(midX, topCtrlY, bx, topEndY);
      c.stroke();
      c.restore();

      const topAngle = Math.atan2(topEndY - topCtrlY, bx - midX);
      drawAnchorDot(c, ax, topStartY, topStroke, palette.surfaceBg);
      drawArrowHead(c, bx, topEndY, topAngle, topStroke);
      drawRelationPill(
        c,
        relation,
        midX,
        cardY - arcDepth,
        toRole.accent,
        palette,
        bodyFont,
        Math.round(bx - ax - 24)
      );

      // Arco inferior: B → A
      const botStartY = cardBottom;
      const botEndY = cardBottom + 2;
      const botCtrlY = cardBottom + ctrlOffset;
      const botStroke = palette.isHighContrast ? palette.textPrimary : fromRole.accent;

      c.save();
      c.strokeStyle = hexToRgba(botStroke, palette.isLight ? 0.78 : 0.85);
      c.lineWidth = 1.75;
      c.beginPath();
      c.moveTo(bx, botStartY);
      c.quadraticCurveTo(midX, botCtrlY, ax, botEndY);
      c.stroke();
      c.restore();

      const botAngle = Math.atan2(botEndY - botCtrlY, ax - midX);
      drawAnchorDot(c, bx, botStartY, botStroke, palette.surfaceBg);
      drawArrowHead(c, ax, botEndY, botAngle, botStroke);
      drawRelationPill(
        c,
        reverse,
        midX,
        cardBottom + arcDepth,
        fromRole.accent,
        palette,
        bodyFont,
        Math.round(bx - ax - 24)
      );
    } else {
      // Conexão unilateral horizontal no eixo visual dos cabeçalhos
      const isReverseOnly = Boolean(reverse && !relation);
      const label = isReverseOnly ? reverse : relation;
      const strokeColor = palette.isHighContrast
        ? palette.textPrimary
        : isReverseOnly
          ? fromRole.accent
          : toRole.accent;

      const leftEdge = cardAX + MAP_CARD_WIDTH;
      const rightEdge = cardBX;
      const midX = (leftEdge + rightEdge) / 2;
      const lineY = cardY + headerH / 2 + (label ? 8 : 0);

      const startX = isReverseOnly ? rightEdge : leftEdge;
      const endX = isReverseOnly ? leftEdge + 2 : rightEdge - 2;
      const lineEndX = isReverseOnly ? endX + 5 : endX - 5;

      c.save();
      c.strokeStyle = hexToRgba(strokeColor, palette.isLight ? 0.78 : 0.85);
      c.lineWidth = 1.75;
      c.beginPath();
      c.moveTo(startX, lineY);
      c.lineTo(lineEndX, lineY);
      c.stroke();
      c.restore();

      drawAnchorDot(c, startX, lineY, strokeColor, palette.surfaceBg);
      drawArrowHead(c, endX, lineY, isReverseOnly ? Math.PI : 0, strokeColor);

      if (label) {
        drawRelationPill(
          c,
          label,
          midX,
          lineY - 17,
          isReverseOnly ? fromRole.accent : toRole.accent,
          palette,
          bodyFont,
          MAP_GAP - 6
        );
      }
    }
  }
}

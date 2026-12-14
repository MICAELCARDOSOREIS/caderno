import type { StickerStyle } from "@/shared/types/diary";

const NON_GENERATION_QUESTION =
  /^(?:como\b|o que\b|qual\b|quais\b|por que\b|explique\b|me explique\b)|\b(?:ideias? de|lista de|exemplos? de|tutorial|passo a passo|no illustrator|no photoshop|no figma|no canva|para vender)\b/i;

const NATURAL_FIGURE_REQUEST =
  /\b(cri\w*|fa[çz]\w*|desenh\w*|ger\w*|ilustr\w*)\b.{0,45}\b(adesivo|figurinha|sticker|imagem|ilustra[çc][ãa]o|selo(?:\s+picotad[oa])?|p[oô]ster(?:\s+retr[oô])?|figura para (?:o\s+meu|o|meu)\s+di[aá]rio)\b/i;

export function isFigureRequest(rawText: string): boolean {
  const trimmed = rawText.trim();
  if (!trimmed) return false;
  if (/^\/(?:figura|selo|p[oô]ster)(?:\s|$)/i.test(trimmed)) return true;
  if (NON_GENERATION_QUESTION.test(trimmed)) return false;
  return NATURAL_FIGURE_REQUEST.test(trimmed);
}

export function variationCommandFor(label: string, style: StickerStyle): string {
  const prefix = style === "selo" ? "/selo" : style === "poster" ? "/poster" : "/figura";
  return `${prefix} ${label}`;
}

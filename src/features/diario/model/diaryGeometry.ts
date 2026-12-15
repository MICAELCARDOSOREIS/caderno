import type { DiaryEntry, Sticker } from "@/shared/types/diary";
import { sheets } from "@/shared/types/diary";

/**
 * Converte a coordenada X global (0..100%) do caderno aberto para a página esquerda ou direita.
 * A posição salva no celular pode ultrapassar metade da figura na folha dupla.
 */
export function pageLeft(
  x: number,
  size: number,
  side: "left" | "right" = x < 50 ? "left" : "right",
): number {
  return side === "left" ? Math.max(-size / 2, x * 2) : Math.min(100 - size / 2, x * 2 - 100);
}

/** Fator de expansão do quadrado envolvente para um ângulo em graus. */
export function rotationFactor(degrees: number): number {
  const angle = (degrees * Math.PI) / 180;
  return Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle));
}

/** Normaliza ângulo para o intervalo [-180, 180]. */
export function normalizeAngle(value: number): number {
  let angle = value;
  while (angle > 180) angle -= 360;
  while (angle < -180) angle += 360;
  return angle;
}

/**
 * Calcula margens de folga para figurinhas rotacionadas nas bordas do caderno aberto.
 */
export function computeStickerBoardMetrics(
  entry: DiaryEntry | undefined,
  width: number,
  height: number,
  cols: number,
): { horizontal: number; vertical: number; edgeLimit: string; edgeHeight: string } {
  let horizontal = 0;
  let vertical = 0;
  for (const sheet of sheets(entry)) {
    for (const item of sheet.stickers ?? []) {
      const half = item.size / (200 * cols);
      const radius = half * rotationFactor(item.angle);
      const x = item.x / 100 + half;
      const y = (item.y / 100) * height + half * width;
      horizontal = Math.max(horizontal, radius - Math.max(0, Math.min(x, 1 - x)));
      vertical = Math.max(vertical, radius * width - Math.max(0, Math.min(y, height - y)));
    }
  }
  return {
    horizontal,
    vertical,
    edgeLimit: 100 / (1 + 2 * horizontal) + "%",
    edgeHeight: Math.ceil(vertical) + "px",
  };
}

/** Recalcula coordenadas e tamanho dentro dos limites do caderno aberto. */
export function clampStickerPlacement(
  item: Sticker,
  options?: {
    center?: { x: number; y: number };
    cols?: number;
    bookWidth?: number;
    bookHeight?: number;
  },
): Sticker {
  const cols = options?.cols || 2;
  const size = Math.min(55, Math.max(14, item.size));
  const halfWidth = size / (2 * cols);
  const aspectRatio =
    options?.bookWidth && options?.bookHeight ? options.bookWidth / options.bookHeight : 1;
  const halfHeight = Math.min(50, halfWidth * aspectRatio);
  const x = options?.center ? options.center.x - halfWidth : item.x;
  const y = options?.center ? options.center.y - halfHeight : item.y;
  return {
    ...item,
    size,
    x: Math.min(100 - halfWidth, Math.max(-halfWidth, x)),
    y: Math.min(100 - halfHeight, Math.max(-halfHeight, y)),
  };
}

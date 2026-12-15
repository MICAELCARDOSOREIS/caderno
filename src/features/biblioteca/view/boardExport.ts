"use client";

import type { BoardObject } from "../model/libraryTypes";
import { containsBox, isBoardFrame } from "../viewmodel/boardPresentation";

function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, "-")
      .replace(/^-+|-+$/g, "") || "quadro"
  );
}

function triggerDownload(url: string, filename: string, revokeAfter = false) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  if (revokeAfter) {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function downloadMarkdownFile(title: string, content: string) {
  if (typeof document === "undefined") return;
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${sanitizeFilename(title)}.md`, true);
}

export function exportBoardToPng(title: string, objects: BoardObject[], frameId?: string) {
  if (typeof document === "undefined" || !objects.length) return;

  let targets = objects;
  if (frameId) {
    const frame = objects.find((o) => isBoardFrame(o.item) && o.item.id === frameId);
    if (frame) {
      const members = objects.filter(
        (o) => !isBoardFrame(o.item) && containsBox(frame.box, o.box),
      );
      targets = [frame, ...members];
    }
  }
  if (!targets.length) return;

  const pad = 48;
  const minX = Math.min(...targets.map((o) => o.box.x)) - pad;
  const minY = Math.min(...targets.map((o) => o.box.y)) - pad;
  const maxX = Math.max(...targets.map((o) => o.box.x + o.box.w)) + pad;
  const maxY = Math.max(...targets.map((o) => o.box.y + o.box.h)) + pad;

  const width = Math.max(320, Math.min(4096, Math.ceil(maxX - minX)));
  const height = Math.max(240, Math.min(4096, Math.ceil(maxY - minY)));
  const scale = Math.min(2, 4096 / Math.max(width, height));

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const styles = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;

  const paper = token("--paper", "#ffffff");
  const ink = token("--ink", "#111111");
  const muted = token("--muted", "#666666");
  const line = token("--line", "#d4d4d8");
  const subtle = token("--surface-light-subtle", "#f4f4f5");

  const roleColor = (tone?: string) => {
    switch (tone) {
      case "focus":
        return token("--role-focus", ink);
      case "work":
        return token("--role-work", ink);
      case "personal":
        return token("--role-personal", ink);
      case "habit":
        return token("--role-habit", ink);
      case "done":
        return token("--role-done", muted);
      case "urgent":
        return token("--role-urgent", ink);
      default:
        return ink;
    }
  };

  ctx.scale(scale, scale);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);

  const frames = targets.filter((o) => isBoardFrame(o.item));
  const items = targets.filter((o) => !isBoardFrame(o.item));

  for (const frame of frames) {
    const x = frame.box.x - minX;
    const y = frame.box.y - minY;
    ctx.save();
    ctx.strokeStyle = roleColor(frame.item.mark?.tone);
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(x, y, frame.box.w, frame.box.h);
    ctx.setLineDash([]);
    ctx.fillStyle = subtle;
    ctx.fillRect(x, y, frame.box.w, 34);
    ctx.fillStyle = ink;
    ctx.font = "600 13px sans-serif";
    ctx.fillText((frame.item.title || "Moldura").slice(0, 48), x + 12, y + 22);
    ctx.restore();
  }

  for (const obj of items) {
    const x = obj.box.x - minX;
    const y = obj.box.y - minY;
    ctx.save();
    ctx.fillStyle = paper;
    ctx.strokeStyle = obj.item.mark?.tone ? roleColor(obj.item.mark.tone) : line;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, obj.box.w, obj.box.h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = subtle;
    ctx.fillRect(x + 1, y + 1, Math.max(0, obj.box.w - 2), Math.min(30, obj.box.h - 2));

    ctx.fillStyle = ink;
    ctx.font = "600 13px sans-serif";
    const cardTitle =
      obj.item.title && obj.item.title !== "Sem título"
        ? obj.item.title
        : obj.item.subtitle || "Item";
    ctx.fillText(cardTitle.slice(0, 36), x + 12, y + 20);

    if (obj.item.content && obj.box.h > 64) {
      ctx.fillStyle = muted;
      ctx.font = "12px sans-serif";
      ctx.fillText(obj.item.content.replace(/\s+/g, " ").slice(0, 52), x + 12, y + 48);
    }
    ctx.restore();
  }

  const filename = `${sanitizeFilename(title)}${frameId ? "-moldura" : ""}.png`;
  if (typeof canvas.toBlob === "function") {
    canvas.toBlob((blob) => {
      if (blob) {
        triggerDownload(URL.createObjectURL(blob), filename, true);
      }
    }, "image/png");
  } else {
    triggerDownload(canvas.toDataURL("image/png"), filename);
  }
}

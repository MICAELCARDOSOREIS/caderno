"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCaderno } from "../lib/caderno-store";
import { newDiagram, studioText } from "../lib/studio";
import { drawMap } from "./drawMap";


export interface MindMapBranch {
  title: string;
  items: string[];
  relation?: string;
  reverse?: string;
}

export interface ParsedMindMap {
  title: string;
  branches: MindMapBranch[];
}

function branchHeading(raw: string) {
  const [name, relation, reverse] = cleanLabel(raw).split("|").map(part => part.trim());
  return { title: name, relation, reverse };
}

function cleanLabel(raw: string): string {
  return raw
    .replace(/\*\*/g, "")
    .replace(/^#+\s*/, "")
    .replace(/^\d+[.)]\s*/, "")
    .trim();
}

/**
 * Interpreta conteúdo Markdown ou estruturado em formato de mapa mental.
 * Aceita o formato oficial (`## Mapa mental: Tema` + `### Ramo` + `- item`)
 * e também estruturas numeradas (`1. Eixo` + itens) quando há menção a mapa mental.
 */
export function parseMindMap(content: string): ParsedMindMap | null {
  const trimmed = content.trim();
  if (!trimmed) return null;

  // Formato oficial: ## Mapa mental: Tema \n ### Ramo \n - item
  const [headerBlock, ...rawBranches] = trimmed.split(/\r?\n###\s+/);
  const headerLines = headerBlock.trim().split(/\r?\n/);
  const headingLine = headerLines.find((line) => /^##\s*Mapa mental:\s*\S/i.test(line.trim()));

  if (
    headingLine &&
    rawBranches.length > 0 &&
    rawBranches.every((branch) => /^[^\n]+\r?\n\s*[-*] /.test(branch.trim()))
  ) {
    const title = headingLine.trim().replace(/^##\s*/i, "").trim();
    const branches = rawBranches.map((branch) => {
      const [name, ...lines] = branch.trim().split(/\r?\n/);
      const items = lines
        .map((line) => line.trim().replace(/^[-*]\s+/, "").trim())
        .filter(Boolean);
      return { ...branchHeading(name), items };
    });
    return { title, branches };
  }

  // Fallback para respostas em eixos numerados quando o texto apresenta um mapa mental
  const mentionsMindMap = /\bmapas?\s+menta(?:l|is)\b/i.test(headerBlock) || /^##\s*Mapa mental:/i.test(trimmed);
  if (!mentionsMindMap) return null;

  const lines = trimmed.split(/\r?\n/).map((l) => l.trim());
  const branches: MindMapBranch[] = [];
  let current: MindMapBranch | null = null;
  let title = "Mapa mental";

  for (const line of lines) {
    if (!line) continue;
    if (/^##\s+/.test(line)) {
      title = line.replace(/^##\s+/, "").trim();
      continue;
    }
    const sectionMatch = line.match(/^(?:\*\*)?(?:###\s+|(\d+)[.)]\s+)(.+?)(?:\*\*)?$/);
    if (sectionMatch) {
      if (current && current.items.length > 0) branches.push(current);
      current = { ...branchHeading(sectionMatch[2]), items: [] };
      continue;
    }
    if (current) {
      const item = line.replace(/^[-*•]\s+/, "").trim();
      if (item) current.items.push(item);
    }
  }
  if (current && current.items.length > 0) branches.push(current);

  if (branches.length < 2) return null;
  return { title, branches };
}

interface MindMapDiagramProps {
  title: string;
  branches: MindMapBranch[];
  ariaLabel?: string;
}

export function MindMapDiagram({ title, branches, ariaLabel = "Mapa mental" }: MindMapDiagramProps) {
  const router = useRouter();
  const { addLibraryItem } = useCaderno();
  function copyToBoard() {
    const studio = newDiagram(branches);
    const id = addLibraryItem({ title, studio, type: "Documento", subtitle: "Mapa mental", content: studioText(studio) });
    router.push("/biblioteca?" + new URLSearchParams({ quadro: id }));
  }
  const canvas = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const content = JSON.stringify(branches);
  useEffect(() => {
    const target = canvas.current;
    if (!target || !document.fonts) return;
    let active = true;
    setReady(false);
    setFailed(false);
    drawMap(target,JSON.parse(content)).then(() => {
      if (active) setReady(true);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  },[content]);

  function download() {
    canvas.current?.toBlob(blob => {
      if (!blob) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = title.replace(/[^\p{L}\d -]/gu,"").slice(0,80)+".png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),1000);
    });
  }
  if (!branches.length) return null;
  return <section aria-label={ariaLabel} className="min-w-0 max-w-full space-y-3 py-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="break-words font-semibold">{title}</h3>
      <button type="button" className="min-h-10 text-xs underline" onClick={copyToBoard}>Abrir cópia no Quadro</button>
      {ready && <div className="flex flex-wrap items-center gap-4 text-xs">
        <button type="button" className="min-h-10 underline" onClick={() => setZoom(!zoom)}>{zoom ? "Ajustar à tela" : "Ampliar mapa"}</button>
        <button type="button" className="min-h-10 underline" onClick={download}>Baixar PNG</button>
      </div>}
    </div>
    <div className="max-w-full overflow-x-auto" role="group" aria-label="Diagrama" tabIndex={ready ? 0 : -1}>
      <canvas ref={canvas} aria-hidden="true" hidden={!ready}
        style={{width:zoom ? 270*branches.length-12 : "100%",maxWidth:270*branches.length-12,height:"auto",marginInline:"auto"}} />
    </div>
    {failed && <p role="status">Mapa disponível em texto.</p>}
    <ol className={ready ? "sr-only" : "space-y-3"}>
      {branches.map((branch,index) => <li key={index}>
        <strong>{branch.title}</strong>
        {branch.items.map((item,n) => <p key={n}>{item}</p>)}
        {branch.relation && <p>{branch.title} → {branches[index+1]?.title} · {branch.relation}</p>}
        {branch.reverse && <p>{branches[index+1]?.title} → {branch.title} · {branch.reverse}</p>}
      </li>)}
    </ol>
  </section>;
}

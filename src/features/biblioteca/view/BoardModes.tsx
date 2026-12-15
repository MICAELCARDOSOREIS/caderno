import { blockLabels, isBlockKind } from "@/shared/lib/workspace-block";
import { Boxes } from "lucide-react";
import { ChevronDown, FileText, PanelsTopLeft, Network, PenTool, Workflow } from "lucide-react";
import type { BoardMode } from "../model/libraryTypes";
import s from "../boardModes.module.css";

const modes = [
  ["documents", "Documentos", FileText],
  ["maps", "Mapas mentais", Network],
  ["drawing", "Desenho", PenTool],
  ["diagrams", "Diagramas", Workflow],
  ["planning", "Planejamento", PanelsTopLeft],
] as const;

export function BoardModes({ mode, change }: { mode: BoardMode; change: (mode: BoardMode) => void }) {
  const [, label, Icon] = modes.find(([id]) => id === mode) ?? [mode, isBlockKind(mode) ? blockLabels[mode] : "", Boxes];
  return (
    <div className={s.modes} role="group" aria-label="Modos do quadro">
      {modes.map(([id, name, Symbol]) => (
        <button type="button" key={id} title={name} aria-label={name}
          aria-pressed={mode === id} onClick={() => change(id)}>
          <Symbol size={16} aria-hidden /><span>{name}</span>
        </button>
      ))}
      <label title={label}>
        <Icon size={16} aria-hidden /><ChevronDown size={12} aria-hidden />
        <select aria-label="Modo do quadro" value={mode} onChange={e => change(e.target.value as BoardMode)}>
          {modes.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        {Object.entries(blockLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
      </label>
    </div>
  );
}

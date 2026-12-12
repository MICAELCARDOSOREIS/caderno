"use client";

import React, { useRef, useState } from "react";
import { Download, FileText, Upload } from "lucide-react";
import { z } from "zod";
import { Button, Modal } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import type { CadernoState } from "@/shared/types/domain";

const backupSchema = z.object({
  tasks: z.array(z.any()),
  habits: z.array(z.any()),
  ideas: z.array(z.any()),
  goals: z.array(z.any()),
  library: z.array(z.any()),
  spaces: z.array(z.any()),
  conversations: z.array(z.any()),
  focus: z.object({
    priorityTitle: z.string(),
    priorityDescription: z.string(),
    durationMinutes: z.number().positive(),
  }),
});

export function BackupModal({ onClose }: { onClose: () => void }) {
  const { state, importBackup } = useCaderno();
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const handleExport = () => {
    setError("");
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      tasks: state.tasks,
      habits: state.habits,
      ideas: state.ideas,
      goals: state.goals,
      library: state.library,
      spaces: state.spaces,
      conversations: state.conversations,
      focus: state.focus,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `caderno-backup-${getTodayISO()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Backup exportado com sucesso.");
  };

  const handleExportMarkdown = () => {
    setError("");
    const today = getTodayISO();
    const todayTasks = state.tasks.filter((t) => t.date === today);
    const lines = [
      `# Caderno — Resumo de ${today}`,
      "",
      `## Foco do Dia`,
      `- **Prioridade:** ${state.focus.priorityTitle || "Não definida"} (${state.focus.durationMinutes} min)`,
      state.focus.priorityDescription ? `- **Detalhes:** ${state.focus.priorityDescription}` : "",
      "",
      `## Tarefas de hoje`,
      ...(todayTasks.length
        ? todayTasks.map((t) => `- [${t.completed ? "x" : " "}] **${t.time}** ${t.title}${t.subtitle ? ` — ${t.subtitle}` : ""}`)
        : ["- Nenhuma tarefa para hoje."]),
      "",
      `## Hábitos`,
      ...(state.habits.length
        ? state.habits.map((h) => `- [${h.completedToday ? "x" : " "}] ${h.title} (${h.frequency})`)
        : ["- Nenhum hábito cadastrado."]),
      "",
      `## Metas`,
      ...(state.goals.length
        ? state.goals.map((g) => `- **${g.title}:** ${g.current}/${g.target} ${g.unitLabel}`)
        : ["- Nenhuma meta cadastrada."]),
      "",
      `## Ideias recentes`,
      ...(state.ideas.slice(0, 10).length
        ? state.ideas.slice(0, 10).map((i) => `- **${i.title}** (${i.dateLabel})${i.content ? `: ${i.content}` : ""}`)
        : ["- Nenhuma ideia cadastrada."]),
    ].filter((line) => line !== "");

    const blob = new Blob([lines.join("\n") + "\n"], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `caderno-resumo-${today}.md`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Resumo em Markdown exportado com sucesso.");
  };

  const handleImport = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setError("");
    setStatus("");
    try {
      const raw = await file.text();
      const parsed = backupSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        setError("Arquivo inválido. Selecione um backup JSON gerado pelo Caderno.");
        return;
      }
      importBackup(parsed.data as Omit<CadernoState, "user">);
      setStatus("Backup restaurado com sucesso.");
    } catch {
      setError("Não foi possível ler o arquivo selecionado.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <Modal open title="Backup do Caderno" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-[var(--text-dark-secondary)]">
          Exporte seus registros em JSON para guardar uma cópia local ou importe um arquivo anterior para restaurar seus dados.
        </p>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="primary" onClick={handleExport} className="gap-2">
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Exportar backup</span>
          </Button>
          <Button type="button" variant="secondary" onClick={handleExportMarkdown} className="gap-2">
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Exportar resumo (.md)</span>
          </Button>
          <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} className="gap-2">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Importar backup</span>
          </Button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => handleImport(e.target.files)}
          className="sr-only"
          aria-label="Selecionar arquivo de backup JSON"
        />

        {status && (
          <p role="status" className="text-xs text-[var(--role-habit)]">
            {status}
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-[var(--role-urgent)]">
            {error}
          </p>
        )}

        <div className="flex justify-end pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>
    </Modal>
  );
}

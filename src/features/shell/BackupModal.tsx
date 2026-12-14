"use client";

import React, { useRef, useState } from "react";
import { Download, FileText, Upload } from "lucide-react";
import { Button, Modal } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import type { CadernoState } from "@/shared/types/domain";

export function BackupModal({ onClose }: { onClose: () => void }) {
  const { state, importBackup } = useCaderno();
  const [pending, setPending] = useState<Omit<CadernoState, "user"> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const handleExport = () => {
    setError("");
    const payload = {
      version: 1,
      links: state.links,
      exportedAt: new Date().toISOString(),
      tasks: state.tasks,
      habits: state.habits,
      ideas: state.ideas,
      diary: state.diary,
      journals: state.journals,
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
    setPending(null);
    setError("");
    setStatus("");
    try {
      if (file.size > 15000000) throw Error();
      const raw = await file.text();
      const { backupSchema } = await import("./backup");
      const parsed = backupSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        setError("Arquivo inválido. Selecione um backup JSON gerado pelo Caderno.");
        return;
      }
      const merged = {
        ...parsed.data,
        diary: parsed.data.diary ?? state.diary,
        journals: parsed.data.journals ?? state.journals,
        user: state.user,
      };
      if (new Blob([JSON.stringify(merged)]).size > 4999900) {
        setError("Os dados excedem o limite de 5 MB da conta.");
        return;
      }
      setPending(parsed.data);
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
          Exporte seus registros em JSON para guardar uma cópia local ou importe um arquivo anterior para restaurar seus dados. O arquivo inclui os textos dos diários. Guarde-o em local privado. O JSON não inclui os arquivos originais da Biblioteca, as figurinhas geradas por IA nem as chaves de IA.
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

        {pending && (
          <div className="space-y-3 rounded-xl border border-[var(--surface-dark-border)] p-4 text-sm">
            <p>Este backup contém {pending.tasks.length} tarefas, {pending.library.length} materiais e {pending.conversations.length} conversas. A restauração substitui os registros atuais da conta. {pending.diary ? "O diário principal será substituído por " + Object.keys(pending.diary).length + " página(s)." : "O diário principal será mantido."} {pending.journals ? "Diários adicionais no backup: " + pending.journals.length + ". Eles substituirão os adicionais atuais." : "Os diários adicionais serão mantidos."}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setPending(null)}>Cancelar</Button>
              <Button onClick={() => {
                importBackup(pending);
                setPending(null);
                setStatus("Dados importados. Confira a sincronização da conta.");
              }}>Confirmar restauração</Button>
            </div>
          </div>
        )}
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

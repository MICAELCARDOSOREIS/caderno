"use client";

import React, { useRef } from "react";
import { Download, FileText, Upload } from "lucide-react";
import { Button, Modal } from "@/shared/ui";
import type { BackupFileExport } from "@/features/shell/model/backupSchema";
import { useBackupViewModel } from "@/features/shell/viewmodel/useBackupViewModel";

function triggerBrowserDownload(fileExport: BackupFileExport) {
  const blob = new Blob([fileExport.content], { type: fileExport.mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileExport.filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function BackupModal({ onClose }: { onClose: () => void }) {
  const [
    { pending, pendingSummary, status, error },
    {
      createJsonExport,
      createMarkdownExport,
      inspectBackupFile,
      confirmRestore,
      cancelRestore,
    },
  ] = useBackupViewModel();
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const fileExport = createJsonExport();
    triggerBrowserDownload(fileExport);
  };

  const handleExportMarkdown = () => {
    const fileExport = createMarkdownExport();
    triggerBrowserDownload(fileExport);
  };

  const handleImport = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      await inspectBackupFile(file);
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
          <Button
            type="button"
            variant="primary"
            onClick={handleExport}
            className="gap-2"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Exportar backup</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleExportMarkdown}
            className="gap-2"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Exportar resumo (.md)</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => fileRef.current?.click()}
            className="gap-2"
          >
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

        {pending && pendingSummary && (
          <div className="space-y-3 rounded-xl border border-[var(--surface-dark-border)] p-4 text-sm">
            <p>
              Este backup contém {pendingSummary.tasksCount} tarefas,{" "}
              {pendingSummary.libraryCount} materiais e{" "}
              {pendingSummary.conversationsCount} conversas. A restauração
              substitui os registros atuais da conta.{" "}
              {pendingSummary.diaryPagesCount !== null
                ? "O diário principal será substituído por " +
                  pendingSummary.diaryPagesCount +
                  " página(s)."
                : "O diário principal será mantido."}{" "}
              {pendingSummary.journalsCount !== null
                ? "Diários adicionais no backup: " +
                  pendingSummary.journalsCount +
                  ". Eles substituirão os adicionais atuais."
                : "Os diários adicionais serão mantidos."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={cancelRestore}>
                Cancelar
              </Button>
              <Button onClick={confirmRestore}>Confirmar restauração</Button>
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

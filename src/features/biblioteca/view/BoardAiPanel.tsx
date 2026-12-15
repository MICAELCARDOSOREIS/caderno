"use client";

import { Check, Loader2, Sparkles, X } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import s from "./boardStyles";
import { BOARD_AI_ACTIONS } from "../model/boardConstants";
import type { BoardAiResult } from "../model/libraryTypes";
import { useBoardAiViewModel } from "../viewmodel/useBoardAiViewModel";

export type { BoardAiResult };

type Props = {
  only?: "mindmap" | "mermaid";
  boardTitle: string;
  selectedItems: LibraryItem[];
  onApply: (result: BoardAiResult) => void;
  onClose: () => void;
};

export function BoardAiPanel({ only, boardTitle, selectedItems, onApply, onClose }: Props) {
  const [vm, actions] = useBoardAiViewModel(boardTitle, selectedItems, undefined, only);

  return (
    <aside className={s.aiPanel} role="region" aria-label="Assistente IA na grade">
      <div className={s.aiHead}>
        <Sparkles size={15} aria-hidden="true" className={s.aiIcon} />
        <strong>IA na grade</strong>
        <button type="button" aria-label="Fechar assistente IA da grade" onClick={onClose}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className={s.aiActions} role="group" aria-label="Tipo de geração">
        {BOARD_AI_ACTIONS.filter(item => !only || item.id === only).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={vm.action === item.id}
            onClick={() => actions.selectAction(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p className={s.aiHint}>{vm.currentAction.hint}</p>

      {!vm.needsSelection && (
        <input
          className={s.aiInput}
          aria-label="Tema para a IA na grade"
          placeholder="Ex.: Planejamento do trimestre, Fluxo de estudo…"
          value={vm.prompt}
          onChange={(e) => actions.setPrompt(e.target.value)}
        />
      )}

      {vm.needsSelection && vm.model === "local" && (
        <label className={s.aiConsent}>
          <input
            type="checkbox"
            checked={vm.approvedContextKey === vm.localContextKey}
            onChange={(e) =>
              actions.setApprovedContextKey(e.target.checked ? vm.localContextKey : "")
            }
          />
          <span>
            Autorizo ler os {selectedItems.length}{" "}
            {selectedItems.length === 1 ? "item selecionado" : "itens selecionados"}
          </span>
        </label>
      )}

      <div className={s.aiModelRow}>
        <label htmlFor="board-ai-model">Motor</label>
        <select
          id="board-ai-model"
          value={vm.model}
          onChange={(e) => actions.selectModel(e.target.value)}
        >
          <option value="local">Local (offline, sem envio)</option>
          {vm.customModels.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {vm.selectionMissing && (
        <p className={s.aiWarn} role="status">
          Selecione ao menos um item na grade (Shift + clique ou área) para esta ação.
        </p>
      )}

      <button
        type="button"
        className={s.aiRunBtn}
        disabled={vm.pending || vm.selectionMissing || vm.contextBlocked}
        onClick={() => void actions.generate()}
      >
        {vm.pending ? (
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
        ) : (
          <Sparkles size={14} aria-hidden="true" />
        )}
        {vm.pending ? "Gerando prévia…" : "Gerar prévia"}
      </button>

      {vm.externalRequest && (
        <div className={s.aiPreview}>
          <strong>Mensagem que será enviada</strong>
          <pre>{vm.externalRequest.instruction}</pre>
          {!vm.externalRequestIsCurrent && (
            <p className={s.aiWarn} role="status">
              A seleção ou as instruções mudaram. Gere uma nova prévia antes de enviar.
            </p>
          )}
          <label className={s.aiConsent}>
            <input
              type="checkbox"
              checked={vm.approvedExternalKey === vm.externalRequest.key}
              disabled={!vm.externalRequestIsCurrent || vm.pending}
              onChange={(event) =>
                actions.setApprovedExternalKey(
                  event.target.checked ? vm.externalRequest!.key : "",
                )
              }
            />
            <span>
              Li a mensagem acima e autorizo o envio ao modelo {vm.externalRequest.model}.
            </span>
          </label>
          <button
            type="button"
            className={s.aiApplyBtn}
            disabled={
              vm.pending ||
              !vm.externalRequestIsCurrent ||
              vm.approvedExternalKey !== vm.externalRequest.key
            }
            onClick={() => void actions.sendExternalRequest()}
          >
            {vm.pending ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles size={14} aria-hidden="true" />
            )}
            {vm.pending ? "Enviando…" : "Enviar mensagem"}
          </button>
        </div>
      )}

      {vm.error && (
        <p className={s.aiWarn} role="status">
          {vm.error}
        </p>
      )}

      {vm.preview && (
        <div className={s.aiPreview}>
          <strong>Prévia pronta</strong>
          {vm.preview.kind === "mindmap" && (
            <p>
              {vm.preview.title} ({vm.preview.branches.length} ramos)
            </p>
          )}
          {vm.preview.kind === "mermaid" && <pre>{vm.preview.code}</pre>}
          {vm.preview.kind === "summary" && <pre>{vm.preview.content}</pre>}
          {vm.preview.kind === "cluster" && (
            <p>{vm.preview.groups.map((g) => `${g.title} (${g.itemIds.length})`).join(" · ")}</p>
          )}
          <button
            type="button"
            className={s.aiApplyBtn}
            onClick={() => {
              onApply(vm.preview!);
              actions.clearPreview();
            }}
          >
            <Check size={14} aria-hidden="true" /> Inserir na grade
          </button>
        </div>
      )}
    </aside>
  );
}

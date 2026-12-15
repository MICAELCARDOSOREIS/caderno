"use client";

import { LayoutTemplate } from "lucide-react";
import { Modal } from "@/shared/ui";
import s from "../board.module.css";
import { BOARD_TEMPLATES } from "../model/boardConstants";
import type { TemplateId } from "../model/libraryTypes";

type Props = {
  open: boolean;
  onClose: () => void;
  onApply: (templateId: TemplateId) => void;
};

export function BoardTemplatesModal({ open, onClose, onApply }: Props) {
  return (
    <Modal open={open} title="Templates para a grade" onClose={onClose}>
      <p className={s.templatesLead}>
        Insira uma estrutura pronta diretamente no quadro atual. Tudo pode ser editado ou desfeito com Ctrl+Z.
      </p>
      <div className={s.templateGrid}>
        {BOARD_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            className={s.templateCard}
            onClick={() => {
              onApply(tpl.id);
              onClose();
            }}
          >
            <span className={s.templateTop}>
              <span
                className={s.templateDot}
                style={{ background: `var(--role-${tpl.tone})` }}
                aria-hidden="true"
              />
              <span className={s.templateCat}>{tpl.category}</span>
              <LayoutTemplate size={14} aria-hidden="true" className={s.templateIcon} />
            </span>
            <strong>{tpl.name}</strong>
            <span className={s.templateDesc}>{tpl.description}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

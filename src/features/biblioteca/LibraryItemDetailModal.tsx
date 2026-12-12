"use client";

import React from "react";
import { ExternalLink } from "lucide-react";
import { Badge, Button, Modal } from "@/shared/ui";
import type { LibraryItem, SemanticRole } from "@/shared/types/domain";

const TYPE_ROLE_MAP: Record<LibraryItem["type"], SemanticRole> = {
  Documento: "work",
  Livro: "personal",
  Link: "habit",
};

interface LibraryItemDetailModalProps {
  item: LibraryItem | null;
  onClose: () => void;
}

export function LibraryItemDetailModal({
  item,
  onClose,
}: LibraryItemDetailModalProps) {
  return (
    <Modal
      open={item !== null}
      onClose={onClose}
      title={item?.title ?? ""}
      subtitle={item ? `Adicionado em ${item.addedLabel}` : undefined}
    >
      {item ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Badge role={TYPE_ROLE_MAP[item.type]}>{item.type}</Badge>
          </div>

          <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4">
            <p className="text-xs uppercase tracking-wider text-[var(--text-dark-secondary)]">
              Detalhes do material
            </p>
            <p className="mt-1.5 text-sm text-[var(--text-dark-primary)]">
              {item.subtitle}
            </p>
          </div>

          {item.url && /^https?:\/\//i.test(item.url) ? (
            <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] p-3.5">
              <p className="text-xs text-[var(--text-dark-secondary)]">
                Referência externa
              </p>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--role-habit)] hover:underline break-all"
              >
                <span>{item.url}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>
          ) : null}

          <div className="flex justify-end pt-1">
            <Button variant="primary" onClick={onClose}>
              Fechar
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

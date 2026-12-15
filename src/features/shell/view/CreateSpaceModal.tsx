"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Calendar, Lightbulb, Target } from "lucide-react";
import { Button, Modal } from "@/shared/ui";
import type { SpaceIconName } from "@/shared/types/domain";
import { useCreateSpaceViewModel } from "@/features/shell/viewmodel/useCreateSpaceViewModel";

interface CreateSpaceModalProps {
  open: boolean;
  onClose: () => void;
}

const ICON_OPTIONS: {
  id: SpaceIconName;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "projetos", label: "Projetos", Icon: Calendar },
  { id: "ideias", label: "Ideias", Icon: Lightbulb },
  { id: "metas", label: "Metas", Icon: Target },
  { id: "leitura", label: "Leitura", Icon: BookOpen },
];

export function CreateSpaceModal({ open, onClose }: CreateSpaceModalProps) {
  const router = useRouter();
  const [{ name, icon, error }, { setName, setIcon, submit }] =
    useCreateSpaceViewModel();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetRoute = submit();
    if (!targetRoute) return;
    onClose();
    router.push(targetRoute);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Criar espaço"
      subtitle="Organize um projeto ou assunto em um espaço próprio."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="space-name"
            className="block text-sm font-medium text-[var(--text-dark-primary)]"
          >
            Nome do espaço
          </label>
          <input
            id="space-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Projetos pessoais"
            required
            className="mt-2 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white focus:outline-none"
          />
        </div>

        <div>
          <span className="block text-sm font-medium text-[var(--text-dark-primary)]">
            Ícone
          </span>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {ICON_OPTIONS.map(({ id, label, Icon }) => {
              const selected = icon === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setIcon(id)}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border py-3 text-xs transition-colors cursor-pointer ${
                    selected
                      ? "border-white bg-[var(--surface-dark-elevated)] text-white"
                      : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-[var(--text-dark-secondary)]">
            O novo espaço aparecerá na barra lateral.
          </p>
        </div>

        {error && (
          <p role="alert" className="text-xs text-[var(--role-urgent)]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit">
            Criar espaço
          </Button>
        </div>
      </form>
    </Modal>
  );
}

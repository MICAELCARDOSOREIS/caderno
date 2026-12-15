"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import { Button, Modal } from "@/shared/ui";
import { useOrganizeViewModel } from "../viewmodel/useLibraryWidgetsViewModel";

export function Organize({
  item,
  draft,
  change,
}: {
  item: LibraryItem;
  draft: string;
  change: (s: string) => void;
}) {
  const vm = useOrganizeViewModel(item, draft);

  return (
    <>
      <Button size="sm" variant="secondary" onClick={vm.openModal}>
        Organizar
      </Button>
      <Modal
        open={vm.open}
        onClose={() => vm.setOpen(false)}
        title="Organizar documento"
        subtitle="Arraste os blocos separados por linhas vazias ou use as setas."
      >
        <div className="space-y-4 text-sm">
          <label className="block">
            Pasta
            <input
              list="pastas"
              className="mt-1 w-full rounded-lg bg-[var(--surface-dark-bg)] p-2"
              placeholder="Estudos/Projeto"
              value={vm.folder}
              onChange={(e) => vm.setFolder(e.target.value)}
            />
          </label>
          <datalist id="pastas">
            {vm.folderNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <select
            aria-label="Vincular documento"
            value=""
            className="w-full rounded-lg bg-[var(--surface-dark-bg)] p-2"
            onChange={(e) => vm.setLinks([...vm.links, e.target.value])}
          >
            <option disabled value="">
              Vincular documento…
            </option>
            {vm.others
              .filter((i) => !vm.links.includes(i.id))
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.title}
                </option>
              ))}
          </select>
          {vm.others
            .filter((i) => vm.links.includes(i.id) || vm.incoming.includes(i))
            .map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-3">
                <a
                  className="break-all underline"
                  href={"/biblioteca/ler/" + encodeURIComponent(i.id)}
                  target="_blank"
                  rel="noopener"
                >
                  {i.title}
                </a>
                {vm.links.includes(i.id) ? (
                  <button
                    onClick={() => vm.setLinks(vm.links.filter((id) => id !== i.id))}
                  >
                    Desvincular
                  </button>
                ) : (
                  <span>Referência recebida</span>
                )}
              </div>
            ))}
          <ol className="max-h-64 space-y-2 overflow-y-auto">
            {vm.blocks.map((block, index) => (
              <li
                key={index}
                draggable
                onDragStart={() => vm.setDrag(index)}
                onDragEnd={() => vm.setDrag(undefined)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (vm.drag !== undefined) vm.moveBlock(vm.drag, index);
                }}
                className="flex cursor-grab items-center rounded-lg bg-[var(--surface-dark-bg)] px-2 py-1"
              >
                <GripVertical size={14} className="shrink-0" aria-hidden />
                <span className="flex-1 truncate px-2">{block}</span>
                {[-1, 1].map((delta) => (
                  <button
                    key={delta}
                    className="grid size-9 shrink-0 place-items-center disabled:opacity-30"
                    aria-label={(delta < 0 ? "Subir" : "Descer") + " bloco " + (index + 1)}
                    disabled={!vm.blocks[index + delta]}
                    onClick={() => vm.moveBlock(index, index + delta)}
                  >
                    {delta < 0 ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
                  </button>
                ))}
              </li>
            ))}
          </ol>
          <Button onClick={() => vm.applyOrganization(change)}>
            Aplicar organização
          </Button>
        </div>
      </Modal>
    </>
  );
}

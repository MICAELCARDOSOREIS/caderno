import { useState } from "react";
import { Check, ChevronDown, CircleHelp, Search } from "lucide-react";
import { Modal } from "@/shared/ui";
import { chatModels } from "@/shared/lib/chat-models";

interface Props {
  direct?: boolean;
  value: string;
  custom: { id: string; label: string; modelId: string }[];
  onChange: (value: string) => void;
}

export function ModelPicker({ value, custom, onChange, direct }: Props) {
  const [open, setOpen] = useState(false);
  const [query, search] = useState("");
  const groups = [
    {
      title: "Meus modelos",
      options: custom.map((m) => ({
        key: "custom:" + m.id,
        label: m.label,
        id: m.modelId,
      })),
    },
    {
      title: direct ? "Modelos pelo provedor configurado" : "NVIDIA",
      options: Object.entries(chatModels).map(([key, m]) => ({ key, ...m })),
    },
    ...(direct ? [{
      title: "Conexão direta",
      options: [{ key:"nvidia-direct", label:"NVIDIA direta", id:"Modelo padrão do servidor · confirmar a cada envio" }],
    }] : []),
  ];
  const selected = groups
    .flatMap((g) => g.options)
    .find((m) => m.key === value);
  const filtered = groups
    .map((g) => ({
      ...g,
      options: g.options.filter((m) =>
        [m.label, m.id, g.title]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      ),
    }))
    .filter((g) => g.options.length);
  function choose(key: string) {
    onChange(key);
    setOpen(false);
  }
  return (
    <>
      <button
        type="button"
        aria-label="Modelo do Chat"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          search("");
          setOpen(true);
        }}
        className="inline-flex min-h-10 min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 text-sm font-medium hover:bg-[var(--surface-dark-elevated)]"
      >
        <span className="truncate">
          {value === "local"
            ? "Ajuda local"
            : selected?.label ?? (value.startsWith("custom:") ? "Meu modelo" : chatModels.ultra.label)}
        </span>
        <ChevronDown size={16} className="shrink-0" aria-hidden />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Escolher modelo">
        <label className="flex items-center gap-2 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 focus-within:border-[var(--text-dark-secondary)]">
          <Search size={16} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            aria-label="Buscar modelo"
            placeholder="Buscar por nome ou identificador"
            className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none"
          />
        </label>
        <div className="my-3 max-h-[44dvh] overflow-y-auto">
          {!filtered.length && (
            <p role="status" className="p-3 text-sm">
              Nenhum modelo encontrado.
            </p>
          )}
          {filtered.map((group) => (
            <section key={group.title}>
              <h3 className="px-3 pb-1 pt-3 text-xs font-medium text-[var(--text-dark-secondary)]">
                {group.title}
              </h3>
              {group.options.map((m) => (
                <button
                  type="button"
                  key={m.key}
                  aria-pressed={value === m.key}
                  onClick={() => choose(m.key)}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-[var(--surface-dark-bg)] aria-pressed:bg-[var(--surface-dark-elevated)]"
                >
                  <span className="min-w-0 break-words">
                    {m.label}
                    {m.key.startsWith("custom:") && m.id !== m.label && (
                      <span className="block text-xs text-[var(--text-dark-secondary)]">
                        {m.id}
                      </span>
                    )}
                  </span>
                  {value === m.key && (
                    <Check size={16} className="shrink-0" aria-hidden />
                  )}
                </button>
              ))}
            </section>
          ))}
        </div>
        <div className="border-t border-[var(--surface-dark-border)] pt-2">
          <button
            type="button"
            aria-pressed={value === "local"}
            onClick={() => choose("local")}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl p-3 text-left hover:bg-[var(--surface-dark-elevated)]"
          >
            <CircleHelp size={20} aria-hidden />
            <span className="flex-1 text-sm font-medium">
              Ajuda local
              <span className="block text-xs font-normal text-[var(--text-dark-secondary)]">
                Como usar o Caderno e resolver problemas
              </span>
            </span>
            {value === "local" && <Check size={16} aria-hidden />}
          </button>
        </div>
      </Modal>
    </>
  );
}

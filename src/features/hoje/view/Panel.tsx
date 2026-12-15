"use client";

import { useState, type ReactNode } from "react";
import { PANEL_SECTION_NAMES, type PanelLayout } from "../model/todayTypes";
import { useHojeViewModel } from "../viewmodel/useHojeViewModel";

export function Panel({ sections }: { sections: ReactNode[] }) {
  const [
    { userEmail },
    { getDefaultPanelLayout, normalizePanelLayout, movePanelSection, togglePanelSection },
  ] = useHojeViewModel();
  const key = "caderno-painel:" + userEmail;
  const [layout, setLayout] = useState<PanelLayout>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      return normalizePanelLayout(saved);
    } catch {
      return getDefaultPanelLayout();
    }
  });
  const [warning, setWarning] = useState("");
  const { order, hidden } = layout;

  function save(next: PanelLayout) {
    setLayout(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      setWarning("A disposição vale até recarregar esta página.");
    }
  }

  return (
    <>
      <details className="mb-5 text-sm">
        <summary className="w-fit cursor-pointer py-2 font-medium">
          Personalizar Hoje
        </summary>
        <div className="max-w-lg divide-y divide-[var(--surface-dark-border)]">
          {order.map((id, i) => (
            <div key={id} className="flex flex-wrap items-center gap-2">
              <label className="flex flex-1 items-center gap-2 py-2">
                <input
                  type="checkbox"
                  checked={!hidden.includes(id)}
                  disabled={!hidden.includes(id) && hidden.length === order.length - 1}
                  onChange={(e) => save(togglePanelSection(layout, id, e.target.checked))}
                />
                {PANEL_SECTION_NAMES[id]}
              </label>
              {[-1, 1].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  className="size-11 cursor-pointer disabled:opacity-30"
                  disabled={i + delta < 0 || i + delta >= order.length}
                  aria-label={(delta < 0 ? "Subir " : "Descer ") + PANEL_SECTION_NAMES[id]}
                  onClick={() => save(movePanelSection(layout, i, delta))}
                >
                  {delta < 0 ? "↑" : "↓"}
                </button>
              ))}
            </div>
          ))}
          <button
            type="button"
            className="cursor-pointer py-3 underline"
            onClick={() => save(getDefaultPanelLayout())}
          >
            Restaurar disposição inicial
          </button>
          {warning && <p role="status">{warning}</p>}
        </div>
      </details>
      {order
        .filter((id) => !hidden.includes(id))
        .map((id) => (
          <div className="mb-5 empty:hidden" key={id}>
            {sections[id]}
          </div>
        ))}
    </>
  );
}

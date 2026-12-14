"use client";
import { useEffect, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Card } from "@/shared/ui";

const defaults = { theme: "grafite", shortcut: "k", first: "/hoje" };
export function usePreferences() {
  const { state } = useCaderno();
  const key = "caderno-prefs:" + state.user.email;
  const [value, setValue] = useState(defaults);
  useEffect(() => {
    const read = () => {
      try { setValue({ ...defaults, ...JSON.parse(localStorage.getItem(key) || "{}") }); }
      catch { setValue(defaults); }
    };
    read();
    window.addEventListener("caderno-prefs", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("caderno-prefs", read);
      window.removeEventListener("storage", read);
    };
  }, [key]);
  return { value, save(patch: Partial<typeof defaults>) {
    localStorage.setItem(key, JSON.stringify({ ...value, ...patch }));
    window.dispatchEvent(new Event("caderno-prefs"));
  } };
}

export function Preferences() {
  const { value, save } = usePreferences();
  const input = "mt-2 block w-full min-w-0 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3 text-sm";
  return <Card className="p-4 sm:p-6">
    <h2 className="font-semibold">Personalização neste navegador</h2>
    <div className="mt-4 grid gap-4 text-xs sm:grid-cols-3">
      <label>Tema do painel<select className={input} value={value.theme} onChange={e => save({ theme:e.target.value })}>
        <option value="claro">Claro</option><option value="grafite">Grafite</option><option value="preto">Preto intenso</option><option value="contraste">Alto contraste</option>
      </select></label>
      <label>Primeiro módulo do menu<select className={input} value={value.first} onChange={e => save({ first:e.target.value })}>
        {["Hoje","Chat","Agenda","Foco","Hábitos","Ideias","Metas","Biblioteca"].map(name =>
          <option key={name} value={"/" + name.toLowerCase().replace("á","a")}>{name}</option>)}
      </select></label>
      <label>Atalho de busca<select className={input} value={value.shortcut} onChange={e => save({ shortcut:e.target.value })}>
        <option value="k">Ctrl / ⌘ + K</option><option value="j">Ctrl / ⌘ + J</option><option value="off">Desativado</option>
      </select></label>
    </div>
  </Card>;
}

import { useEffect, useState } from "react";
import { Button } from "@/shared/ui";

export function Push() {
  const [active,setActive] = useState(false);
  const [status,setStatus] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    if ("PushManager" in window) fetch("/api/push").then(res => res.json()).then(d => setActive(d.enabled)).catch(() => setStatus("Conexão indisponível."));
  },[]);
  async function toggle() {
    if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
      setStatus("Este navegador não oferece notificações em segundo plano.");
      return;
    }
    setBusy(true);
    try {
      if (!active && await Notification.requestPermission() !== "granted") throw Error();
      const registration = await navigator.serviceWorker.getRegistration("/");
      if (!registration?.active) throw Error();
      const manager = registration.pushManager;
      let sub = await manager.getSubscription();
      if (!active && !sub) {
        const {key} = await (await fetch("/api/push")).json();
        sub = await manager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      }
      const response = await fetch("/api/push",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(active ? {disable:true} : sub)});
      if (!response.ok) throw Error();
      if (active) await sub?.unsubscribe();
      setActive(!active);
      setStatus(active ? "Envios desativados." : "Lembretes ativados enquanto a sessão estiver válida.");
    } catch { setStatus("Confira a permissão de notificações e se o aplicativo está instalado e conectado."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-2 text-xs">
    <p>Com o app fechado, receba avisos de tarefas no horário, hábitos diários às 19h e metas às segundas às 9h (São Paulo).</p>
    <Button size="sm" variant="secondary" aria-pressed={active} disabled={busy} onClick={toggle}>{active ? "Desativar push" : "Ativar push"}</Button>
    <p role="status">{status}</p>
  </div>;
}

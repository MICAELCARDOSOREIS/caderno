export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.NEXT_PHASE === "phase-production-build") return;
    const { notifyDue } = await import("./shared/server/push");
    const tick = () => notifyDue().catch(() => console.warn("Falha ao verificar lembretes."));
    setInterval(tick, 30000).unref();
  }
}

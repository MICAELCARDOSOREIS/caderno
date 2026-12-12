export function EditorialPaperBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Base de contraste sutil */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_25%,#1e1e1e_0%,#121212_65%)]" />
      {/* Folhas de papel escuro sobrepostas (referência editorial do PDF) */}
      <div
        className="absolute -top-24 right-[-8%] h-[135%] w-[52%] rotate-[18deg] border border-white/[0.04] bg-[#171717] shadow-[-24px_0_48px_rgba(0,0,0,0.45)]"
      />
      <div
        className="absolute -top-12 right-[-16%] h-[130%] w-[44%] rotate-[12deg] border border-white/[0.05] bg-[#1b1b1b] shadow-[-24px_0_48px_rgba(0,0,0,0.55)]"
      />
    </div>
  );
}

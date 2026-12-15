"use client";

import { Button, Modal } from "@/shared/ui";
import { useRecoveryViewModel } from "@/features/shell/viewmodel/useRecoveryViewModel";

export function RecoveryModal({ onClose }: { onClose: () => void }) {
  const [{ code, busy, error }, { issueCode }] = useRecoveryViewModel();

  return (
    <Modal open title="Recuperação da conta" onClose={onClose}>
      {code ? (
        <div role="status">
          Guarde este código em um local seguro. Ele só aparece agora e permite trocar a senha uma vez.
          <code className="my-4 block select-all break-all rounded-xl bg-[var(--surface-dark-bg)] p-4">
            {code}
          </code>
          <Button onClick={onClose}>Concluir</Button>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            const rawPassword = new FormData(event.currentTarget).get("password");
            await issueCode(typeof rawPassword === "string" ? rawPassword : "");
          }}
        >
          <p className="text-sm text-[var(--text-dark-secondary)]">
            Gere um código para usar em “Esqueci minha senha”. Ele substitui
            qualquer código anterior.
          </p>
          <label className="block">
            Senha atual
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              minLength={8}
              className="mt-2 block w-full rounded-xl border p-3"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button disabled={busy} type="submit">
            {busy ? "Gerando…" : "Gerar código"}
          </Button>
        </form>
      )}
    </Modal>
  );
}

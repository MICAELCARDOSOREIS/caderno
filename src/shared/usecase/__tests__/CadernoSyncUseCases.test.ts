import { MemoryCadernoDataSource } from "@/shared/infra/datasources/MemoryCadernoDataSource";
import { AuthError, ConflictError, ValidationError } from "@/shared/model/errors/DomainErrors";
import { INITIAL_CADERNO_STATE } from "@/shared/lib/seed";
import { CadernoSyncUseCases } from "@/shared/usecase/CadernoSyncUseCases";

describe("CadernoSyncUseCases", () => {
  it("autentica, salva com incremento de revisão e limpa na saída", async () => {
    const useCases = new CadernoSyncUseCases(new MemoryCadernoDataSource());

    const session = await useCases.authenticate({
      email: "micael@example.com",
      password: "segredo-super-seguro",
      name: "Micael",
    });

    expect(session.state.user.authenticated).toBe(true);
    expect(session.state.user.email).toBe("micael@example.com");
    expect(session.revision).toBe(1);

    const nextRevision = await useCases.saveState(session.state, session.revision);
    expect(nextRevision).toBe(2);

    await expect(useCases.saveState(session.state, 1)).rejects.toThrow(ConflictError);

    await useCases.logout();
    const fallback = await useCases.loadSession({
      fallbackOnUnauthorized: {
        state: { ...INITIAL_CADERNO_STATE, user: { name: "", email: "", authenticated: false } },
        revision: 0,
      },
    });
    expect(fallback.state.user.authenticated).toBe(false);
  });

  it("rejeita salvamento não autenticado e revisão inválida", async () => {
    const useCases = new CadernoSyncUseCases(new MemoryCadernoDataSource());
    const unauthState = {
      ...INITIAL_CADERNO_STATE,
      user: { name: "", email: "", authenticated: false },
    };

    await expect(useCases.saveState(unauthState, 0)).rejects.toThrow(AuthError);
    await expect(
      useCases.saveState(
        { ...unauthState, user: { name: "Micael", email: "m@a.com", authenticated: true } },
        -1,
      ),
    ).rejects.toThrow(ValidationError);
  });

  it("purga anexos da lixeira validando dono e revisão", async () => {
    const seeded = {
      ...INITIAL_CADERNO_STATE,
      user: { name: "Micael", email: "m@a.com", authenticated: true },
      library: [
        {
          id: "doc-1",
          title: "PDF",
          subtitle: "Apostila",
          addedLabel: "Hoje",
          type: "Documento" as const,
          category: "Estudo",
          fileId: "file-1",
          trashed: true,
        },
      ],
    };
    const useCases = new CadernoSyncUseCases(
      new MemoryCadernoDataSource({ state: seeded, revision: 3 }),
    );

    const updated = await useCases.purgeLibraryFiles({
      ownerEmail: "m@a.com",
      fileIds: ["file-1"],
      revision: 3,
    });
    expect(updated.revision).toBe(4);
    expect(updated.state.library).toHaveLength(0);
  });
});

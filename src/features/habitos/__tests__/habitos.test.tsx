import { act, render, screen, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { HabitosView, calculateHabitsProgress } from "@/features/habitos";

vi.mock("next/navigation", () => ({
  usePathname: () => "/habitos",
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

function renderHabitos() {
  return render(
    <CadernoProvider>
      <HabitosView />
    </CadernoProvider>
  );
}

describe("Feature F6 — Hábitos", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("mantém o histórico ao virar o dia em São Paulo", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-12T02:59:50Z"));
      renderHabitos();
      fireEvent.click(screen.getByRole("button", { name: "Marcar como concluído" }));
      act(() => { vi.advanceTimersByTime(30000); });
      const checkbox = screen.getByRole("checkbox", { name: "Marcar Leitura 20 min como concluído" });
      expect(checkbox).toHaveAttribute("aria-checked", "false");
      fireEvent.click(checkbox);
      expect(screen.getByText("Sequência de 2 dias")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("calcula corretamente o progresso diário dos hábitos", () => {
    expect(calculateHabitsProgress([])).toEqual({
      total: 0,
      completedCount: 0,
      remainingCount: 0,
      percentage: 0,
    });

    expect(
      calculateHabitsProgress([
        {
          id: "1",
          title: "Água 2L",
          description: "Beber água",
          frequency: "Diário",
          completedToday: true,
        },
        {
          id: "2",
          title: "Leitura",
          description: "Ler",
          frequency: "Diário",
          completedToday: false,
        },
      ])
    ).toEqual({
      total: 2,
      completedCount: 1,
      remainingCount: 1,
      percentage: 50,
    });

    expect(
      calculateHabitsProgress([
        {
          id: "1",
          title: "Água 2L",
          description: "Beber água",
          frequency: "Diário",
          completedToday: true,
        },
      ])
    ).toEqual({
      total: 1,
      completedCount: 1,
      remainingCount: 0,
      percentage: 100,
    });
  });

  it("exibe progresso inicial e lista de hábitos do seed", () => {
    renderHabitos();

    expect(
      screen.getByRole("heading", { name: "Hábitos", level: 1 })
    ).toBeInTheDocument();
    expect(screen.getByText("1 de 2 concluídos")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(
      screen.getByText("Falta 1 hábito para completar suas metas de hoje.")
    ).toBeInTheDocument();

    expect(screen.getByText("Água 2L")).toBeInTheDocument();
    expect(screen.getByText("Concluído hoje")).toBeInTheDocument();
    expect(screen.getByText("Leitura 20 min")).toBeInTheDocument();
    expect(screen.getByText("Ainda não concluído")).toBeInTheDocument();
  });

  it("alterna conclusão do hábito e atualiza o progresso em tempo real", () => {
    renderHabitos();

    fireEvent.click(
      screen.getByRole("button", { name: "Marcar como concluído" })
    );

    expect(screen.getByText("2 de 2 concluídos")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(
      screen.getByText("Todas as metas de hoje concluídas!")
    ).toBeInTheDocument();

    const desmarcarButtons = screen.getAllByRole("button", {
      name: "Desmarcar",
    });
    expect(desmarcarButtons).toHaveLength(2);

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Desmarcar Água 2L" })
    );

    expect(screen.getByText("1 de 2 concluídos")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
  });

  it("cria um novo hábito pelo modal e recalcula o progresso", () => {
    renderHabitos();

    fireEvent.click(screen.getByRole("button", { name: "Novo hábito" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Título do hábito"), {
      target: { value: "Meditar 10 min" },
    });
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "Respiração consciente pela manhã." },
    });
    fireEvent.click(screen.getByRole("radio", { name: "Semanal" }));
    fireEvent.click(screen.getByRole("button", { name: "Criar hábito" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Meditar 10 min")).toBeInTheDocument();
    expect(
      screen.getByText("Respiração consciente pela manhã.")
    ).toBeInTheDocument();
    expect(screen.getByText("Semanal")).toBeInTheDocument();

    expect(screen.getByText("1 de 3 concluídos")).toBeInTheDocument();
    expect(screen.getByText("33%")).toBeInTheDocument();
    expect(
      screen.getByText("Faltam 2 hábitos para completar suas metas de hoje.")
    ).toBeInTheDocument();
  });
});

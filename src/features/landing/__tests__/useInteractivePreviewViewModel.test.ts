import { act, renderHook } from "@testing-library/react";
import {
  INITIAL_PREVIEW_AGENDA,
  INITIAL_PREVIEW_HABITS,
} from "../model/landingData";
import { useFocusTimerViewModel } from "../viewmodel/useFocusTimerViewModel";
import {
  useInteractivePreviewViewModel,
  usePreviewItemsViewModel,
} from "../viewmodel/useInteractivePreviewViewModel";

describe("useInteractivePreviewViewModel", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("alterna aba ativa, filtra compromissos e calcula estatísticas derivadas", () => {
    const { result } = renderHook(() =>
      useInteractivePreviewViewModel({
        habits: INITIAL_PREVIEW_HABITS,
        agenda: INITIAL_PREVIEW_AGENDA,
        isFocusRunning: false,
      }),
    );

    expect(result.current.view).toBe("hoje");
    expect(result.current.filter).toBe("tudo");
    expect(result.current.visibleAgenda).toHaveLength(3);
    expect(result.current.completedHabits).toBe(1);
    expect(result.current.habitPercent).toBe(50);
    expect(result.current.completedCount).toBe(1);
    expect(result.current.pendingAgendaCount).toBe(2);
    expect(result.current.focusRunning).toBe(false);

    act(() => {
      result.current.setFilter("trabalho");
    });
    expect(result.current.filter).toBe("trabalho");
    expect(result.current.visibleAgenda).toHaveLength(2);
    expect(result.current.completedCount).toBe(1);

    act(() => {
      result.current.setFilter("pessoal");
    });
    expect(result.current.visibleAgenda).toHaveLength(1);
    expect(result.current.completedCount).toBe(0);

    act(() => {
      result.current.setView("diario");
    });
    expect(result.current.view).toBe("diario");
  });

  it("alterna conclusão de hábitos e itens da agenda em usePreviewItemsViewModel", () => {
    const { result } = renderHook(() => usePreviewItemsViewModel());

    expect(result.current.habits[0].completed).toBe(true);
    expect(result.current.habits[1].completed).toBe(false);

    act(() => {
      result.current.handleToggleHabit("habit-water");
      result.current.handleToggleHabit("habit-read");
    });

    expect(result.current.habits[0].completed).toBe(false);
    expect(result.current.habits[1].completed).toBe(true);

    act(() => {
      result.current.handleToggleAgenda("agenda-2");
    });

    const agenda2 = result.current.agenda.find((item) => item.id === "agenda-2");
    expect(agenda2?.completed).toBe(true);
  });

  it("inicia, decrementa, pausa e reinicia o cronômetro em useFocusTimerViewModel", () => {
    jest.useFakeTimers();
    const { result } = renderHook(() => useFocusTimerViewModel(120));

    expect(result.current.formattedTime).toBe("02:00");
    expect(result.current.isRunning).toBe(false);
    expect(result.current.hasElapsed).toBe(false);
    expect(result.current.progressPercent).toBe(0);

    act(() => {
      result.current.handleToggleTimer();
    });
    expect(result.current.isRunning).toBe(true);

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(result.current.secondsLeft).toBe(117);
    expect(result.current.formattedTime).toBe("01:57");
    expect(result.current.hasElapsed).toBe(true);
    expect(result.current.progressPercent).toBe(3);

    act(() => {
      result.current.handleToggleTimer();
    });
    expect(result.current.isRunning).toBe(false);

    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(result.current.secondsLeft).toBe(117);

    act(() => {
      result.current.handleResetTimer();
    });
    expect(result.current.secondsLeft).toBe(120);
    expect(result.current.formattedTime).toBe("02:00");
    expect(result.current.hasElapsed).toBe(false);
  });
});

import React from "react";
import { act, fireEvent, renderHook, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CadernoProvider, useCaderno } from "./caderno-store";
import { FocusClock, useFocusTimer } from "./focus-clock";

afterEach(() => {
  sessionStorage.clear();
  vi.useRealTimers();
});

it("desfaz exclusões em sequência sem sobrescrever uma edição posterior", () => {
  const { result } = renderHook(useCaderno, { wrapper: CadernoProvider });
  const task = result.current.state.tasks[0];
  act(() => result.current.addTaskSubtask(task.id, "Revisar"));
  const before = result.current.state;
  act(() => result.current.deleteTaskSubtask(task.id, before.tasks[0].subtasks![0].id));
  act(() => result.current.deleteTask(task.id));
  act(() => result.current.deleteGoal(before.goals[0].id));
  act(() => result.current.deleteHabit(before.habits[0].id));
  act(() => result.current.deleteIdea(before.ideas[0].id));
  act(() => result.current.toggleTask(before.tasks[1].id));
  for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
  const restored = result.current.state;
  expect(restored.tasks[0]).toEqual(before.tasks[0]);
  expect(restored.tasks[1].completed).toBe(!before.tasks[1].completed);
  expect(restored.goals).toEqual(before.goals);
  expect(restored.habits).toEqual(before.habits);
  expect(restored.ideas).toEqual(before.ideas);
});

it("retoma pelo prazo da conta certa e preserva o término", () => {
  vi.useFakeTimers();
  const mount = (account: string) => renderHook(useFocusTimer, {
    wrapper: ({ children }) => <FocusClock minutes={1} account={account}>{children}</FocusClock>,
  });
  const first = mount("a");
  act(() => first.result.current.start());
  first.unmount();
  vi.advanceTimersByTime(12000);
  const other = mount("b");
  expect(other.result.current.status).toBe("idle");
  other.unmount();
  const back = mount("a");
  expect(back.result.current.secondsLeft).toBe(48);
  act(() => vi.advanceTimersByTime(48000));
  back.unmount();
  expect(mount("a").result.current.status).toBe("completed");
});

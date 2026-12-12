import { expect, it } from "vitest";
import { getTodayISO, getShortDateLabel } from "./date";

it("vira o ano à meia-noite de São Paulo", () => {
  expect(getTodayISO(new Date("2027-01-01T02:59:59Z"))).toBe("2026-12-31");
  const midnight = new Date("2027-01-01T03:00:00Z");
  expect(getTodayISO(midnight)).toBe("2027-01-01");
  expect(getShortDateLabel(midnight)).toBe("1 jan");
});

import { describe, expect, it } from "vitest";
import { addDays, daysRun, lastMeasuredDay } from "@/lib/workspace/selectors";

describe("dates on the printed plan", () => {
  it("counts the start as day 1, so day 30 is 29 days later", () => {
    expect(lastMeasuredDay("2026-12-12")).toBe("2027-01-10");
    expect(daysRun("2026-12-12", lastMeasuredDay("2026-12-12"))).toBe(30);
  });

  it("crosses months and leap days without shifting", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2026-03-07", 1)).toBe("2026-03-08");
  });
});

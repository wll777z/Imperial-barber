import { describe, expect, it } from "vitest";
import { availableSlots } from "../../src/lib/available-slots";

const args = {
  date: "2026-12-07",
  hours: [
    { professional_id: "ruan", opens: "09:00:00", closes: "12:00:00" },
    { professional_id: "ruan", opens: "13:00:00", closes: "15:00:00" },
  ],
  occupied: [
    {
      professional_id: "ruan",
      starts_at: "2026-12-07T13:00:00Z",
      ends_at: "2026-12-07T14:00:00Z",
    },
  ],
  durationMinutes: 60,
  stepMinutes: 30,
  earliest: Date.parse("2026-12-07T11:45:00Z"),
};

describe("admin slot suggestions", () => {
  it("excludes any overlap, respects the lunch break and allows adjacent slots", () => {
    expect(availableSlots(args).map((s) => s.startsAt)).toEqual([
      "2026-12-07T12:00:00.000Z",
      "2026-12-07T14:00:00.000Z",
      "2026-12-07T16:00:00.000Z",
      "2026-12-07T16:30:00.000Z",
      "2026-12-07T17:00:00.000Z",
    ]);
  });
  it("rounds minimum notice to the next slot and handles overlapping work windows", () => {
    const slots = availableSlots({
      ...args,
      earliest: Date.parse("2026-12-07T16:00:01Z"),
      hours: [...args.hours, args.hours[1]],
    });
    expect(slots.map((s) => s.startsAt)).toEqual([
      "2026-12-07T16:30:00.000Z",
      "2026-12-07T17:00:00.000Z",
    ]);
  });
});

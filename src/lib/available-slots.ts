import type { Slot } from "./domain";
import { brasiliaTimestamp } from "./format";

type WorkingHours = { professional_id: string; opens: string; closes: string };
type OccupiedTime = {
  professional_id: string;
  starts_at: string;
  ends_at: string;
};

export function availableSlots({
  date,
  hours,
  occupied,
  durationMinutes,
  stepMinutes,
  earliest,
}: {
  date: string;
  hours: WorkingHours[];
  occupied: OccupiedTime[];
  durationMinutes: number;
  stepMinutes: number;
  earliest: number;
}): Slot[] {
  const dayStart = Date.parse(brasiliaTimestamp(date, "00:00"));
  const step = stepMinutes * 60_000;
  const duration = durationMinutes * 60_000;
  const intervals = occupied.map((row) => ({
    who: row.professional_id,
    from: Date.parse(row.starts_at),
    until: Date.parse(row.ends_at),
  }));
  const slots = new Map<string, Slot>();
  for (const hoursRow of hours) {
    const professionalId = hoursRow.professional_id;
    const opens = Date.parse(brasiliaTimestamp(date, hoursRow.opens));
    const closes =
      hoursRow.closes === "24:00:00"
        ? dayStart + 86_400_000
        : Date.parse(brasiliaTimestamp(date, hoursRow.closes));
    const first =
      dayStart +
      Math.ceil((Math.max(opens, earliest) - dayStart) / step) * step;
    for (let starts = first; starts + duration <= closes; starts += step) {
      const ends = starts + duration;
      if (
        intervals.some(
          (i) => i.who === professionalId && i.from < ends && i.until > starts,
        )
      )
        continue;
      const startsAt = new Date(starts).toISOString();
      slots.set(`${professionalId}/${startsAt}`, {
        professionalId,
        startsAt,
        endsAt: new Date(ends).toISOString(),
      });
    }
  }
  return [...slots.values()].sort((a, b) =>
    a.startsAt.localeCompare(b.startsAt),
  );
}

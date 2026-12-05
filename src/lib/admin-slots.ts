import "server-only";
import type { requireAdmin } from "./auth";
import { addCalendarDays, brasiliaTimestamp, todaySP } from "./format";
import { availableSlots } from "./available-slots";
import { defaultSettings } from "./defaults";
import { slotSchema } from "./validation";
import { z } from "zod";

type AdminDb = Awaited<ReturnType<typeof requireAdmin>>["db"];

export async function adminSlots(db: AdminDb, query: URLSearchParams) {
  const bookingId = z.uuid().nullable().parse(query.get("bookingId"));
  const date = z.iso.date().parse(query.get("date"));
  const [settings, booking] = await Promise.all([
    db.from("site_settings").select("content").single(),
    bookingId
      ? db
          .from("bookings")
          .select("id,professional_id,duration_minutes")
          .eq("id", bookingId)
          .eq("status", "confirmed")
          .maybeSingle()
      : null,
  ]);
  if (settings.error || booking?.error) throw settings.error || booking?.error;
  if (bookingId && !booking?.data) return [];
  const config = { ...defaultSettings, ...settings.data.content };
  const today = todaySP();
  if (date < today || date > addCalendarDays(today, config.horizonDays))
    return [];

  let professionalIds: string[];
  let durationMinutes: number;
  if (booking?.data) {
    professionalIds = [booking.data.professional_id];
    durationMinutes = booking.data.duration_minutes;
  } else {
    const p = slotSchema.parse({
      serviceId: query.get("serviceId"),
      professionalId: query.get("professionalId") || null,
      date,
    });
    const [service, links] = await Promise.all([
      db
        .from("services")
        .select("duration_minutes")
        .eq("id", p.serviceId)
        .eq("active", true)
        .maybeSingle(),
      db
        .from("professional_services")
        .select("professional_id,professionals!inner(active)")
        .eq("service_id", p.serviceId)
        .eq("professionals.active", true),
    ]);
    if (service.error || links.error) throw service.error || links.error;
    if (!service.data) return [];
    durationMinutes = service.data.duration_minutes;
    professionalIds = links.data
      .map((row) => row.professional_id)
      .filter((id) => !p.professionalId || p.professionalId === id);
  }
  if (!professionalIds.length) return [];
  const dayStart = brasiliaTimestamp(date, "00:00");
  const dayEnd = brasiliaTimestamp(addCalendarDays(date, 1), "00:00");
  let reservations = db
    .from("bookings")
    .select("professional_id,starts_at,ends_at")
    .in("professional_id", professionalIds)
    .eq("status", "confirmed")
    .lt("starts_at", dayEnd)
    .gt("ends_at", dayStart);
  if (bookingId) reservations = reservations.neq("id", bookingId);
  const [hours, blocks, bookings] = await Promise.all([
    db
      .from("working_hours")
      .select("professional_id,opens,closes")
      .in("professional_id", professionalIds)
      .eq("weekday", new Date(dayStart).getUTCDay()),
    db
      .from("schedule_blocks")
      .select("professional_id,starts_at,ends_at")
      .in("professional_id", professionalIds)
      .lt("starts_at", dayEnd)
      .gt("ends_at", dayStart),
    reservations,
  ]);
  if (hours.error || blocks.error || bookings.error)
    throw hours.error || blocks.error || bookings.error;
  return availableSlots({
    date,
    hours: hours.data,
    occupied: [...blocks.data, ...bookings.data],
    durationMinutes,
    stepMinutes: config.stepMinutes,
    earliest: Date.now() + config.leadMinutes * 60_000,
  });
}

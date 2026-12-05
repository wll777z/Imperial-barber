import { ok, errorResponse } from "@/lib/api";
import { slotSchema } from "@/lib/validation";
import { limitRequest, rpc } from "@/lib/booking-service";
export async function GET(r: Request) {
  try {
    const q = new URL(r.url).searchParams;
    const p = slotSchema.parse({
      serviceIds: (q.get("serviceIds") || q.get("serviceId") || "").split(","),
      days: q.get("days") || 1,
      professionalId: q.get("professionalId") || null,
      date: q.get("date"),
    });
    await limitRequest(r, "slots", 120);
    return ok(
      await rpc("list_service_slots", {
        p_ids: p.serviceIds,
        p_days: p.days,
        p_professional_id: p.professionalId,
        p_date: p.date,
      }),
    );
  } catch (e) {
    return errorResponse(e);
  }
}

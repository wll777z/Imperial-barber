import Brand from "@/components/site/brand";
import { BookingLauncher } from "@/features/booking/wizard";
import { getPublicContent } from "@/lib/content";

export const dynamic = "force-dynamic";
export const metadata = { title: "Agendamento online | Imperial Barber" };

export default async function SchedulePage() {
  const content = await getPublicContent();
  const { settings } = content;
  return (
    <main className="booking-landing">
      <Brand logoUrl={settings.logoUrl} />
      <div>
        <p className="eyebrow">IMPERIAL BARBER</p>
        <h1>Agendamento online</h1>
        <p>Escolha os seus serviços e consulte os horários da equipe.</p>
        <BookingLauncher startOpen content={content}>
          Consultar horários
        </BookingLauncher>
      </div>
    </main>
  );
}

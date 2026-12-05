import { BookingPage } from "@/features/booking/wizard";
import { getPublicContent } from "@/lib/content";

export const metadata = {
  title: "Agendar horário | Imperial Barber",
  description:
    "Escolha seu serviço, profissional e horário na Imperial Barber.",
};

export const dynamic = "force-dynamic";

export default async function Page() {
  return (
    <main className="booking-page">
      <a className="text-button" href="/">
        Voltar ao site
      </a>
      <BookingPage content={await getPublicContent()} />
    </main>
  );
}

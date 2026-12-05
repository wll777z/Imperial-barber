import type { BookingReceipt } from "@/lib/domain";
import { formatAppointment, formatMoney } from "@/lib/format";

const calendarTime = (date: Date) =>
  date.toISOString().replace(/[-:]|\.\d{3}/g, "");
const escapeText = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n|\r/g, "\\n")
    .replace(/[;,]/g, "\\$&");
const fold = (line: string) => {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      parts.push(current);
      current = " ";
      size = 1;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n");
};

export function saveAppointment(receipt: BookingReceipt, brand: string) {
  const starts = new Date(receipt.startsAt);
  const ends = new Date(starts.getTime() + receipt.durationMinutes * 60_000);
  const calendar = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Imperial Barber//Agendamentos//PT-BR",
    "BEGIN:VEVENT",
    `UID:${receipt.code}@imperial-barber`,
    `DTSTAMP:${calendarTime(new Date())}`,
    `DTSTART:${calendarTime(starts)}`,
    `DTEND:${calendarTime(ends)}`,
    "SUMMARY:" + escapeText(brand + " · " + receipt.serviceName),
    "DESCRIPTION:" +
      escapeText("Reserva " + receipt.code + " · " + receipt.professionalName),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([calendar], { type: "text/calendar;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "imperial-barber-" + receipt.code + ".ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function receiptWhatsApp(
  receipt: BookingReceipt,
  phone: string,
  brand: string,
) {
  const digits = phone.replace(/\D/g, "");
  const number =
    digits.length === 10 || digits.length === 11 ? "55" + digits : digits;
  if (!/^\d{12,15}$/.test(number)) return null;
  const text = [
    "Reserva confirmada · " + brand,
    "Código: " + receipt.code,
    "Serviços: " + receipt.serviceName,
    "Profissional: " + receipt.professionalName,
    "Data e hora: " + formatAppointment(receipt.startsAt),
    "Valor: " + formatMoney(receipt.priceCents),
  ].join("\n");
  return "https://wa.me/" + number + "?text=" + encodeURIComponent(text);
}

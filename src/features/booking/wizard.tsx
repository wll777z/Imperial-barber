"use client";
import { useState, useRef, useEffect, useId } from "react";
import {
  X,
  ArrowRight,
  Check,
  CalendarDays,
  Scissors,
  User,
  Clock,
  Copy,
  CheckCircle2,
} from "lucide-react";
import type { PublicContent, BookingReceipt, ApiResult } from "@/lib/domain";
import { formatMoney, formatAppointment, todaySP } from "@/lib/format";
import { SlotPicker } from "./slot-picker";
import { customerSchema } from "@/lib/validation";
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  const body: ApiResult<T> = await r.json();
  if (!body.ok) throw new Error(body.error.message);
  return body.data;
}
export function BookingLauncher({
  content,
  serviceId,
  professionalId,
  children,
  className = "button",
}: {
  content: PublicContent;
  serviceId?: string;
  professionalId?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open && (
        <BookingDialog
          content={content}
          initialServiceId={serviceId}
          initialProfessionalId={professionalId}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
export function BookingPage({ content }: { content: PublicContent }) {
  return <BookingDialog content={content} />;
}

function BookingDialog({
  content: c,
  initialServiceId,
  initialProfessionalId,
  onClose,
}: {
  content: PublicContent;
  initialServiceId?: string;
  initialProfessionalId?: string;
  onClose?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const preferred = c.professionals.find((p) => p.id === initialProfessionalId);
  const [serviceId, setServiceId] = useState(
    initialServiceId ||
      c.services.find((s) => preferred?.serviceIds.includes(s.id))?.id ||
      c.services[0]?.id ||
      "",
  );
  const [professionalId, setProfessionalId] = useState(
    preferred?.serviceIds.includes(serviceId) ? preferred.id : "",
  );
  const [date, setDate] = useState(todaySP());
  const [slot, setSlot] = useState("");
  const [revision, setRevision] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);
  const submitting = useRef(false);
  const [copied, setCopied] = useState(false);
  const service = c.services.find((s) => s.id === serviceId);
  const pros = c.professionals.filter((p) => p.serviceIds.includes(serviceId));
  const ready = c.configured && c.settings.bookingEnabled;
  const chosenPro =
    pros.find((p) => p.id === professionalId) ??
    (pros.length === 1 ? pros[0] : undefined);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !service || !slot || !consent || !ready) return;
    const customer = customerSchema.safeParse({ name, phone });
    if (!customer.success) {
      setError("Confira seu nome e informe um telefone com DDD.");
      return;
    }
    submitting.current = true;
    setLoading(true);
    setError("");
    try {
      const result = await api<BookingReceipt>("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId,
          professionalId: chosenPro?.id ?? null,
          startsAt: slot,
          customer: customer.data,
          consent: true,
        }),
      });
      setReceipt(result);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Não foi possível confirmar a reserva.",
      );
      setSlot("");
      setRevision((n) => n + 1);
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }
  const form = (
    <div className="dialog-content">
      <div className="dialog-header">
        <div>
          <p className="eyebrow dark">IMPERIAL BARBER</p>
          <h2 id={titleId}>
            {receipt ? "Seu momento está reservado." : "Reserve seu horário"}
          </h2>
        </div>
        {onClose && (
          <button
            className="icon-button"
            onClick={onClose}
            disabled={loading}
            aria-label="Fechar agendamento"
          >
            <X size={22} />
          </button>
        )}
      </div>
      {receipt ? (
        <div className="booking-success">
          <CheckCircle2 size={52} />
          <h3>Esperamos por você!</h3>
          <p>
            Reserva <strong>#{receipt.code}</strong>
          </p>
          <div className="booking-summary">
            <p>
              <Scissors size={18} />
              {receipt.serviceName}
            </p>
            <p>
              <User size={18} />
              {receipt.professionalName}
            </p>
            <p>
              <CalendarDays size={18} />
              {formatAppointment(receipt.startsAt)}
            </p>
            <p>
              <Clock size={18} />
              {receipt.durationMinutes} minutos ·{" "}
              {formatMoney(receipt.priceCents)}
            </p>
          </div>
          <p>
            Guarde seu link privado para consultar, remarcar ou cancelar. Ele
            não será enviado automaticamente por mensagem.
          </p>
          <a
            className="button"
            href={`/agendamento/${receipt.managementToken}`}
          >
            Acompanhar minha reserva <ArrowRight size={16} />
          </a>
          <button
            className="text-button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  `${location.origin}/agendamento/${receipt.managementToken}`,
                );
                setCopied(true);
              } catch {
                setError("Abra a reserva e copie o endereço do navegador.");
              }
            }}
          >
            <Copy size={15} />
            {copied ? "Link copiado" : "Copiar link privado"}
          </button>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
        </div>
      ) : (
        <form className="quick-booking" onSubmit={confirm}>
          <p className="field-caption">
            Agende sem criar conta. Informe seu nome e WhatsApp para confirmar.
          </p>
          {!ready && (
            <p className="notice">
              O agendamento ainda não está disponível. A barbearia está
              preparando sua agenda.
            </p>
          )}
          {c.services.length > 0 && (
            <label className="field">
              Serviço
              <select
                value={serviceId}
                disabled={loading}
                onChange={(event) => {
                  setServiceId(event.target.value);
                  setProfessionalId("");
                  setSlot("");
                  setError("");
                }}
              >
                {c.services.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {service && (
            <p className="field-caption">
              <strong>{formatMoney(service.priceCents)}</strong> ·{" "}
              {service.durationMinutes} min
              {pros.length === 1 && ` · ${pros[0].name}`}
            </p>
          )}
          {pros.length > 1 && (
            <label className="field">
              Profissional
              <select
                value={chosenPro?.id ?? ""}
                disabled={loading}
                onChange={(event) => {
                  setProfessionalId(event.target.value);
                  setSlot("");
                  setError("");
                }}
              >
                <option value="">Primeiro disponível</option>
                {pros.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {ready && service && pros.length === 0 && (
            <p className="empty-state">
              Nenhum profissional disponível para este serviço.
            </p>
          )}
          {ready && service && pros.length > 0 && (
            <SlotPicker
              endpoint={`/api/slots?serviceId=${service.id}&professionalId=${chosenPro?.id ?? ""}`}
              date={date}
              onDateChange={(day) => {
                setDate(day);
                setError("");
              }}
              value={slot}
              onChange={(time) => {
                setSlot(time);
                setError("");
              }}
              horizonDays={c.settings.horizonDays}
              revision={revision}
              disabled={loading}
            />
          )}
          {slot && (
            <>
              <div className="customer-fields">
                <label className="field">
                  Seu nome
                  <input
                    required
                    autoComplete="name"
                    maxLength={120}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </label>
                <label className="field">
                  Telefone / WhatsApp
                  <input
                    required
                    type="tel"
                    autoComplete="tel"
                    maxLength={25}
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="(11) 99999-9999"
                  />
                </label>
              </div>
              <label className="consent">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                />
                <span>
                  Concordo com a{" "}
                  <a
                    href="/privacidade"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    política de privacidade
                  </a>{" "}
                  e com o uso dos dados para meu atendimento.
                </span>
              </label>
              <p className="field-caption">
                {formatAppointment(slot)} · Pagamento na barbearia
              </p>
            </>
          )}
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          {slot && (
            <div className="dialog-footer">
              <button className="button" disabled={!consent || loading}>
                {loading ? "Confirmando…" : "Confirmar reserva"}{" "}
                <Check size={17} />
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
  if (!onClose)
    return (
      <section className="booking-inline" aria-labelledby={titleId}>
        {form}
      </section>
    );
  return (
    <dialog
      ref={ref}
      className="booking-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (submitting.current) event.preventDefault();
        else onClose?.();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !submitting.current) onClose?.();
      }}
    >
      {form}
    </dialog>
  );
}

"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  Scissors,
  User,
  X,
} from "lucide-react";
import Brand from "@/components/site/brand";
import type {
  ApiErrorCode,
  ApiResult,
  BookingReceipt,
  PublicContent,
  Slot,
} from "@/lib/domain";
import {
  formatAppointment,
  formatMoney,
  formatTime,
  todaySP,
} from "@/lib/format";
import { customerSchema } from "@/lib/validation";
import { addDays, BookingCalendar, monthInfo } from "./calendar";
import { receiptWhatsApp, saveAppointment } from "./receipt";

const labels = [
  "Serviços",
  "Profissional",
  "Data e hora",
  "Identificação",
  "Confirmar",
];
class RequestError extends Error {
  constructor(
    message: string,
    public code: ApiErrorCode,
  ) {
    super(message);
  }
}
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body: ApiResult<T> = await response.json();
  if (!body.ok) throw new RequestError(body.error.message, body.error.code);
  return body.data;
}

function phoneMask(value: string) {
  const raw = value.replace(/\D/g, "");
  const digits = (
    raw.length > 11 && raw.startsWith("55") ? raw.slice(2) : raw
  ).slice(0, 11);
  if (!digits) return "";
  if (digits.length < 3) return "(" + digits;
  const part = digits.slice(2);
  const split = digits.length === 11 ? 5 : 4;
  return (
    "(" +
    digits.slice(0, 2) +
    ") " +
    part.slice(0, split) +
    (part.length > split ? "-" + part.slice(split) : "")
  );
}

function nonce() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

export function BookingLauncher({
  content,
  serviceId,
  professionalId,
  children,
  className = "button",
  startOpen = false,
}: {
  content: PublicContent;
  serviceId?: string;
  professionalId?: string;
  children: React.ReactNode;
  className?: string;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  return (
    <>
      <button className={className} type="button" onClick={() => setOpen(true)}>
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

function BookingDialog({
  content: c,
  initialServiceId,
  initialProfessionalId,
  onClose,
}: {
  content: PublicContent;
  initialServiceId?: string;
  initialProfessionalId?: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const submitting = useRef(false);
  const draft = useRef<{ payload: string; key: string } | null>(null);
  const titleId = useId();
  const today = todaySP();
  const preferred = c.professionals.find((p) => p.id === initialProfessionalId);
  const initial =
    c.services.find((s) => s.id === initialServiceId)?.id ||
    c.services.find((s) => preferred?.serviceIds.includes(s.id))?.id;
  const [ids, setIds] = useState<string[]>(initial ? [initial] : []);
  const [professionalId, setProfessional] = useState(preferred?.id || "");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [days, setDays] = useState<string[]>([]);
  const [calendarBusy, setCalendarBusy] = useState(false);
  const [slotBusy, setSlotBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");
  const [availabilityError, setAvailabilityError] = useState("");
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);
  const [copied, setCopied] = useState(false);
  const selected = c.services.filter((s) => ids.includes(s.id));
  const pros = c.professionals.filter((p) =>
    ids.every((id) => p.serviceIds.includes(id)),
  );
  const pro = pros.find((p) => p.id === professionalId);
  const price = selected.reduce((sum, s) => sum + s.priceCents, 0);
  const duration = selected.reduce((sum, s) => sum + s.durationMinutes, 0);
  const ready = c.configured && c.settings.bookingEnabled;
  const query =
    "/api/slots?" +
    new URLSearchParams({
      serviceIds: ids.join(","),
      professionalId: pro?.id || "",
    });
  const info = monthInfo(month);
  const last = addDays(today, c.settings.horizonDays);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
      opener?.focus();
    };
  }, []);
  useEffect(() => {
    if (step > 0) stepHeading.current?.focus();
  }, [step]);
  useEffect(() => {
    if (step !== 2 || !ready) return;
    const controller = new AbortController();
    setCalendarBusy(true);
    setAvailabilityError("");
    api<string[]>(query + "&date=" + info.first + "&days=" + info.days, {
      signal: controller.signal,
    })
      .then((value) => {
        if (!controller.signal.aborted) setDays(value);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setAvailabilityError(
            "Não foi possível consultar os dias disponíveis.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setCalendarBusy(false);
      });
    return () => controller.abort();
  }, [step, ready, query, info.first, info.days, retry]);
  useEffect(() => {
    if (step !== 2 || !ready || !date) return;
    const controller = new AbortController();
    setSlotBusy(true);
    api<Slot[]>(query + "&date=" + date, { signal: controller.signal })
      .then((value) => {
        if (!controller.signal.aborted) setSlots(value);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setAvailabilityError("Não foi possível consultar os horários.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setSlotBusy(false);
      });
    return () => controller.abort();
  }, [step, ready, query, date, retry]);

  function resetAvailability() {
    setDate("");
    setSlot("");
    setSlots([]);
    setDays([]);
  }
  function toggle(id: string) {
    const next = ids.includes(id)
      ? ids.filter((value) => value !== id)
      : [...ids, id];
    setIds(next);
    if (!pro || !next.every((value) => pro.serviceIds.includes(value)))
      setProfessional("");
    resetAvailability();
  }
  function advance() {
    setError("");
    if (
      step === 3 &&
      (name.trim().split(/\s+/).length < 2 ||
        !customerSchema.safeParse({ name, phone }).success)
    ) {
      setError("Informe seu nome completo e um telefone com DDD.");
      return;
    }
    setStep(step + 1);
  }
  async function confirm() {
    if (submitting.current || !ready || !consent || !slot || !ids.length)
      return;
    submitting.current = true;
    setLoading(true);
    setError("");
    try {
      const input = {
        serviceIds: ids,
        professionalId: pro?.id || null,
        startsAt: slot,
        customer: { name, phone },
        notes,
        consent: true,
      };
      const payload = JSON.stringify(input);
      if (draft.current?.payload !== payload)
        draft.current = { payload, key: nonce() };
      const response = await api<BookingReceipt>("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, requestKey: draft.current.key }),
      });
      setReceipt(response);
    } catch (e) {
      const changed =
        e instanceof RequestError &&
        (e.code === "CONFLICT" ||
          e.code === "TOO_LATE" ||
          e.code === "NOT_FOUND");
      setError(
        e instanceof RequestError
          ? e.message
          : "A conexão caiu. Você pode tentar confirmar o mesmo pedido novamente.",
      );
      if (changed) {
        setSlot("");
        setStep(2);
        setRetry((v) => v + 1);
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }
  const distinct = [...new Map(slots.map((s) => [s.startsAt, s])).values()];
  const whatsApp =
    receipt && receiptWhatsApp(receipt, c.settings.phone, c.settings.brandName);
  return (
    <dialog
      ref={dialog}
      className="booking-dialog booking-premium"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting.current) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting.current)
          onClose();
      }}
    >
      <div className="dialog-content">
        <div className="dialog-header">
          <div className="booking-brand-title">
            <Brand small logoUrl={c.settings.logoUrl} />
            <h2 id={titleId}>
              {receipt ? "Seu momento está reservado." : "Reserve seu horário"}
            </h2>
          </div>
          <button
            className="icon-button"
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Fechar agendamento"
          >
            <X size={22} />
          </button>
        </div>
        {receipt ? (
          <div className="booking-success">
            <CheckCircle2 size={44} />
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
                {receipt.durationMinutes} min ·{" "}
                {formatMoney(receipt.priceCents)}
              </p>
            </div>
            <div className="receipt-actions">
              <button
                className="button button-muted"
                onClick={() => saveAppointment(receipt, c.settings.brandName)}
              >
                <CalendarDays size={17} />
                Salvar na agenda
              </button>
              {whatsApp && (
                <a
                  className="button button-muted"
                  href={whatsApp}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={17} />
                  Enviar comprovante pelo WhatsApp
                </a>
              )}
              <a
                className="button"
                href={`/agendamento/${receipt.managementToken}`}
              >
                Acompanhar minha reserva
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
                    setError("Abra o acompanhamento para copiar o endereço.");
                  }
                }}
              >
                <Copy size={15} />
                {copied ? "Link copiado" : "Copiar link privado"}
              </button>
            </div>
            <p>
              Guarde o link privado para consultar, remarcar ou cancelar a
              reserva.
            </p>
          </div>
        ) : (
          <>
            <ol className="wizard-steps">
              {labels.map((label, i) => (
                <li
                  key={label}
                  className={i === step ? "current" : i < step ? "done" : ""}
                  aria-current={i === step ? "step" : undefined}
                >
                  <span>{i < step ? <Check size={14} /> : i + 1}</span>
                  <small>{label}</small>
                </li>
              ))}
            </ol>
            {!ready && (
              <p className="notice">
                O agendamento ainda não está disponível. A barbearia está
                preparando sua agenda.
              </p>
            )}
            <div className="wizard-body">
              {step === 0 && (
                <>
                  <h3 ref={stepHeading} tabIndex={-1}>
                    Escolha até oito serviços
                  </h3>
                  <div className="choice-list">
                    {c.services.map((s) => (
                      <label
                        key={s.id}
                        className={`choice ${ids.includes(s.id) ? "selected" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={ids.includes(s.id)}
                          disabled={!ids.includes(s.id) && ids.length >= 8}
                          onChange={() => toggle(s.id)}
                        />
                        <span>
                          <strong>{s.name}</strong>
                          <small>{s.description}</small>
                        </span>
                        <span className="choice-price">
                          <strong>{formatMoney(s.priceCents)}</strong>
                          <small>{s.durationMinutes} min</small>
                        </span>
                      </label>
                    ))}
                  </div>
                  <p className="booking-total" aria-live="polite">
                    {selected.length} serviço(s) · {duration} min ·{" "}
                    {formatMoney(price)}
                  </p>
                </>
              )}
              {step === 1 && (
                <>
                  <h3 ref={stepHeading} tabIndex={-1}>
                    Com quem você quer agendar?
                  </h3>
                  {!!pros.length && (
                    <div className="choice-list">
                      <label className={`choice ${!pro ? "selected" : ""}`}>
                        <input
                          type="radio"
                          name="professional"
                          checked={!pro}
                          onChange={() => {
                            setProfessional("");
                            resetAvailability();
                          }}
                        />
                        <span>
                          <strong>Sem preferência</strong>
                          <small>
                            Primeiro profissional disponível para todos os
                            serviços.
                          </small>
                        </span>
                      </label>
                      {pros.map((p) => (
                        <label
                          key={p.id}
                          className={`choice ${p.id === pro?.id ? "selected" : ""}`}
                        >
                          <input
                            type="radio"
                            name="professional"
                            checked={p.id === pro?.id}
                            onChange={() => {
                              setProfessional(p.id);
                              resetAvailability();
                            }}
                          />
                          {p.imageUrl && (
                            <img
                              className="choice-avatar"
                              src={p.imageUrl}
                              alt=""
                            />
                          )}
                          <span>
                            <strong>{p.name}</strong>
                            <small>{p.specialty}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                  {!pros.length && (
                    <p className="empty-state">
                      Nenhum profissional atende todos os serviços selecionados.
                      Volte e ajuste a seleção.
                    </p>
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  <h3 ref={stepHeading} tabIndex={-1}>
                    Escolha a data e o horário
                  </h3>
                  <BookingCalendar
                    month={month}
                    setMonth={(value) => {
                      setMonth(value);
                      resetAvailability();
                    }}
                    available={days}
                    selected={date}
                    select={(value) => {
                      setDate(value);
                      setSlot("");
                      setSlots([]);
                      setAvailabilityError("");
                    }}
                    min={today}
                    max={last}
                    loading={calendarBusy}
                  />
                  <p className="field-caption">
                    Horários de Brasília. Dias sem vagas ficam desativados.
                  </p>
                  {(calendarBusy || slotBusy) && (
                    <p role="status">Consultando disponibilidade…</p>
                  )}
                  {availabilityError && (
                    <p role="status">
                      {availabilityError}{" "}
                      <button
                        className="text-button"
                        onClick={() => setRetry((v) => v + 1)}
                      >
                        Tentar novamente
                      </button>
                    </p>
                  )}
                  {!calendarBusy && !days.length && !availabilityError && (
                    <p className="empty-state">Nenhuma vaga neste mês.</p>
                  )}
                  {date && !slotBusy && (
                    <div className="slots-grid">
                      {distinct.map((s) => (
                        <button
                          key={s.startsAt}
                          className={`slot ${slot === s.startsAt ? "selected" : ""}`}
                          aria-pressed={slot === s.startsAt}
                          onClick={() => setSlot(s.startsAt)}
                        >
                          {formatTime(s.startsAt)}
                        </button>
                      ))}
                      {!distinct.length && !availabilityError && (
                        <p className="empty-state">Sem horários nesta data.</p>
                      )}
                    </div>
                  )}
                </>
              )}
              {step === 3 && (
                <>
                  <h3 ref={stepHeading} tabIndex={-1}>
                    Seus dados
                  </h3>
                  <div className="customer-fields">
                    <label className="field">
                      Seu nome completo
                      <input
                        autoComplete="name"
                        maxLength={120}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                    <label className="field">
                      Telefone / WhatsApp
                      <input
                        type="tel"
                        autoComplete="tel-national"
                        value={phone}
                        onChange={(e) => setPhone(phoneMask(e.target.value))}
                        placeholder="(11) 99999-9999"
                      />
                    </label>
                    <label className="field full-width">
                      Observações (opcional)
                      <textarea
                        rows={3}
                        maxLength={500}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </label>
                  </div>
                </>
              )}
              {step === 4 && (
                <>
                  <h3 ref={stepHeading} tabIndex={-1}>
                    Confira os detalhes
                  </h3>
                  <div className="booking-summary">
                    {selected.map((s) => (
                      <p key={s.id}>
                        <Scissors size={17} />
                        <span>
                          {s.name}
                          <small>{s.durationMinutes} min</small>
                        </span>
                        <strong>{formatMoney(s.priceCents)}</strong>
                      </p>
                    ))}
                    <p>
                      <Clock size={17} />
                      {duration} min · {formatMoney(price)}
                    </p>
                    <p>
                      <CalendarDays size={17} />
                      {slot && formatAppointment(slot)}
                    </p>
                    <p>
                      <User size={17} />
                      {pro?.name || "Primeiro profissional disponível"}
                    </p>
                    <p>
                      {name} · {phone}
                    </p>
                    {notes && <p>{notes}</p>}
                  </div>
                  <label className="consent">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    <span>
                      Concordo com o uso dos meus dados para este atendimento e
                      com a{" "}
                      <a href="/privacidade" target="_blank" rel="noreferrer">
                        política de privacidade
                      </a>
                      .
                    </span>
                  </label>
                </>
              )}
            </div>
            <div role="alert" className="form-error">
              {error}
            </div>
            <div className="dialog-footer">
              {step > 0 ? (
                <button
                  className="button button-muted"
                  onClick={() => {
                    setStep(step - 1);
                    setError("");
                  }}
                  disabled={loading}
                >
                  <ArrowLeft size={16} />
                  Voltar
                </button>
              ) : (
                <span>Pagamento no estabelecimento.</span>
              )}
              {step < 4 ? (
                <button
                  className="button"
                  onClick={advance}
                  disabled={
                    !ids.length ||
                    (step === 1 && (!pros.length || !ready)) ||
                    (step === 2 && (!slot || slotBusy || calendarBusy))
                  }
                >
                  Próximo <ArrowRight size={16} />
                </button>
              ) : (
                <button
                  className="button"
                  onClick={confirm}
                  disabled={!consent || !ready || loading}
                >
                  {loading ? "Confirmando…" : "Confirmar reserva"}{" "}
                  <Check size={17} />
                </button>
              )}
            </div>
          </>
        )}
        {receipt && error && <p role="status">{error}</p>}
      </div>
    </dialog>
  );
}

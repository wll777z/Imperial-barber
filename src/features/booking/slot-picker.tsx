"use client";

import { useEffect, useState } from "react";
import type { ApiResult, Slot } from "@/lib/domain";
import { addCalendarDays, formatTime, todaySP } from "@/lib/format";

export function SlotPicker({
  endpoint,
  value,
  onChange,
  date,
  onDateChange,
  horizonDays = 180,
  revision = 0,
  disabled = false,
}: {
  endpoint: string;
  value: string;
  onChange: (value: string) => void;
  date: string;
  onDateChange: (date: string) => void;
  horizonDays?: number;
  revision?: number;
  disabled?: boolean;
}) {
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    times: string[];
    error?: string;
  }>();
  const today = todaySP();
  const lastDate = addCalendarDays(today, horizonDays);
  const valid = date >= today && date <= lastDate;
  const key = `${endpoint}/${date}/${revision}/${retry}`;
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    const query = new URL(endpoint, window.location.origin);
    query.searchParams.set("date", date);
    async function load() {
      try {
        const response = await fetch(query, {
          cache: "no-store",
          signal: controller.signal,
        });
        const body: ApiResult<Slot[]> = await response.json();
        if (!body.ok) throw Error(body.error.message);
        const times = [
          ...new Set(body.data.map((s) => new Date(s.startsAt).toISOString())),
        ];
        if (!controller.signal.aborted) setResult({ key, times });
      } catch (error) {
        if (!controller.signal.aborted)
          setResult({
            key,
            times: [],
            error:
              error instanceof Error
                ? error.message
                : "Falha ao consultar horários.",
          });
      }
    }
    void load();
    return () => controller.abort();
  }, [endpoint, date, key, valid]);

  const current = result?.key === key ? result : undefined;
  return (
    <fieldset className="availability-picker" disabled={disabled}>
      <label className="field">
        Escolha a data
        <input
          type="date"
          value={date}
          min={today}
          max={lastDate}
          onChange={(event) => {
            onChange("");
            onDateChange(event.target.value);
          }}
        />
      </label>
      <p className="field-caption">Horário de Brasília</p>
      {!valid ? (
        <p className="empty-state">
          Escolha uma data dentro do período disponível.
        </p>
      ) : !current ? (
        <p role="status" className="empty-state">
          Consultando horários…
        </p>
      ) : current.error ? (
        <p role="alert" className="form-error">
          {current.error}
        </p>
      ) : current.times.length ? (
        <div
          className="slots-grid"
          role="group"
          aria-label="Horários disponíveis"
        >
          {current.times.map((time) => (
            <button
              key={time}
              type="button"
              aria-pressed={value === time}
              className={value === time ? "slot selected" : "slot"}
              onClick={() => onChange(time)}
            >
              {formatTime(time)}
            </button>
          ))}
        </div>
      ) : (
        <p role="status" className="empty-state">
          Nenhum horário disponível nesta data.
        </p>
      )}
      {valid && current && (
        <button
          type="button"
          className="text-button"
          onClick={() => {
            onChange("");
            setRetry((n) => n + 1);
          }}
        >
          Atualizar horários
        </button>
      )}
    </fieldset>
  );
}

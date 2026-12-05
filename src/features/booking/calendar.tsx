"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

export function addDays(date: string, count: number) {
  const day = new Date(date + "T00:00:00Z");
  day.setUTCDate(day.getUTCDate() + count);
  return day.toISOString().slice(0, 10);
}

export function monthInfo(month: string) {
  const date = new Date(month + "-01T00:00:00Z");
  return {
    first: month + "-01",
    weekday: date.getUTCDay(),
    label: new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(date),
    days: new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate(),
  };
}

function moveMonth(month: string, count: number) {
  const date = new Date(month + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + count);
  return date.toISOString().slice(0, 7);
}

export function BookingCalendar({
  month,
  setMonth,
  available,
  selected,
  select,
  min,
  max,
  loading,
}: {
  month: string;
  setMonth: (month: string) => void;
  available: string[];
  selected: string;
  select: (date: string) => void;
  min: string;
  max: string;
  loading: boolean;
}) {
  const info = monthInfo(month);
  const days = new Set(available);
  const previous = moveMonth(month, -1);
  const next = moveMonth(month, 1);
  return (
    <div
      className="booking-calendar"
      aria-label="Escolha a data"
      aria-busy={loading}
    >
      <div className="calendar-heading">
        <button
          className="slot"
          type="button"
          aria-label="Mês anterior"
          disabled={previous < min.slice(0, 7)}
          onClick={() => setMonth(previous)}
        >
          <ChevronLeft size={19} />
        </button>
        <strong aria-live="polite">{info.label}</strong>
        <button
          className="slot"
          type="button"
          aria-label="Próximo mês"
          disabled={next > max.slice(0, 7)}
          onClick={() => setMonth(next)}
        >
          <ChevronRight size={19} />
        </button>
      </div>
      <div className="calendar-grid">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((day, index) => (
          <span key={index} aria-hidden="true">
            {day}
          </span>
        ))}
        {Array.from({ length: info.weekday }, (_, index) => (
          <span key={index + "-gap"} aria-hidden="true" />
        ))}
        {Array.from({ length: info.days }, (_, index) => {
          const value = addDays(info.first, index);
          const label = new Intl.DateTimeFormat("pt-BR", {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          }).format(new Date(value + "T00:00:00Z"));
          return (
            <button
              type="button"
              key={value}
              className="slot"
              aria-label={label}
              data-date={value}
              aria-pressed={value === selected}
              disabled={loading || !days.has(value)}
              onClick={() => select(value)}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

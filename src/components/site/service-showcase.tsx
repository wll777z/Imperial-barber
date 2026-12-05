"use client";

import { useState } from "react";
import { ArrowUpRight, Clock, Scissors } from "lucide-react";
import { BookingLauncher } from "@/features/booking/wizard";
import type { PublicContent } from "@/lib/domain";
import { formatMoney } from "@/lib/format";
import { servicePhoto } from "@/lib/site-media";

export default function ServiceShowcase({
  content,
}: {
  content: PublicContent;
}) {
  const [selectedId, setSelectedId] = useState(content.services[0]?.id);
  const service =
    content.services.find((entry) => entry.id === selectedId) ??
    content.services[0];
  if (!service) return null;

  const photo = servicePhoto(service);

  return (
    <div className="service-showcase">
      <ul className="service-picker" aria-label="Serviços do catálogo">
        {content.services.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              aria-pressed={entry.id === service.id}
              aria-controls="service-detail"
              onClick={() => setSelectedId(entry.id)}
            >
              <span>{entry.name}</span>
              <strong>{formatMoney(entry.priceCents)}</strong>
            </button>
          </li>
        ))}
      </ul>
      <article
        id="service-detail"
        className="service-detail"
        aria-live="polite"
      >
        <div key={service.id} className="service-feature">
          {photo ? (
            <img
              src={photo}
              alt=""
              width={360}
              height={420}
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="service-emblem" aria-hidden="true">
              <Scissors strokeWidth={1} />
            </div>
          )}
          <div className="service-feature-copy">
            <h3>{service.name}</h3>
            {service.description && <p>{service.description}</p>}
            <div className="service-feature-meta">
              <strong>{formatMoney(service.priceCents)}</strong>
              <span>
                <Clock size={16} aria-hidden="true" /> {service.durationMinutes}{" "}
                min
              </span>
            </div>
          </div>
        </div>
        <BookingLauncher content={content} serviceId={service.id}>
          {content.settings.serviceCta}{" "}
          <ArrowUpRight size={17} aria-hidden="true" />
        </BookingLauncher>
      </article>
    </div>
  );
}

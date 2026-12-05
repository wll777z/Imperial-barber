"use client";
import { useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  Users,
  Scissors,
  Wallet,
  Plus,
  Search,
} from "lucide-react";
import type { BookingView, SiteSettings } from "@/lib/domain";
import {
  formatMoney,
  formatAppointment,
  formatTime,
  todaySP,
  startOfWeek,
} from "@/lib/format";
import { useAdmin, Feedback, EditorDialog, SaveButton } from "./ui";
import { adminRequest } from "./client";
import Catalog from "./catalog";
import Availability from "./availability";
import ContentEditor from "./content-editor";
export type RawService = {
  id: string;
  name: string;
  description: string;
  price_cents: number;
  duration_minutes: number;
  image_url: string | null;
  active: boolean;
  sort_order: number;
};
export type RawProfessional = {
  id: string;
  name: string;
  specialty: string;
  image_url: string | null;
  active: boolean;
  sort_order: number;
  serviceIds: string[];
};
const titles: Record<string, [string, string]> = {
  painel: [
    "Visão geral",
    "Tudo o que você precisa para cuidar do seu negócio.",
  ],
  agenda: ["Agendamentos", "Cada cliente, no seu melhor horário."],
  clientes: ["Clientes", "Conheça quem faz parte da sua história."],
  servicos: ["Serviços", "Seu talento, apresentado em cada cuidado."],
  equipe: ["Profissionais", "As mãos por trás de cada transformação."],
  disponibilidade: [
    "Disponibilidade",
    "Organize jornadas, pausas e momentos de descanso.",
  ],
  conteudo: [
    "Conteúdo do site",
    "A personalidade da Imperial, em cada detalhe.",
  ],
  configuracoes: ["Configurações", "Deixe o atendimento do seu jeito."],
};
export default function AdminWorkspace({ section }: { section: string }) {
  return (
    <>
      <div className="admin-page-title">
        <div>
          <p className="eyebrow dark">IMPERIAL BARBER / GESTÃO</p>
          <h1>{titles[section][0]}</h1>
          <p>{titles[section][1]}</p>
        </div>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-button"
        >
          Ver site <ArrowUpRight size={16} />
        </a>
      </div>
      {section === "painel" ? (
        <Dashboard />
      ) : section === "agenda" ? (
        <Agenda />
      ) : section === "clientes" ? (
        <Customers />
      ) : section === "servicos" || section === "equipe" ? (
        <Catalog type={section === "servicos" ? "services" : "professionals"} />
      ) : section === "disponibilidade" ? (
        <Availability />
      ) : (
        <ContentEditor settingsOnly={section === "configuracoes"} />
      )}
    </>
  );
}
function Dashboard() {
  const { data, error, loading } = useAdmin<{
    today: number;
    customers: number;
    services: number;
    revenue: number;
    forecast?: { day: number; week: number; month: number };
    next: BookingView[];
    chart: { date: string; count: number }[];
  }>("overview");
  const max = Math.max(1, ...(data?.chart || []).map((x) => x.count));
  return (
    <>
      <Feedback error={error} loading={loading} />
      {data && (
        <>
          <div className="metric-grid">
            {[
              [CalendarDays, "Agendamentos hoje", data.today],
              [Users, "Clientes únicos", data.customers],
              [Scissors, "Serviços ativos", data.services],
              [
                Wallet,
                "Faturamento previsto · dia",
                formatMoney(data.forecast?.day ?? 0),
              ],
              [
                Wallet,
                "Faturamento previsto · semana",
                formatMoney(data.forecast?.week ?? 0),
              ],
              [
                Wallet,
                "Faturamento previsto · mês",
                formatMoney(data.forecast?.month ?? 0),
              ],
            ].map(([Icon, label, value]) => {
              const I = Icon as typeof Users;
              return (
                <article className="metric" key={String(label)}>
                  <I size={18} />
                  <p>{String(label)}</p>
                  <strong>{String(value)}</strong>
                </article>
              );
            })}
          </div>
          <div className="dashboard-grid">
            <section className="admin-card">
              <div className="card-heading">
                <h2>A semana em números</h2>
                <span>Últimos 7 dias</span>
              </div>
              <div className="chart-wrap">
                <svg
                  viewBox="0 0 600 180"
                  role="img"
                  aria-label="Agendamentos dos últimos sete dias"
                >
                  {[0, 1, 2, 3].map((i) => (
                    <line
                      key={i}
                      x1="20"
                      y1={20 + i * 45}
                      x2="580"
                      y2={20 + i * 45}
                      stroke="#e6e1d5"
                      strokeDasharray="4 4"
                    />
                  ))}
                  <polyline
                    fill="none"
                    stroke="#b78b3c"
                    strokeWidth="3"
                    points={data.chart
                      .map(
                        (d, i) =>
                          `${20 + i * 93},${155 - (d.count / max) * 125}`,
                      )
                      .join(" ")}
                  />
                  {data.chart.map((d, i) => (
                    <circle
                      key={d.date}
                      cx={20 + i * 93}
                      cy={155 - (d.count / max) * 125}
                      r="4"
                      fill="#b78b3c"
                    />
                  ))}
                </svg>
                <div className="chart-labels">
                  {data.chart.map((d) => (
                    <span key={d.date}>
                      {new Date(d.date).toLocaleDateString("pt-BR", {
                        timeZone: "UTC",
                        weekday: "short",
                      })}
                      <strong>{d.count}</strong>
                    </span>
                  ))}
                </div>
              </div>
              <p className="field-caption">
                O gráfico mostra reservas não canceladas. A previsão de
                faturamento soma reservas confirmadas e atendimentos concluídos.
              </p>
            </section>
            <section className="admin-card">
              <div className="card-heading">
                <h2>Próximos clientes</h2>
                <a href="/admin/agenda">
                  Ver agenda <ArrowUpRight size={13} />
                </a>
              </div>
              {data.next.length ? (
                data.next.map((b) => (
                  <div className="upcoming-row" key={b.id}>
                    <span>{formatTime(b.startsAt)}</span>
                    <div>
                      <strong>{b.customerName}</strong>
                      <small>
                        {b.serviceName} · {b.professionalName}
                      </small>
                    </div>
                    <span className="status-badge">Confirmado</span>
                  </div>
                ))
              ) : (
                <p className="empty-state">
                  Sua próxima história começa com um agendamento.
                </p>
              )}
            </section>
          </div>
          <section className="admin-card setup-reminder">
            <div>
              <h2>Seu site, sempre atualizado.</h2>
              <p>
                Configure sua equipe, seus horários e seus contatos antes de
                abrir a agenda.
              </p>
            </div>
            <a className="button" href="/admin/configuracoes">
              Revisar configurações <ArrowUpRight size={15} />
            </a>
          </section>
        </>
      )}
    </>
  );
}
const statusLabels = {
  confirmed: "Confirmado",
  cancelled: "Cancelado",
  completed: "Concluído",
  no_show: "Não compareceu",
};
export function BookingTable({
  items,
  onEdit,
}: {
  items: BookingView[];
  onEdit?: (v: BookingView) => void;
}) {
  return (
    <div className="table-scroll">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Data e hora</th>
            <th>Cliente</th>
            <th>Serviço / profissional</th>
            <th>Valor</th>
            <th>Status</th>
            {onEdit && <th />}
          </tr>
        </thead>
        <tbody>
          {items.map((b) => (
            <tr key={b.id}>
              <td>{formatAppointment(b.startsAt)}</td>
              <td>
                <strong>{b.customerName}</strong>
                <small>{b.customerPhone}</small>
              </td>
              <td>
                {b.serviceName}
                <small>{b.professionalName}</small>
              </td>
              <td>{formatMoney(b.priceCents)}</td>
              <td>
                <span className={`status-badge status-${b.status}`}>
                  {statusLabels[b.status]}
                </span>
              </td>
              {onEdit && (
                <td>
                  <button className="text-button" onClick={() => onEdit(b)}>
                    Gerenciar
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!items.length && (
        <p className="empty-state">Nenhum agendamento encontrado.</p>
      )}
    </div>
  );
}
function Agenda() {
  const [date, setDate] = useState(todaySP());
  const [period, setPeriod] = useState<"1" | "7">("1");
  const [pro, setPro] = useState("");
  const [status, setStatus] = useState("");
  const [offset, setOffset] = useState(0);
  const [edit, setEdit] = useState<BookingView | null>(null);
  const [create, setCreate] = useState(false);
  const { data, error, loading, reload } = useAdmin<{
    items: BookingView[];
    total: number;
  }>(
    `bookings?date=${date}&days=${period}&professionalId=${pro}&status=${status}&offset=${offset}`,
  );
  const { data: pros } = useAdmin<RawProfessional[]>("professionals");
  return (
    <>
      <div className="admin-toolbar">
        <div className="filters">
          <label>
            {period === "7" ? "Início da semana" : "Data"}
            <input
              type="date"
              value={date}
              onChange={(e) => {
                if (e.target.value)
                  setDate(
                    period === "7"
                      ? startOfWeek(e.target.value)
                      : e.target.value,
                  );
                setOffset(0);
              }}
            />
          </label>
          <label>
            Visualização
            <select
              value={period}
              onChange={(e) => {
                const next = e.target.value === "7" ? "7" : "1";
                setPeriod(next);
                if (next === "7") setDate(startOfWeek(date));
                setOffset(0);
              }}
            >
              <option value="1">Diária</option>
              <option value="7">Semanal</option>
            </select>
          </label>
          <label>
            Profissional
            <select
              value={pro}
              onChange={(e) => {
                setPro(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">Todos</option>
              {pros?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">Todos</option>
              {Object.entries(statusLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="button" onClick={() => setCreate(true)}>
          <Plus size={16} />
          Novo agendamento
        </button>
      </div>
      <Feedback error={error} loading={loading} />
      {data && (
        <section className="admin-card">
          <BookingTable items={data.items} onEdit={setEdit} />
          <Pagination offset={offset} total={data.total} change={setOffset} />
        </section>
      )}
      {edit && (
        <BookingEditor
          b={edit}
          onClose={() => setEdit(null)}
          onSave={() => {
            setEdit(null);
            reload();
          }}
        />
      )}
      {create && (
        <ManualBooking
          onClose={() => setCreate(false)}
          onSave={() => {
            setCreate(false);
            reload();
          }}
        />
      )}
    </>
  );
}
function BookingEditor({
  b,
  onClose,
  onSave,
}: {
  b: BookingView;
  onClose: () => void;
  onSave: () => void;
}) {
  const [status, setStatus] = useState(b.status);
  const [newTime, setNewTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <EditorDialog title={`Reserva #${b.code}`} onClose={onClose}>
      <div className="booking-summary">
        <p>
          {b.customerName} · {b.customerPhone}
        </p>
        <p>
          {b.serviceName} · {b.professionalName}
        </p>
        <p>
          {formatAppointment(b.startsAt)} · {formatMoney(b.priceCents)}
        </p>
        {b.customerEmail && <p>{b.customerEmail}</p>}
        {b.notes && <p>Observações · {b.notes}</p>}
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (status === "cancelled" && !confirm("Cancelar esta reserva?"))
            return;
          setBusy(true);
          try {
            await adminRequest("bookings", {
              id: b.id,
              data: {
                status,
                ...(newTime
                  ? { startsAt: new Date(newTime + ":00-03:00").toISOString() }
                  : {}),
              },
            });
            onSave();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Falha ao salvar.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="field">
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
          >
            {Object.entries(statusLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Remarcar para (horário de Brasília)
          <input
            type="datetime-local"
            value={newTime}
            onChange={(e) => setNewTime(e.target.value)}
          />
        </label>
        <p className="field-caption">
          Deixe a data vazia para manter o horário. Preço e duração originais
          serão preservados.
        </p>
        <Feedback error={error} />
        <SaveButton busy={busy} />
      </form>
    </EditorDialog>
  );
}
function ManualBooking({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: () => void;
}) {
  const { data: services } = useAdmin<RawService[]>("services");
  const { data: pros } = useAdmin<RawProfessional[]>("professionals");
  const [sid, setSid] = useState("");
  const [pid, setPid] = useState("");
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <EditorDialog title="Novo agendamento" onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await adminRequest("booking-create", {
              serviceId: sid,
              professionalId: pid || null,
              startsAt: new Date(date + ":00-03:00").toISOString(),
              customer: { name, phone, email },
              consent: true,
            });
            onSave();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Falha ao reservar.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="field">
          Serviço
          <select
            required
            value={sid}
            onChange={(e) => {
              setSid(e.target.value);
              setPid("");
            }}
          >
            <option value="">Selecione</option>
            {services
              ?.filter((s) => s.active)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {formatMoney(s.price_cents)}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          Profissional
          <select value={pid} onChange={(e) => setPid(e.target.value)}>
            <option value="">Qualquer disponível</option>
            {pros
              ?.filter((p) => p.active && p.serviceIds.includes(sid))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          Data e hora · Brasília
          <input
            type="datetime-local"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="field">
          Nome do cliente
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          Telefone
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
          />
        </label>
        <label className="field">
          Email (opcional)
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <p className="field-caption">
          Crie a reserva com ciência do cliente. As mesmas regras de
          disponibilidade e antecedência se aplicam.
        </p>
        <Feedback error={error} />
        <SaveButton busy={busy} />
      </form>
    </EditorDialog>
  );
}
function Customers() {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(
    null,
  );
  const { data, error, loading } = useAdmin<{
    items: { id: string; name: string; phone: string; email: string | null }[];
    total: number;
  }>(`customers?q=${encodeURIComponent(term)}&offset=${offset}`);
  return (
    <>
      <form
        className="search-bar"
        onSubmit={(e) => {
          e.preventDefault();
          setTerm(q);
          setOffset(0);
        }}
      >
        <Search size={18} />
        <input
          aria-label="Buscar cliente"
          placeholder="Buscar por nome ou telefone"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="button">Buscar</button>
      </form>
      <Feedback error={error} loading={loading} />
      {data && (
        <section className="admin-card">
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Telefone</th>
                  <th>Email</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>{c.phone}</td>
                    <td>{c.email || "—"}</td>
                    <td>
                      <button
                        className="text-button"
                        onClick={() => setSelected(c)}
                      >
                        Ver histórico
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.items.length && (
              <p className="empty-state">Nenhum cliente encontrado.</p>
            )}
          </div>
          <Pagination offset={offset} total={data.total} change={setOffset} />
        </section>
      )}
      {selected && (
        <CustomerHistory
          customer={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
function CustomerHistory({
  customer,
  onClose,
}: {
  customer: { id: string; name: string };
  onClose: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const { data, error, loading } = useAdmin<{
    items: BookingView[];
    total: number;
  }>(`bookings?customerId=${customer.id}&offset=${offset}`);
  return (
    <EditorDialog title={`Histórico · ${customer.name}`} onClose={onClose}>
      <Feedback error={error} loading={loading} />
      {data && (
        <>
          <BookingTable items={data.items} />
          <Pagination offset={offset} total={data.total} change={setOffset} />
        </>
      )}
    </EditorDialog>
  );
}
function Pagination({
  offset,
  total,
  change,
}: {
  offset: number;
  total: number;
  change: (v: number) => void;
}) {
  return (
    <div className="pagination">
      <span>{total} registro(s)</span>
      <button
        disabled={!offset}
        className="text-button"
        onClick={() => change(offset - 200)}
      >
        Anterior
      </button>
      <button
        disabled={offset + 200 >= total}
        className="text-button"
        onClick={() => change(offset + 200)}
      >
        Próxima
      </button>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CircleCheck,
  Clock3,
  FileText,
  Plus,
  Search,
  Ticket as TicketIcon,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import type { Ticket } from "@/types/database";

type DashboardTicket = Pick<
  Ticket,
  | "id"
  | "ticket_number"
  | "title"
  | "category"
  | "priority"
  | "status"
  | "created_at"
>;

type DashboardData = {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  tickets: DashboardTicket[];
  trend: { day: string; count: number }[];
};

type UserDashboardProps = {
  user: { name: string; avatarUrl: string | null };
  data?: DashboardData;
  error?: string;
};

const numberFormat = new Intl.NumberFormat("fr-FR");
const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const shortDateFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short",
});

const statusStyles: Record<string, string> = {
  open: "bg-sky-50 text-sky-700 ring-sky-600/20",
  in_progress: "bg-amber-50 text-amber-700 ring-amber-600/20",
  pending: "bg-violet-50 text-violet-700 ring-violet-600/20",
  resolved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  closed: "bg-slate-100 text-slate-700 ring-slate-500/20",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

const statusLabels: Record<string, string> = {
  open: "Ouvert",
  in_progress: "En cours",
  pending: "En attente",
  resolved: "En traité",
  closed: "Fermé",
  cancelled: "Annulé",
};

const priorityStyles: Record<string, string> = {
  low: "text-slate-600",
  medium: "text-blue-700",
  high: "text-orange-700",
  urgent: "text-rose-700",
};

const priorityLabels: Record<string, string> = {
  low: "Basse",
  medium: "Normale",
  high: "Haute",
  urgent: "Urgente",
};

function getFirstName(name: string) {
  return name.trim().split(/\s+/)[0] || "Utilisateur";
}

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  icon: typeof TicketIcon;
  tone: string;
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            {numberFormat.format(value)}
          </p>
        </div>
        <span className={`grid size-11 place-items-center rounded-xl ${tone}`}>
          <Icon size={20} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-xs text-slate-500">{hint}</p>
    </article>
  );
}

function TicketTrend({ trend }: { trend: DashboardData["trend"] }) {
  const width = 560;
  const height = 190;
  const padding = { top: 16, right: 12, bottom: 30, left: 28 };
  const maximum = Math.max(1, ...trend.map((item) => item.count));
  const points = trend.map((item, index) => {
    const x =
      padding.left +
      (index * (width - padding.left - padding.right)) /
        Math.max(1, trend.length - 1);
    const y =
      height -
      padding.bottom -
      (item.count / maximum) * (height - padding.top - padding.bottom);
    return { ...item, x, y };
  });

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full overflow-visible"
        role="img"
        aria-label="Évolution quotidienne de vos tickets créés sur les sept derniers jours"
      >
        {[0, 1, 2, 3].map((line) => {
          const y =
            padding.top +
            (line * (height - padding.top - padding.bottom)) / 3;
          return (
            <line
              key={line}
              x1={padding.left}
              x2={width - padding.right}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray="4 5"
            />
          );
        })}
        {points.length > 1 && (
          <polyline
            points={points.map((point) => `${point.x},${point.y}`).join(" ")}
            fill="none"
            stroke="#2563eb"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {points.map((point) => (
          <g key={point.day}>
            <circle
              cx={point.x}
              cy={point.y}
              r="4"
              fill="white"
              stroke="#2563eb"
              strokeWidth="2.5"
            />
            <text
              x={point.x}
              y={height - 7}
              textAnchor="middle"
              className="fill-slate-500 text-[10px]"
            >
              {shortDateFormat.format(new Date(`${point.day}T12:00:00`))}
            </text>
          </g>
        ))}
        {points.length === 0 && (
          <text
            x={width / 2}
            y={height / 2}
            textAnchor="middle"
            className="fill-slate-500 text-xs"
          >
            Aucune donnée disponible
          </text>
        )}
      </svg>
      <p className="sr-only">
        {trend.map((item) => `${item.day} : ${item.count} tickets`).join(". ")}
      </p>
    </div>
  );
}

export default function UserDashboard({
  user,
  data,
  error,
}: UserDashboardProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fr");
    return (data?.tickets ?? []).filter((ticket) => {
      const matchesStatus = status === "all" || ticket.status === status;
      const matchesSearch =
        !query ||
        [
          ticket.ticket_number,
          ticket.title,
          ticket.category,
          ticket.priority,
        ].some((value) => value?.toLocaleLowerCase("fr").includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [data?.tickets, search, status]);

  const pageCount = Math.max(1, Math.ceil(filteredTickets.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleTickets = filteredTickets.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  function updateSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  function updateStatus(value: string) {
    setStatus(value);
    setPage(1);
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700 p-6 text-white shadow-lg sm:p-9">
        <div className="absolute -right-10 -top-20 size-64 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-blue-100">Espace support</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Bonjour {getFirstName(user.name)} 👋
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">
              Retrouvez vos demandes et suivez leur avancement en un seul endroit.
            </p>
          </div>
          <Link
            href="/dashboard/tickets?create=1"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-700"
          >
            <Plus size={18} aria-hidden="true" />
            Nouveau ticket
          </Link>
        </div>
      </section>

      {error ? (
        <section
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"
        >
          <h2 className="font-semibold">Chargement impossible</h2>
          <p className="mt-1">{error}</p>
          <button
            type="button"
            onClick={() => router.refresh()}
            className="mt-3 inline-flex items-center gap-2 font-semibold underline underline-offset-4"
          >
            Réessayer <ArrowRight size={15} aria-hidden="true" />
          </button>
        </section>
      ) : data ? (
        <>
          <section aria-label="Résumé de mes tickets" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Total des tickets"
              value={data.total}
              hint="Toutes vos demandes"
              icon={TicketIcon}
              tone="bg-blue-50 text-blue-700"
            />
            <SummaryCard
              label="Tickets ouverts"
              value={data.open}
              hint="En attente de prise en charge"
              icon={FileText}
              tone="bg-sky-50 text-sky-700"
            />
            <SummaryCard
              label="Tickets en cours"
              value={data.inProgress}
              hint="Pris en charge par le support"
              icon={Clock3}
              tone="bg-amber-50 text-amber-700"
            />
            <SummaryCard
              label="Tickets résolus"
              value={data.resolved}
              hint="Résolus ou clôturés"
              icon={CircleCheck}
              tone="bg-emerald-50 text-emerald-700"
            />
          </section>

          <section className="grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.85fr)]">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5">
                <h2 className="font-semibold text-slate-950">Évolution de vos tickets</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Demandes créées au cours des 7 derniers jours
                </p>
              </div>
              <TicketTrend trend={data.trend} />
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-blue-100 bg-blue-50/70 p-5 sm:p-6">
              <div>
                <span className="grid size-11 place-items-center rounded-xl bg-white text-blue-700 shadow-sm">
                  <TicketIcon size={20} aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-lg font-semibold text-slate-950">
                  Besoin d’aide ?
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Décrivez votre demande et notre équipe vous répondra dès que possible.
                </p>
              </div>
              <Link
                href="/dashboard/tickets?create=1"
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
              >
                Créer une demande <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6">
              <div>
                <h2 className="font-semibold text-slate-950">Tickets récents</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Consultez et suivez vos dernières demandes.
                </p>
              </div>
              <Link
                href="/dashboard/tickets"
                className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
              >
                Mes tickets <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>

            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:p-5">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Rechercher un ticket</span>
                <Search
                  size={17}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <Input
                  value={search}
                  onChange={(event) => updateSearch(event.target.value)}
                  placeholder="Rechercher par référence, titre ou catégorie"
                  className="h-10 pl-9"
                />
              </label>
              <label className="sm:w-52">
                <span className="sr-only">Filtrer par statut</span>
                <select
                  value={status}
                  onChange={(event) => updateStatus(event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">Tous les statuts</option>
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {data.tickets.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-slate-100 text-slate-500">
                  <TicketIcon size={22} aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold text-slate-900">Aucun ticket pour le moment</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Vos demandes apparaîtront ici après leur création.
                </p>
                <Link
                  href="/dashboard/tickets?create=1"
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Plus size={16} aria-hidden="true" />
                  Créer un ticket
                </Link>
              </div>
            ) : visibleTickets.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-slate-500">
                Aucun ticket ne correspond à votre recherche.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-3 font-medium">Référence</th>
                        <th className="px-5 py-3 font-medium">Titre</th>
                        <th className="px-5 py-3 font-medium">Catégorie</th>
                        <th className="px-5 py-3 font-medium">Priorité</th>
                        <th className="px-5 py-3 font-medium">Statut</th>
                        <th className="px-5 py-3 font-medium">Créé le</th>
                        <th className="px-5 py-3 font-medium">
                          <span className="sr-only">Action</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleTickets.map((ticket) => (
                        <tr key={ticket.id} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-700">
                            {ticket.ticket_number}
                          </td>
                          <td className="max-w-64 truncate px-5 py-4 font-medium text-slate-900">
                            {ticket.title}
                          </td>
                          <td className="px-5 py-4 text-slate-600">{ticket.category}</td>
                          <td className={`px-5 py-4 font-medium ${priorityStyles[ticket.priority] ?? "text-slate-600"}`}>
                            {priorityLabels[ticket.priority] ?? ticket.priority}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${statusStyles[ticket.status] ?? "bg-slate-100 text-slate-700 ring-slate-500/20"}`}
                            >
                              {statusLabels[ticket.status] ?? ticket.status}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                            {dateFormat.format(new Date(ticket.created_at))}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <Link
                              href={`/dashboard/tickets/${ticket.id}`}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                            >
                              Ouvrir <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
                  <p className="text-xs text-slate-500">
                    {numberFormat.format(filteredTickets.length)} résultat
                    {filteredTickets.length > 1 ? "s" : ""}
                  </p>
                  {pageCount > 1 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPage((value) => Math.max(1, value - 1))}
                        disabled={currentPage === 1}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Précédent
                      </button>
                      <span className="text-xs tabular-nums text-slate-500">
                        {currentPage} / {pageCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
                        disabled={currentPage === pageCount}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Suivant
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}

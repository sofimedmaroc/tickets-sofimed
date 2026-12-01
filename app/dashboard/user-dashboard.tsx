"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CircleCheck,
  Clock3,
  FileText,
  GitBranch,
  Hourglass,
  Plus,
  Rocket,
  Search,
  Ticket as TicketIcon,
  TrendingUp,
  Wrench,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { TicketStatusTracking } from "@/components/ticketui/ticket-status-tracking";
import { getTicketStatusStyle, getTicketTrackingStatus, TICKET_STATUS_LABELS } from "@/shared/ticket-status";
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
  | "due_date"
> & { resolution_confirmed: boolean };

type DashboardData = {
  total: number;
  open: number;
  pendingTreatment: number;
  processing: number;
  awaitingValidation: number;
  validated: number;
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

const statusLabels: Record<string, string> = {
  open: TICKET_STATUS_LABELS.open,
  pending: TICKET_STATUS_LABELS.pending,
  in_progress: TICKET_STATUS_LABELS.in_progress,
  processing: TICKET_STATUS_LABELS.in_progress,
  resolved: TICKET_STATUS_LABELS.resolved,
  validated: TICKET_STATUS_LABELS.closed,
  closed: TICKET_STATUS_LABELS.closed,
  cancelled: "Annulé",
};

const priorityStyles: Record<string, string> = {
  low: "bg-emerald-500",
  medium: "bg-blue-500",
  high: "bg-orange-500",
  urgent: "bg-red-600",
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
  tone: { badge: string; wave: string };
}) {
  return (
    <article className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
      <svg viewBox="0 0 200 60" preserveAspectRatio="none" className={`pointer-events-none absolute bottom-0 right-0 h-14 w-3/5 ${tone.wave}`} aria-hidden="true">
        <path d="M0 60 C60 58 80 30 125 32 C160 34 175 8 200 4 L200 60 Z" fill="currentColor" opacity="0.1" />
      </svg>
      <div className="relative flex items-center gap-4">
        <span className={`grid size-12 shrink-0 place-items-center rounded-full text-white shadow-md ${tone.badge}`}>
          <Icon size={24} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-3xl font-bold leading-none tracking-tight text-slate-900">
            {numberFormat.format(value)}
          </p>
          <p className="mt-1.5 text-[13px] leading-4 text-slate-600">{label}</p>
          <p className="mt-2.5 text-xs text-slate-400">{hint}</p>
        </div>
      </div>
    </article>
  );
}

function TicketTrend({ trend }: { trend: DashboardData["trend"] }) {
  return (
    <div>
      <div
        className="h-56 w-full min-w-0"
        role="img"
        aria-label="Évolution quotidienne de vos tickets créés sur les sept derniers jours"
      >
        {trend.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ top: 8, right: 16, bottom: 0, left: -24 }}>
              <defs>
                <linearGradient id="userTicketTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="day" tickFormatter={(day) => shortDateFormat.format(new Date(`${day}T12:00:00`))} tickLine={false} axisLine={false} minTickGap={16} tick={{ fill: "#64748b", fontSize: 11 }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#64748b", fontSize: 11 }} />
              <Tooltip labelFormatter={(day) => dateFormat.format(new Date(`${day}T12:00:00`))} contentStyle={{ border: "1px solid #e2e8f0", borderRadius: "12px", fontSize: "12px" }} />
              <Area type="monotone" dataKey="count" name="Tickets créés" stroke="#2563eb" strokeWidth={2} fill="url(#userTicketTrendFill)" dot={{ r: 4, fill: "#2563eb", stroke: "#fff", strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <p className="flex h-full items-center justify-center text-sm text-slate-500">Aucune donnée disponible</p>
        )}
      </div>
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
    return (data?.tickets ?? []).map((ticket) => ({
      ...ticket,
      displayStatus: getTicketTrackingStatus(ticket.status, ticket.resolution_confirmed),
    })).filter((ticket) => {
      const matchesStatus = status === "all" || ticket.displayStatus === status;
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
    <main className="mx-auto w-full max-w-[1600px] space-y-4 bg-slate-50 p-4 sm:p-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <TicketIcon size={44} className="shrink-0 -rotate-12 fill-blue-600 text-white drop-shadow" strokeWidth={1.5} aria-hidden="true" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Suivi de mes tickets</h1>
            <p className="text-sm text-slate-500">Bonjour {getFirstName(user.name)}, retrouvez vos demandes et suivez leur avancement.</p>
          </div>
        </div>
        <Link
          href="/dashboard/tickets?create=1"
          className="inline-flex h-9 w-fit shrink-0 items-center justify-center gap-1.5 rounded-full bg-blue-600 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 sm:h-8"
        >
          <Plus size={18} aria-hidden="true" />
          Nouveau ticket
        </Link>
      </header>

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
          <section aria-label="Résumé de mes tickets">
            <h2 className="mb-3 text-sm font-bold text-slate-800">Statistiques de mes tickets</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <SummaryCard
                label="Total des tickets"
                value={data.total}
                hint="Toutes vos demandes"
                icon={TicketIcon}
                tone={{ badge: "bg-slate-600", wave: "text-slate-500" }}
              />
              <SummaryCard
                label="Tickets ouverts"
                value={data.open}
                hint="Demandes envoyées au support"
                icon={FileText}
                tone={{ badge: "bg-blue-500", wave: "text-blue-500" }}
              />
              <SummaryCard
                label="En attente de traitement"
                value={data.pendingTreatment}
                hint="Prises en compte, pas encore traitées"
                icon={Clock3}
                tone={{ badge: "bg-orange-500", wave: "text-orange-500" }}
              />
              <SummaryCard
                label="En cours de traitement"
                value={data.processing}
                hint="Traitées actuellement par le support"
                icon={Wrench}
                tone={{ badge: "bg-violet-500", wave: "text-violet-500" }}
              />
              <SummaryCard
                label="En attente de validation"
                value={data.awaitingValidation}
                hint="À valider par vos soins"
                icon={Hourglass}
                tone={{ badge: "bg-yellow-500", wave: "text-yellow-500" }}
              />
              <SummaryCard
                label="Tickets validés"
                value={data.validated}
                hint="Traitement validé"
                icon={CircleCheck}
                tone={{ badge: "bg-green-600", wave: "text-green-600" }}
              />
            </div>
          </section>

          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6">
              <div>
                <h2 className="flex items-center gap-2.5 text-base font-bold text-slate-900">
                  <TicketIcon size={20} className="text-blue-600" aria-hidden="true" />
                  Tickets récents
                </h2>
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
                          <td className="px-5 py-4 text-slate-700">
                            <span className="inline-flex items-center gap-2 whitespace-nowrap">
                              <span className={`size-2.5 rounded-full ${priorityStyles[ticket.priority] ?? "bg-slate-400"}`} aria-hidden="true" />
                              {priorityLabels[ticket.priority] ?? ticket.priority}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${getTicketStatusStyle(ticket.displayStatus).badge}`}
                            >
                              {statusLabels[ticket.displayStatus] ?? ticket.displayStatus}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                            {dateFormat.format(new Date(ticket.created_at))}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <Dialog>
                              <DialogTrigger asChild>
                                <button type="button" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:border-blue-200 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2" aria-label={`Suivi du ticket ${ticket.ticket_number}`}>
                                  <GitBranch size={14} aria-hidden="true" /> Suivi du ticket
                                </button>
                              </DialogTrigger>
                              <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-slate-200 shadow-2xl sm:max-w-3xl">
                                <DialogHeader className="rounded-t-2xl border-slate-100 bg-white pr-12">
                                  <DialogTitle className="flex items-center gap-2.5 text-lg text-slate-900">
                                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600"><GitBranch className="size-4" aria-hidden="true" /></span>
                                    Suivi du ticket
                                  </DialogTitle>
                                  <DialogDescription className="break-words pl-0 text-slate-500 sm:pl-[46px]">
                                    <span className="font-semibold text-slate-700">{ticket.ticket_number}</span> · {ticket.title}
                                  </DialogDescription>
                                </DialogHeader>
                                <TicketStatusTracking ticketId={ticket.id} status={ticket.status} confirmed={ticket.resolution_confirmed} />
                              </DialogContent>
                            </Dialog>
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

          <section className="grid gap-4 xl:grid-cols-12">
            <div className="min-w-0 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm sm:p-5 xl:col-span-8">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-slate-900">
                  <TrendingUp size={20} className="text-blue-600" aria-hidden="true" />
                  Évolution de vos tickets
                </h2>
                <span className="text-xs text-slate-500">Demandes créées sur 7 jours</span>
              </div>
              <TicketTrend trend={data.trend} />
            </div>

            <div className="relative flex min-h-44 items-center overflow-hidden rounded-2xl bg-gradient-to-br from-blue-100 to-indigo-50 p-6 xl:col-span-4">
              <svg viewBox="0 0 400 80" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full text-blue-300" aria-hidden="true">
                <path d="M0 80 C80 20 150 70 230 45 C300 22 350 40 400 15 L400 80 Z" fill="currentColor" opacity="0.3" />
              </svg>
              <div className="relative flex items-start gap-3">
                <Rocket size={30} className="shrink-0 text-blue-600" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">Besoin d’aide ?</h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Décrivez votre demande et notre équipe vous répondra dès que possible.
                  </p>
                  <Link href="/dashboard/tickets?create=1" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900">
                    Créer une demande <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}

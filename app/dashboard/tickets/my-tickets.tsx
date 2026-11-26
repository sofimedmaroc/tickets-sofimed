"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Search, Ticket as TicketIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { Ticket } from "@/types/database";
import { TicketCreateDialog } from "@/components/ticket-create-dialog";

type UserTicket = Pick<
  Ticket,
  | "id"
  | "ticket_number"
  | "title"
  | "category"
  | "priority"
  | "status"
  | "created_at"
>;

const pageSize = 10;
const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const statusNames: Record<string, string> = {
  open: "Ouvert",
  in_progress: "En cours",
  pending: "En attente",
  resolved: "En traité",
  closed: "Fermé",
  cancelled: "Annulé",
};
const statusColors: Record<string, string> = {
  open: "bg-sky-50 text-sky-700 ring-sky-600/20",
  in_progress: "bg-amber-50 text-amber-700 ring-amber-600/20",
  pending: "bg-violet-50 text-violet-700 ring-violet-600/20",
  resolved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  closed: "bg-slate-100 text-slate-700 ring-slate-500/20",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-600/20",
};
const priorityNames: Record<string, string> = {
  low: "Basse",
  medium: "Normale",
  high: "Haute",
  urgent: "Urgente",
};
const priorityColors: Record<string, string> = {
  low: "text-slate-600",
  medium: "text-blue-700",
  high: "text-orange-700",
  urgent: "text-rose-700",
};

export default function MyTickets({
  tickets,
  categories,
  defaultOpen,
}: {
  tickets: UserTicket[];
  categories: { id: string; name: string }[];
  defaultOpen: boolean;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const filteredTickets = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("fr");
    return tickets.filter((ticket) => {
      const statusMatches = status === "all" || ticket.status === status;
      const searchMatches =
        !search ||
        [ticket.ticket_number, ticket.title, ticket.category].some((value) =>
          value.toLocaleLowerCase("fr").includes(search),
        );
      return statusMatches && searchMatches;
    });
  }, [tickets, query, status]);

  const pageCount = Math.max(1, Math.ceil(filteredTickets.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleTickets = filteredTickets.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Mes tickets</h1>
          <p className="mt-1 text-sm text-slate-500">
            Consultez et suivez toutes vos demandes auprès du support.
          </p>
        </div>
        <TicketCreateDialog
          categories={categories}
          defaultOpen={defaultOpen}
          smicIcon={false}
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:p-5">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Rechercher un ticket</span>
            <Search
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Rechercher par référence, titre ou catégorie"
              className="h-10 pl-9"
            />
          </label>
          <label className="sm:w-52">
            <span className="sr-only">Filtrer par statut</span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">Tous les statuts</option>
              {Object.entries(statusNames).map(([value, name]) => (
                <option key={value} value={value}>{name}</option>
              ))}
            </select>
          </label>
        </div>

        {tickets.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-slate-100 text-slate-500">
              <TicketIcon size={22} aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-semibold text-slate-900">Aucun ticket pour le moment</h2>
            <p className="mt-1 text-sm text-slate-500">
              Créez une demande pour commencer à échanger avec le support.
            </p>
            <Link
              href="/dashboard/tickets?create=1"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={16} aria-hidden="true" /> Créer un ticket
            </Link>
          </div>
        ) : visibleTickets.length === 0 ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">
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
                    <th className="px-5 py-3 font-medium"><span className="sr-only">Action</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleTickets.map((ticket) => (
                    <tr key={ticket.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-700">{ticket.ticket_number}</td>
                      <td className="max-w-64 truncate px-5 py-4 font-medium text-slate-900">{ticket.title}</td>
                      <td className="px-5 py-4 text-slate-600">{ticket.category}</td>
                      <td className={`px-5 py-4 font-medium ${priorityColors[ticket.priority] ?? "text-slate-600"}`}>
                        {priorityNames[ticket.priority] ?? ticket.priority}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${statusColors[ticket.status] ?? "bg-slate-100 text-slate-700 ring-slate-500/20"}`}>
                          {statusNames[ticket.status] ?? ticket.status}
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
                {filteredTickets.length} résultat{filteredTickets.length > 1 ? "s" : ""}
              </p>
              {pageCount > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    disabled={currentPage === 1}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-40"
                  >
                    Précédent
                  </button>
                  <span className="text-xs tabular-nums text-slate-500">{currentPage} / {pageCount}</span>
                  <button
                    type="button"
                    onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
                    disabled={currentPage === pageCount}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-40"
                  >
                    Suivant
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    Activity,
    ArrowRight,
    ArrowUpRight,
    Boxes,
    CalendarDays,
    CheckCircle2,
    FileWarning,
    FolderOpen,
    Search,
    PlayCircle,
    Ticket,
    Users,
    Wrench,
} from "lucide-react";
import {
    CartesianGrid,
    Cell,
    Legend,
    Line,
    LineChart,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { TICKET_STATUS_LABELS } from "@/shared/ticket-status";

type DashboardTicket = {
    id: string;
    number: string;
    title: string;
    status: string;
    priority: string;
    createdAt: string;
    updatedAt: string;
    resolvedAt: string;
    creatorName: string | null;
};

type DashboardReport = {
    id: string;
    equipmentName: string;
    userName: string;
    status: string;
    createdAt: string;
};

type StatusCount = { status: string; count: number };

const numberFormat = new Intl.NumberFormat("fr-FR");
const shortDateFormat = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" });
const dateTimeFormat = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
});
const ticketStatuses: Record<string, { label: string; color: string; className: string }> = {
    open: { label: TICKET_STATUS_LABELS.open, color: "#2563eb", className: "bg-blue-50 text-blue-700" },
    in_progress: { label: TICKET_STATUS_LABELS.in_progress, color: "#d97706", className: "bg-amber-50 text-amber-700" },
    pending: { label: "En attente", color: "#7c3aed", className: "bg-violet-50 text-violet-700" },
    resolved: { label: TICKET_STATUS_LABELS.resolved, color: "#059669", className: "bg-emerald-50 text-emerald-700" },
    closed: { label: TICKET_STATUS_LABELS.closed, color: "#64748b", className: "bg-slate-100 text-slate-700" },
    cancelled: { label: "Annulé", color: "#64748b", className: "bg-slate-100 text-slate-700" },
};
const priorities: Record<string, { label: string; color: string }> = {
    urgent: { label: "Urgente", color: "bg-red-500" },
    high: { label: "Haute", color: "bg-orange-500" },
    medium: { label: "Normale", color: "bg-blue-500" },
    low: { label: "Basse", color: "bg-emerald-500" },
};

const reportStatuses: Record<string, { label: string; className: string }> = {
    draft: { label: "Brouillon", className: "bg-slate-100 text-slate-700" },
    submitted: { label: "Soumis", className: "bg-amber-50 text-amber-700" },
    approved: { label: "Approuvé", className: "bg-emerald-50 text-emerald-700" },
    rejected: { label: "Rejeté", className: "bg-rose-50 text-rose-700" },
};

function StatCard({
    title,
    value,
    detail,
    icon: Icon,
    tone,
    suffix = "",
    progress,
}: {
    title: string;
    value: number | null;
    detail: string;
    icon: typeof Ticket;
    tone: "blue" | "amber" | "violet" | "emerald" | "indigo" | "cyan";
    suffix?: string;
    progress?: number;
}) {
    const tones = {
        blue: "from-blue-500 to-sky-500 bg-blue-50 text-blue-700",
        amber: "from-amber-500 to-orange-500 bg-amber-50 text-amber-700",
        violet: "from-violet-500 to-purple-500 bg-violet-50 text-violet-700",
        emerald: "from-emerald-500 to-teal-500 bg-emerald-50 text-emerald-700",
        indigo: "from-indigo-500 to-blue-600 bg-indigo-50 text-indigo-700",
        cyan: "from-cyan-500 to-sky-500 bg-cyan-50 text-cyan-700",
    };
    return (
        <article className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
            <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${tones[tone].split(" ").slice(0, 2).join(" ")}`} />
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm font-medium text-slate-500">{title}</p>
                    <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                        {value === null ? "—" : numberFormat.format(value)}{suffix}
                    </p>
                </div>
                <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${tones[tone].split(" ").slice(2).join(" ")} transition-transform duration-200 group-hover:scale-105`}>
                    <Icon size={19} aria-hidden="true" />
                </span>
            </div>
            {progress === undefined ? (
                <p className="mt-3 text-xs text-slate-500">{detail}</p>
            ) : (
                <div className="mt-3">
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: `${Math.max(0, Math.min(progress, 100))}%` }} /></div>
                    <p className="mt-2 text-xs text-slate-500">{detail}</p>
                </div>
            )}
        </article>
    );
}

function TicketWorkflow({ statuses }: { statuses: StatusCount[] }) {
    const steps = [
        { key: "open", label: "Ouvert", color: "bg-blue-500", icon: FolderOpen },
        { key: "in_progress", label: "En cours de traitement", color: "bg-amber-500", icon: PlayCircle },
        { key: "resolved", label: "Traitement terminé", color: "bg-emerald-500", icon: CheckCircle2 },
        { key: "closed", label: "Fermé", color: "bg-slate-600", icon: CheckCircle2 },
    ];
    const counts = new Map(statuses.map(({ status, count }) => [status, count]));

    return (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6" aria-label="États des tickets">
            <div className="mb-5 flex items-center gap-2">
                <Activity size={18} className="text-blue-600" aria-hidden="true" />
                <h2 className="text-sm font-bold text-slate-900">Suivi des demandes</h2>
            <span className="ml-auto text-xs text-slate-400">État actuel de tous les tickets</span>
            </div>
            <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
                {steps.map((step, index) => (
                    <div key={step.key} className="flex min-w-32 flex-1 items-center gap-2">
                        <div className="flex min-w-0 flex-1 flex-col items-center text-center">
                            <span className={`grid size-11 place-items-center rounded-full ${step.color} text-white shadow-sm`}><step.icon size={20} /></span>
                            <span className="mt-2 line-clamp-2 min-h-8 text-[11px] font-semibold leading-4 text-slate-700">{step.label}</span>
                            <span className="mt-1 text-sm font-bold tabular-nums text-slate-500">{numberFormat.format(counts.get(step.key) ?? 0)}</span>
                        </div>
                        {index < steps.length - 1 && <ArrowRight className="mb-9 size-4 shrink-0 text-slate-400" aria-hidden="true" />}
                    </div>
                ))}
            </div>
        </section>
    );
}

function TicketStatusChart({ statuses }: { statuses: StatusCount[] }) {
    const total = statuses.reduce((sum, item) => sum + item.count, 0);
    return (
        <div className="grid items-center gap-5 sm:gap-6 lg:grid-cols-[minmax(190px,0.9fr)_minmax(0,1.1fr)] xl:grid-cols-1 2xl:grid-cols-[minmax(190px,0.9fr)_minmax(0,1.1fr)]">
            <div className="relative mx-auto size-52 w-full max-w-52" role="img" aria-label={`Répartition de ${numberFormat.format(total)} tickets par statut`}>
                {statuses.length === 0 && (
                    <div className="absolute inset-8 rounded-full border-[18px] border-slate-100" aria-hidden="true" />
                )}
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie data={statuses} dataKey="count" nameKey="status" innerRadius={66} outerRadius={91} paddingAngle={4} stroke="none" cornerRadius={5}>
                            {statuses.map((item) => <Cell key={item.status} fill={ticketStatuses[item.status]?.color ?? "#94a3b8"} />)}
                        </Pie>
                        <Tooltip
                            formatter={(value) => numberFormat.format(Number(value))}
                            labelFormatter={(status) => ticketStatuses[String(status)]?.label ?? String(status)}
                            contentStyle={{ border: "1px solid #e2e8f0", borderRadius: "12px", boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)" }}
                        />
                    </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold tracking-tight tabular-nums text-slate-900">{numberFormat.format(total)}</span>
                    <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">tickets</span>
                    <span className="mt-1 text-[10px] text-slate-400">au total</span>
                </div>
            </div>
            <ul className="grid min-w-0 gap-2">
                {statuses.map((item) => (
                    <li key={item.status} className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 transition-colors hover:border-blue-200 hover:bg-blue-50/40">
                        <div className="flex items-center justify-between gap-3">
                            <span className="flex min-w-0 items-center gap-2.5 text-xs font-medium text-slate-600">
                                <span className="size-2.5 shrink-0 rounded-full ring-4 ring-slate-50" style={{ backgroundColor: ticketStatuses[item.status]?.color ?? "#94a3b8" }} />
                                <span className="truncate">{ticketStatuses[item.status]?.label ?? item.status}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                                <span className="text-sm font-bold tabular-nums text-slate-900">{numberFormat.format(item.count)}</span>
                                <span className="min-w-10 rounded-full bg-slate-100 px-2 py-1 text-center text-[10px] font-semibold tabular-nums text-slate-500">{total ? Math.round(item.count / total * 100) : 0}%</span>
                            </span>
                        </div>
                        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                            <div
                                className="h-full rounded-full transition-[width]"
                                style={{
                                    width: `${total ? (item.count / total) * 100 : 0}%`,
                                    backgroundColor: ticketStatuses[item.status]?.color ?? "#94a3b8",
                                }}
                            />
                        </div>
                    </li>
                ))}
                {statuses.length === 0 && (
                    <li className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-xs text-slate-500">
                        Aucune donnée disponible pour cette période.
                    </li>
                )}
            </ul>
        </div>
    );
}

function TicketTrendChart({ dailyCounts }: { dailyCounts: { day: string; created: number; resolved: number }[] }) {
    return (
        <div className="h-64 w-full min-w-0" role="img" aria-label="Évolution des tickets créés et résolus">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyCounts} margin={{ top: 12, right: 14, bottom: 2, left: -14 }}>
                    <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 5" vertical={false} />
                    <XAxis dataKey="day" tickFormatter={(day) => shortDateFormat.format(new Date(`${day}T12:00:00`))} tickLine={false} axisLine={false} minTickGap={16} tick={{ fill: "#64748b", fontSize: 11 }} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#64748b", fontSize: 11 }} />
                    <Tooltip
                        labelFormatter={(day) => new Date(`${day}T12:00:00`).toLocaleDateString("fr-FR")}
                        cursor={{ stroke: "#94a3b8", strokeDasharray: "4 4" }}
                        contentStyle={{ border: "1px solid #e2e8f0", borderRadius: "12px", boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)" }}
                    />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "11px", paddingBottom: "10px" }} />
                    <Line type="monotone" dataKey="created" name="Créés" stroke="#2563eb" strokeWidth={2.5} strokeLinecap="round" dot={{ r: 3, fill: "#fff", strokeWidth: 2 }} activeDot={{ r: 5, strokeWidth: 0 }} />
                    <Line type="monotone" dataKey="resolved" name="Résolus" stroke="#16a36a" strokeWidth={2.5} strokeLinecap="round" dot={{ r: 3, fill: "#fff", strokeWidth: 2 }} activeDot={{ r: 5, strokeWidth: 0 }} />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}

function localDateInputValue(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}
export default function AdminDashboard({
    user,
    isAdmin,
    recentTickets,
    ticketHistory,
    todayReports,
    stockItemCount,
    userCount,
    refreshedAt,
}: {
    user: { name: string; email: string };
    isAdmin: boolean;
    recentTickets: DashboardTicket[];
    ticketHistory: DashboardTicket[];
    todayReports: DashboardReport[];
    stockItemCount: number | null;
    userCount: number | null;
    refreshedAt: string;
}) {
    const [search, setSearch] = useState("");
    const [period, setPeriod] = useState<"today" | "7days" | "30days" | "custom">("7days");
    const [customStart, setCustomStart] = useState(() => localDateInputValue(new Date()));
    const [customEnd, setCustomEnd] = useState(() => localDateInputValue(new Date()));

    const range = useMemo(() => {
        const end = new Date();
        end.setHours(0, 0, 0, 0);
        end.setDate(end.getDate() + 1);
        const start = new Date(end);
        const days = period === "today" ? 1 : period === "7days" ? 7 : period === "30days" ? 30 : Math.max(1, Math.round((new Date(`${customEnd}T00:00:00`).getTime() - new Date(`${customStart}T00:00:00`).getTime()) / 86400000) + 1);
        if (period === "custom") {
            const customStartDate = new Date(`${customStart}T00:00:00`);
            const customEndExclusive = new Date(`${customEnd}T00:00:00`);
            customEndExclusive.setDate(customEndExclusive.getDate() + 1);
            return { start: customStartDate, end: customEndExclusive, days, label: `${customStart} – ${customEnd}` };
        }
        start.setDate(start.getDate() - days);
        return { start, end, days, label: period === "today" ? "Aujourd’hui" : `Les ${days} derniers jours` };
    }, [period, customStart, customEnd]);

    const periodTickets = useMemo(() => ticketHistory.filter((ticket) => {
        const createdAt = new Date(ticket.createdAt).getTime();
        return createdAt >= range.start.getTime() && createdAt < range.end.getTime();
    }), [ticketHistory, range]);

    const allStatuses = useMemo(() => {
        const counts = new Map<string, number>();
        for (const ticket of ticketHistory) counts.set(ticket.status, (counts.get(ticket.status) ?? 0) + 1);
        return [...counts].map(([status, count]) => ({ status, count }));
    }, [ticketHistory]);

    const periodStatuses = useMemo(() => {
        const counts = new Map<string, number>();
        for (const ticket of periodTickets) counts.set(ticket.status, (counts.get(ticket.status) ?? 0) + 1);
        return [...counts].map(([status, count]) => ({ status, count }));
    }, [periodTickets]);

    const trendData = useMemo(() => {
        const data: { day: string; created: number; resolved: number }[] = [];
        const days = range.days;
        const start = new Date(range.start);
        const counts = new Map<string, { created: number; resolved: number }>();
        for (const ticket of ticketHistory) {
            const createdDate = new Date(ticket.createdAt);
            if (createdDate >= range.start && createdDate < range.end) {
                const key = localDateInputValue(createdDate);
                counts.set(key, { ...counts.get(key), created: (counts.get(key)?.created ?? 0) + 1, resolved: counts.get(key)?.resolved ?? 0 });
            }
            if (ticket.resolvedAt) {
                const resolvedDate = new Date(ticket.resolvedAt);
                if (resolvedDate >= range.start && resolvedDate < range.end) {
                    const key = localDateInputValue(resolvedDate);
                    counts.set(key, { ...counts.get(key), created: counts.get(key)?.created ?? 0, resolved: (counts.get(key)?.resolved ?? 0) + 1 });
                }
            }
        }
        for (let index = 0; index < days; index++) {
            const day = new Date(start);
            day.setDate(start.getDate() + index);
            const key = localDateInputValue(day);
            const count = counts.get(key);
            data.push({
                day: key,
                created: count?.created ?? 0,
                resolved: count?.resolved ?? 0,
            });
        }
        return data;
    }, [ticketHistory, range]);

    const filteredTickets = useMemo(() => {
        const query = search.trim().toLocaleLowerCase("fr");
        if (!query) return recentTickets;
        return recentTickets.filter((ticket) =>
            [
                ticket.number,
                ticket.title,
                ticket.creatorName ?? "",
            ].some((value) =>
                value.toLocaleLowerCase("fr").includes(query),
            ),
        );
    }, [recentTickets, search]);

    const countStatus = (status: string) => periodStatuses.find((item) => item.status === status)?.count ?? 0;
    const periodTotal = periodTickets.length;
    const resolvedCount = countStatus("resolved");
    const closedCount = countStatus("closed");
    const resolutionRate = periodTotal ? Math.round(((resolvedCount + closedCount) / periodTotal) * 100) : 0;
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const nextMonthStart = new Date(monthStart);
    nextMonthStart.setMonth(nextMonthStart.getMonth() + 1);
    const ticketsCreatedThisMonth = ticketHistory.filter((ticket) => {
        const createdAt = new Date(ticket.createdAt).getTime();
        return createdAt >= monthStart.getTime() && createdAt < nextMonthStart.getTime();
    }).length;
    const ticketsResolvedThisMonth = ticketHistory.filter((ticket) => {
        if (!ticket.resolvedAt) return false;
        const resolvedAt = new Date(ticket.resolvedAt).getTime();
        return resolvedAt >= monthStart.getTime() && resolvedAt < nextMonthStart.getTime();
    }).length;
    const cards = [
        { title: isAdmin ? "Tickets enregistrés" : "Tickets accessibles", value: ticketHistory.length, detail: "Toutes les demandes disponibles", icon: Ticket, tone: "blue" as const },
        { title: "Tickets ouverts", value: ticketHistory.filter((ticket) => ticket.status === "open").length, detail: "Demandes en attente de prise en charge", icon: FolderOpen, tone: "amber" as const },
        { title: "Créés ce mois-ci", value: ticketsCreatedThisMonth, detail: "Nouvelles demandes depuis le début du mois", icon: CalendarDays, tone: "indigo" as const },
        { title: "Résolus ce mois-ci", value: ticketsResolvedThisMonth, detail: "Demandes traitées depuis le début du mois", icon: CheckCircle2, tone: "emerald" as const },
        ...(isAdmin ? [
            { title: "Équipements enregistrés", value: stockItemCount, detail: "Fiches d’équipement suivies", icon: Boxes, tone: "cyan" as const },
            { title: "Utilisateurs", value: userCount, detail: "Profils enregistrés dans l’application", icon: Users, tone: "violet" as const },
        ] : []),
    ];


    return (
        <main className="mx-auto w-full max-w-[1600px] space-y-5 bg-slate-50/60 p-4 sm:space-y-6 sm:p-6 lg:p-8">
            <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <p className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-blue-700"><span className="size-1.5 rounded-full bg-blue-600" />Espace administration</p>
                    <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                        Bonjour {user.name}
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-500">Vue d’ensemble des tickets, du stock et de l’activité SAV.</p>
                </div>
                <div className="flex flex-col gap-2 sm:items-end">
                    <label className="flex w-full min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-400 shadow-sm sm:w-72">
                        <Search size={15} aria-hidden="true" />
                        <input
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Rechercher un ticket récent..."
                            aria-label="Rechercher dans les tickets récents"
                            className="min-w-0 flex-1 bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
                        />
                    </label>
                    <p className="flex items-center gap-2 text-xs text-slate-500"><Activity size={15} className="text-blue-600" aria-hidden="true" />Actualisé le {Number.isNaN(new Date(refreshedAt).getTime()) ? "—" : dateTimeFormat.format(new Date(refreshedAt))}</p>
                </div>
            </section>

            <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4" aria-label="Filtrer par période">
                <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
                    {([ ["today", "Aujourd’hui"], ["7days", "7 jours"], ["30days", "30 jours"], ["custom", "Personnalisé"] ] as const).map(([key, label]) => (
                        <button key={key} type="button" onClick={() => setPeriod(key)} className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${period === key ? "bg-blue-600 text-white shadow-sm" : "text-slate-600 hover:bg-white hover:text-slate-900"}`}>{label}</button>
                    ))}
                </div>
                {period === "custom" && <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500"><CalendarDays size={15} /><label className="sr-only" htmlFor="range-start">Du</label><input id="range-start" type="date" value={customStart} max={customEnd} onChange={(event) => setCustomStart(event.target.value)} className="rounded-lg border border-slate-200 px-2 py-2 text-slate-700" /><span>au</span><label className="sr-only" htmlFor="range-end">Au</label><input id="range-end" type="date" value={customEnd} min={customStart} max={localDateInputValue(new Date())} onChange={(event) => setCustomEnd(event.target.value)} className="rounded-lg border border-slate-200 px-2 py-2 text-slate-700" /></div>}
                <span className="text-xs font-medium text-slate-500">{range.label} · {numberFormat.format(periodTotal)} tickets dans les graphiques</span>
            </section>

            <section className={`grid gap-4 sm:grid-cols-2 ${isAdmin ? "xl:grid-cols-3 2xl:grid-cols-6" : "xl:grid-cols-4"}`} aria-label="Indicateurs clés">
                {cards.map((card) => <StatCard key={card.title} {...card} detail={card.value === null ? "Donnée indisponible" : card.detail} />)}
            </section>

            <TicketWorkflow statuses={allStatuses} />
            <section className="grid items-stretch gap-5 xl:grid-cols-2" aria-label="Ticket charts">
                <article className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow duration-200 hover:shadow-md sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                                <Activity size={18} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <h2 className="text-sm font-bold text-slate-900">Répartition des tickets</h2>
                                <p className="mt-1 text-xs leading-5 text-slate-500">État actuel des tickets de tous les utilisateurs</p>
                            </div>
                        </div>
                        <span className="shrink-0 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[10px] font-semibold tabular-nums text-blue-700">
                            {numberFormat.format(ticketHistory.length)} tickets
                        </span>
                    </div>
                    <div className="mt-5 rounded-2xl border border-slate-100 bg-gradient-to-br from-slate-50 via-white to-blue-50/50 p-3 sm:p-4">
                        <TicketStatusChart statuses={allStatuses} />
                    </div>
                </article>
                <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow duration-200 hover:shadow-md sm:p-6">
                    <h2 className="text-sm font-bold text-slate-900">Évolution des tickets</h2>
                    <p className="mt-1 text-xs text-slate-500">Tickets créés et résolus · {range.label}</p>
                    <div className="mt-4">
                        <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/50 p-2 sm:p-3">
                            <TicketTrendChart dailyCounts={trendData} />
                        </div>
                    </div>
                </article>
            </section>
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
                    <div>
                        <h2 className="text-sm font-bold text-slate-900">Tickets récents</h2>
                        <p className="mt-1 text-xs text-slate-500">Recherche parmi les derniers tickets accessibles.</p>
                    </div>
                    <Link href="/dashboard/tickets" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900">
                        Gérer les tickets <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[980px] text-left text-xs">
                        <thead className="border-y border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                        <tr>
                            <th scope="col" className="px-5 py-3 font-semibold sm:px-6"># Ticket</th>
                            <th scope="col" className="px-4 py-3 font-semibold">Sujet</th>
                            <th scope="col" className="px-4 py-3 font-semibold">Statut</th>
                            <th scope="col" className="px-4 py-3 font-semibold">Priorité</th>
                            <th scope="col" className="px-4 py-3 font-semibold">Créé le</th>
                            <th scope="col" className="px-4 py-3 font-semibold">Dernière mise à jour</th>
                            <th scope="col" className="px-4 py-3 font-semibold text-right">Action</th>
                        </tr>
                    </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredTickets.map((ticket) => {
                                const status = ticketStatuses[ticket.status];
                                const priority = priorities[ticket.priority];
                                return (
                                    <tr key={ticket.id} className="transition-colors hover:bg-blue-50/40">
                                        <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-800 sm:px-6">{ticket.number}</td>
                                        <td className="max-w-xs px-4 py-3.5"><Link href={`/dashboard/tickets/${ticket.id}`} className="block truncate font-medium text-slate-700 hover:text-blue-700">{ticket.title}</Link><span className="mt-1 block truncate text-[11px] text-slate-400">{ticket.creatorName || "Demandeur non renseigné"}</span></td>
                                        <td className="px-4 py-3.5"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${status?.className ?? "bg-slate-100 text-slate-700"}`}>{status?.label ?? ticket.status}</span></td>
                                        <td className="px-4 py-3.5"><span className="inline-flex items-center gap-2 whitespace-nowrap text-slate-600"><span className={`size-2 rounded-full ${priority?.color ?? "bg-slate-400"}`} />{priority?.label ?? ticket.priority}</span></td>
                                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-500">{Number.isNaN(new Date(ticket.createdAt).getTime()) ? "—" : dateTimeFormat.format(new Date(ticket.createdAt))}</td>
                                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-500">{Number.isNaN(new Date(ticket.updatedAt).getTime()) ? "—" : dateTimeFormat.format(new Date(ticket.updatedAt))}</td>
                                        <td className="px-4 py-3.5 text-right"><Link href={`/dashboard/tickets/${ticket.id}`} className="rounded-lg px-2.5 py-1.5 font-semibold text-blue-700 hover:bg-blue-50">Consulter</Link></td>
                                    </tr>
                                );
                            })}
                            {filteredTickets.length === 0 && <tr><td colSpan={7} className="px-5 py-9 text-center text-xs text-slate-500">{search ? "Aucun ticket ne correspond à cette recherche." : "Aucun ticket récent disponible."}</td></tr>}
                        </tbody>
                    </table>
                </div>
            </section>
<section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
                    <div>
                        <h2 className="text-sm font-bold text-slate-900">Déclarations de panne du jour</h2>
                        <p className="mt-1 text-xs text-slate-500">Déclarations d’équipement enregistrées aujourd’hui.</p>
                    </div>
                    <Link href="/dashboard/stock/assignments/reports" className="text-xs font-semibold text-blue-700 hover:text-blue-900">
                        Voir les déclarations
                    </Link>
                </div>
                {todayReports.length ? (
                    <ul className="divide-y divide-slate-100">
                        {todayReports.map((report) => {
                            const status = reportStatuses[report.status];
                            return (
                                <li key={report.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
                                        <Wrench size={16} aria-hidden="true" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-xs font-semibold text-slate-800">{report.equipmentName}</p>
                                        <p className="mt-1 truncate text-[11px] text-slate-500">{report.userName}</p>
                                    </div>
                                    <time className="text-[11px] text-slate-400">
                                        {Number.isNaN(new Date(report.createdAt).getTime()) ? "—" : dateTimeFormat.format(new Date(report.createdAt))}
                                    </time>
                                    <span className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-semibold ${status?.className ?? "bg-slate-100 text-slate-600"}`}>
                                        {status?.label ?? report.status}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <p className="px-5 py-8 text-center text-xs text-slate-500">Aucune déclaration de panne aujourd’hui.</p>
                )}
            </section>

            {isAdmin && (
                <section aria-labelledby="quick-actions-title">
                    <h2 id="quick-actions-title" className="mb-3 text-sm font-bold text-slate-900">Actions rapides</h2>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <QuickAction href="/dashboard/tickets" icon={Ticket} label="Gérer les tickets" />
                        <QuickAction href="/dashboard/users" icon={Users} label="Gérer les utilisateurs" />
                        <QuickAction href="/dashboard/stock" icon={Boxes} label="Gérer le stock" />
                        <QuickAction href="/dashboard/stock/assignments/reports" icon={FileWarning} label="Déclarations de panne" />
                    </div>
                </section>
            )}
        </main>
    );
}

function QuickAction({
    href,
    icon: Icon,
    label,
}: {
    href: string;
    icon: typeof Ticket;
    label: string;
}) {
    return (
        <Link
            href={href}
            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:text-blue-800"
        >
            <span className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-lg bg-blue-50 text-blue-700">
                    <Icon size={17} aria-hidden="true" />
                </span>
                {label}
            </span>
            <ArrowUpRight size={15} aria-hidden="true" className="text-slate-400 group-hover:text-blue-700" />
        </Link>
    );
}

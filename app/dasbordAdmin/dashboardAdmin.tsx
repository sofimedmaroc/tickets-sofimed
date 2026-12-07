"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    Activity,
    ArrowDown,
    ArrowRight,
    ArrowUp,
    ArrowUpRight,
    BarChart3,
    Boxes,
    CalendarDays,
    Check,
    CheckCircle2,
    Clock,
    FileWarning,
    Flag,
    FolderOpen,
    GitBranch,
    Hourglass,
    Laptop,
    MoreHorizontal,
    Rocket,
    Search,
    Settings,
    Ticket,
    TrendingUp,
    Users,
    Wrench,
} from "lucide-react";
import {
    Area,
    AreaChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { normalizeTicketStatus, TICKET_STATUS_LABELS, TICKET_STATUS_STYLES } from "@/shared/ticket-status";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { TicketStatusTracking } from "@/components/ticketui/ticket-status-tracking";

type DashboardTicket = {
    id: string;
    number: string;
    title: string;
    status: string;
    priority: string;
    createdAt: string;
    updatedAt: string;
    resolvedAt: string;
    resolutionConfirmed: boolean;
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
const weekdayFormat = new Intl.DateTimeFormat("fr-FR", { weekday: "short" });
const dayMonthFormat = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit" });
const monthYearFormat = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric" });
const dateTimeFormat = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
});
const tableDateFormat = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
});
// L'ordre des clés fixe l'ordre des parts du graphique et de la légende.
const ticketStatuses: Record<string, { label: string; color: string; className: string }> = {
    open: { label: TICKET_STATUS_LABELS.open, color: TICKET_STATUS_STYLES.open.color, className: TICKET_STATUS_STYLES.open.badge },
    pending: { label: TICKET_STATUS_LABELS.pending, color: TICKET_STATUS_STYLES.pending.color, className: TICKET_STATUS_STYLES.pending.badge },
    in_progress: { label: TICKET_STATUS_LABELS.in_progress, color: TICKET_STATUS_STYLES.in_progress.color, className: TICKET_STATUS_STYLES.in_progress.badge },
    processing: { label: TICKET_STATUS_LABELS.in_progress, color: TICKET_STATUS_STYLES.in_progress.color, className: TICKET_STATUS_STYLES.in_progress.badge },
    resolved: { label: TICKET_STATUS_LABELS.resolved, color: TICKET_STATUS_STYLES.resolved.color, className: TICKET_STATUS_STYLES.resolved.badge },
    closed: { label: TICKET_STATUS_LABELS.closed, color: TICKET_STATUS_STYLES.validated.color, className: TICKET_STATUS_STYLES.validated.badge },
    cancelled: { label: "Annulé", color: "#94a3b8", className: "border-slate-200 bg-slate-100 text-slate-700" },
};
const statusOrder = Object.keys(ticketStatuses);
const cardClass = "rounded-2xl border border-slate-200/70 bg-white shadow-sm";
const priorities: Record<string, { label: string; color: string }> = {
    urgent: { label: "Urgente", color: "bg-red-600" },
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

function formatDate(value: string, format: Intl.DateTimeFormat) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : format.format(date);
}

function isTimestampInRange(value: string, start: Date, end: Date) {
    const timestamp = new Date(value).getTime();
    return Number.isFinite(timestamp) && timestamp >= start.getTime() && timestamp < end.getTime();
}

function formatAxisDay(day: string) {
    const date = new Date(`${day}T12:00:00`);
    const weekday = weekdayFormat.format(date).replace(".", "");
    return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${dayMonthFormat.format(date)}`;
}

function formatMonth(day: string) {
    return monthYearFormat.format(new Date(`${day}T12:00:00`));
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Ticket; children: string }) {
    return (
        <h2 className="flex items-center gap-2.5 text-base font-bold text-slate-900">
            <Icon size={20} className="text-blue-600" aria-hidden="true" />
            {children}
        </h2>
    );
}

const cardTones = {
    blue: { badge: "bg-blue-500", wave: "text-blue-500" },
    orange: { badge: "bg-orange-500", wave: "text-orange-500" },
    green: { badge: "bg-green-600", wave: "text-green-600" },
    violet: { badge: "bg-violet-600", wave: "text-violet-600" },
};

function StatCard({
    title,
    value,
    icon: Icon,
    tone,
    delta,
    goodWhen,
    suffix = "",
    progress,
}: {
    title: string;
    value: number;
    icon: typeof Ticket;
    tone: keyof typeof cardTones;
    delta?: number | null;
    goodWhen?: "up" | "down";
    suffix?: string;
    progress?: number;
}) {
    let deltaColor = "text-slate-500";
    if (delta && goodWhen) deltaColor = (delta > 0) === (goodWhen === "up") ? "text-green-700" : "text-red-600";
    return (
        <article className={`${cardClass} relative overflow-hidden p-5`}>
            <svg viewBox="0 0 200 60" preserveAspectRatio="none" className={`pointer-events-none absolute bottom-0 right-0 h-14 w-3/5 ${cardTones[tone].wave}`} aria-hidden="true">
                <path d="M0 60 C60 58 80 30 125 32 C160 34 175 8 200 4 L200 60 Z" fill="currentColor" opacity="0.1" />
            </svg>
            <div className="relative flex items-center gap-4">
                <span className={`grid size-12 shrink-0 place-items-center rounded-full text-white shadow-md ${cardTones[tone].badge}`}>
                    <Icon size={24} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                    <p className="text-3xl font-bold leading-none tracking-tight text-slate-900">{numberFormat.format(value)}{suffix}</p>
                    <p className="mt-1.5 text-[13px] leading-4 text-slate-600">{title}</p>
                    {progress === undefined && (
                        <p className={`mt-2.5 flex items-center gap-1 text-xs font-semibold ${deltaColor}`} title="Par rapport à la période précédente de même durée">
                            {delta === null || delta === undefined ? (
                                <span className="font-normal text-slate-400">Pas de comparaison</span>
                            ) : (
                                <>
                                    {delta > 0 && <ArrowUp size={13} aria-hidden="true" />}
                                    {delta < 0 && <ArrowDown size={13} aria-hidden="true" />}
                                    {delta > 0 ? "+" : ""}{delta}%
                                    <span className="sr-only"> par rapport à la période précédente</span>
                                </>
                            )}
                        </p>
                    )}
                </div>
            </div>
            {progress !== undefined && (
                <div className="relative mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={title} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-green-600 transition-[width]" style={{ width: `${Math.max(0, Math.min(progress, 100))}%` }} />
                </div>
            )}
        </article>
    );
}

function TicketWorkflow({ statuses }: { statuses: StatusCount[] }) {
    const steps = [
        { key: "open", label: TICKET_STATUS_LABELS.open, icon: FolderOpen },
        { key: "pending", label: TICKET_STATUS_LABELS.pending, icon: Hourglass },
        { key: "in_progress", label: TICKET_STATUS_LABELS.in_progress, icon: Settings },
        { key: "resolved", label: TICKET_STATUS_LABELS.resolved, icon: Check },
        { key: "closed", label: TICKET_STATUS_LABELS.closed, icon: Flag },
    ];
    const counts = new Map(statuses.map(({ status, count }) => [status, count]));

    return (
        <section className={`${cardClass} p-5 sm:px-6`} aria-label="États des tickets">
            <SectionTitle icon={Activity}>Étapes du traitement</SectionTitle>
            <div className="overflow-x-auto">
                <ol className="mt-4 flex min-w-[680px]">
                    {steps.map((step, index) => {
                        const color = ticketStatuses[step.key].color;
                        const isLast = index === steps.length - 1;
                        return (
                            <li key={step.key} className="relative flex flex-1 flex-col items-center text-center">
                                {/* demi-trait avant le cercle */}
                                {index > 0 && <span className="absolute left-0 right-1/2 top-7 h-0.5" style={{ backgroundColor: color }} aria-hidden="true" />}
                                {/* demi-trait après le cercle */}
                                {!isLast && <span className="absolute left-1/2 right-0 top-7 h-0.5" style={{ backgroundColor: color }} aria-hidden="true" />}
                                {!isLast && <ArrowRight className="absolute -right-2.5 top-[18px] z-10 size-5 text-slate-500" aria-hidden="true" />}
                                <span className="relative grid size-14 place-items-center rounded-full text-white shadow-md ring-4 ring-white" style={{ backgroundColor: color }}>
                                    <step.icon size={24} aria-hidden="true" />
                                </span>
                                <span className="mt-2.5 px-2 text-sm font-bold text-slate-900">{step.label}</span>
                                <span className="mt-1 text-[13px] tabular-nums text-slate-500">({numberFormat.format(counts.get(step.key) ?? 0)})</span>
                            </li>
                        );
                    })}
                </ol>
            </div>
        </section>
    );
}

function TicketStatusChart({ statuses }: { statuses: StatusCount[] }) {
    const total = statuses.reduce((sum, item) => sum + item.count, 0);
    return (
        <div className="flex flex-1 flex-wrap items-center justify-center gap-5">
            <div className="relative size-48 shrink-0" role="img" aria-label={`Répartition de ${numberFormat.format(total)} tickets par statut`}>
                {statuses.length === 0 && <div className="absolute inset-2 rounded-full border-[26px] border-slate-100" aria-hidden="true" />}
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie data={statuses} dataKey="count" nameKey="status" innerRadius={62} outerRadius={92} startAngle={90} endAngle={-270} stroke="#fff" strokeWidth={2}>
                            {statuses.map((item) => <Cell key={item.status} fill={ticketStatuses[item.status]?.color ?? "#94a3b8"} />)}
                        </Pie>
                        <Tooltip
                            formatter={(value, status) => [numberFormat.format(Number(value)), ticketStatuses[String(status)]?.label ?? String(status)]}
                            contentStyle={{ border: "1px solid #e2e8f0", borderRadius: "12px", fontSize: "12px" }}
                            wrapperStyle={{ zIndex: 10 }}
                        />
                    </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold tracking-tight text-slate-900">{numberFormat.format(total)}</span>
                    <span className="text-sm text-slate-700">Tickets</span>
                </div>
            </div>
            <ul className="min-w-44 flex-1 space-y-3">
                {statuses.map((item) => (
                    <li key={item.status} className="flex items-center gap-2.5 text-xs text-slate-700">
                        <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: ticketStatuses[item.status]?.color ?? "#94a3b8" }} />
                        <span className="flex-1">{ticketStatuses[item.status]?.label ?? item.status}</span>
                        <span className="whitespace-nowrap tabular-nums text-slate-500"><strong className="text-slate-900">{numberFormat.format(item.count)}</strong> ({total ? Math.round((item.count / total) * 100) : 0}%)</span>
                    </li>
                ))}
                {statuses.length === 0 && <li className="text-center text-xs text-slate-500">Aucune donnée disponible pour cette période.</li>}
            </ul>
        </div>
    );
}

function TicketTrendChart({
    dailyCounts,
    granularity,
}: {
    dailyCounts: { day: string; created: number; resolved: number }[];
    granularity: "day" | "month";
}) {
    const showDots = dailyCounts.length <= 31;
    return (
        <div className="h-56 w-full min-w-0" role="img" aria-label="Évolution des tickets créés et résolus">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyCounts} margin={{ top: 8, right: 28, bottom: 0, left: -24 }}>
                    <defs>
                        <linearGradient id="createdFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#2563eb" stopOpacity={0.18} />
                            <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="resolvedFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#16a34a" stopOpacity={0.18} />
                            <stop offset="100%" stopColor="#16a34a" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="day" tickFormatter={granularity === "month" ? formatMonth : formatAxisDay} tickLine={false} axisLine={false} minTickGap={16} tick={{ fill: "#64748b", fontSize: 11 }} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#64748b", fontSize: 11 }} />
                    <Tooltip
                        labelFormatter={(day) => granularity === "month" ? formatMonth(String(day)) : new Date(`${day}T12:00:00`).toLocaleDateString("fr-FR")}
                        cursor={{ stroke: "#94a3b8", strokeDasharray: "4 4" }}
                        contentStyle={{ border: "1px solid #e2e8f0", borderRadius: "12px", fontSize: "12px" }}
                    />
                    {/* "monotone" évite que la courbe descende sous zéro */}
                    <Area type="monotone" dataKey="created" name="Créés" stroke="#2563eb" strokeWidth={2} fill="url(#createdFill)" dot={showDots ? { r: 4, fill: "#2563eb", stroke: "#fff", strokeWidth: 2, fillOpacity: 1 } : false} />
                    <Area type="monotone" dataKey="resolved" name="Résolus" stroke="#16a34a" strokeWidth={2} fill="url(#resolvedFill)" dot={showDots ? { r: 4, fill: "#16a34a", stroke: "#fff", strokeWidth: 2, fillOpacity: 1 } : false} />
                </AreaChart>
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
    ticketHistory,
    todayReports,
    stockItemCount,
    userCount,
    refreshedAt,
}: {
    user: { name: string; email: string };
    isAdmin: boolean;
    ticketHistory: DashboardTicket[];
    todayReports: DashboardReport[];
    stockItemCount: number | null;
    userCount: number | null;
    refreshedAt: string;
}) {
    const [search, setSearch] = useState("");
    const [period, setPeriod] = useState<"today" | "7days" | "30days" | "all" | "custom">("today");
    const [customStart, setCustomStart] = useState(() => localDateInputValue(new Date()));
    const [customEnd, setCustomEnd] = useState(() => localDateInputValue(new Date()));

    const range = useMemo(() => {
        const end = new Date();
        end.setHours(0, 0, 0, 0);
        end.setDate(end.getDate() + 1);
        if (period === "all") {
            const firstTicketDate = ticketHistory
                .map((ticket) => new Date(ticket.createdAt))
                .filter((date) => !Number.isNaN(date.getTime()))
                .reduce<Date | null>((earliest, date) =>
                    !earliest || date < earliest ? date : earliest, null);
            const start = firstTicketDate
                ? new Date(firstTicketDate.getFullYear(), firstTicketDate.getMonth(), 1)
                : new Date(end.getFullYear(), end.getMonth(), 1);
            const lastIncludedDay = new Date(end);
            lastIncludedDay.setDate(lastIncludedDay.getDate() - 1);
            const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000));
            return {
                start,
                end,
                days,
                granularity: "month" as const,
                label: "Tout l’historique",
                monthCount:
                    (lastIncludedDay.getFullYear() - start.getFullYear()) * 12 +
                    lastIncludedDay.getMonth() - start.getMonth() + 1,
            };
        }
        const start = new Date(end);
        const days = period === "today" ? 1 : period === "7days" ? 7 : period === "30days" ? 30 : Math.max(1, Math.round((new Date(`${customEnd}T00:00:00`).getTime() - new Date(`${customStart}T00:00:00`).getTime()) / 86400000) + 1);
        if (period === "custom") {
            const customStartDate = new Date(`${customStart}T00:00:00`);
            const customEndExclusive = new Date(`${customEnd}T00:00:00`);
            customEndExclusive.setDate(customEndExclusive.getDate() + 1);
            return { start: customStartDate, end: customEndExclusive, days, granularity: "day" as const, label: `${customStart} – ${customEnd}` };
        }
        start.setDate(start.getDate() - days);
        return { start, end, days, granularity: "day" as const, label: period === "today" ? "Aujourd’hui" : `Les ${days} derniers jours` };
    }, [period, customStart, customEnd, ticketHistory]);

    const periodTickets = useMemo(() => ticketHistory.filter((ticket) => {
        const createdAt = new Date(ticket.createdAt).getTime();
        return Number.isFinite(createdAt) &&
            createdAt >= range.start.getTime() &&
            createdAt < range.end.getTime();
    }), [ticketHistory, range.start, range.end]);

    const periodStatuses = useMemo(() => {
        const counts = new Map<string, number>();
        for (const ticket of periodTickets) {
            const status = normalizeTicketStatus(ticket.status);
            counts.set(status, (counts.get(status) ?? 0) + 1);
        }
        return [...counts].map(([status, count]) => ({ status, count }));
    }, [periodTickets]);

    const trendData = useMemo(() => {
        const bucketCount = range.granularity === "month"
            ? range.monthCount
            : Math.max(range.days, 7);
        const start = range.granularity === "month"
            ? new Date(range.start)
            : new Date(range.end);
        if (range.granularity === "day") start.setDate(start.getDate() - bucketCount);
        const counts = new Map<string, { created: number; resolved: number }>();
        const add = (value: string, field: "created" | "resolved") => {
            if (!value) return;
            const date = new Date(value);
            if (!(date >= start && date < range.end)) return;
            const key = localDateInputValue(
                range.granularity === "month"
                    ? new Date(date.getFullYear(), date.getMonth(), 1)
                    : date,
            );
            const entry = counts.get(key) ?? { created: 0, resolved: 0 };
            entry[field] += 1;
            counts.set(key, entry);
        };
        for (const ticket of ticketHistory) {
            if (!isTimestampInRange(ticket.createdAt, range.start, range.end)) continue;
            add(ticket.createdAt, "created");
            add(ticket.resolvedAt, "resolved");
        }
        return Array.from({ length: bucketCount }, (_, index) => {
            const day = new Date(start);
            if (range.granularity === "month") {
                day.setMonth(start.getMonth() + index);
            } else {
                day.setDate(start.getDate() + index);
            }
            const key = localDateInputValue(day);
            return { day: key, created: counts.get(key)?.created ?? 0, resolved: counts.get(key)?.resolved ?? 0 };
        });
    }, [ticketHistory, range]);

    const previousRange = useMemo(() => {
        if (period === "all") return null;
        const start = new Date(range.start);
        start.setDate(start.getDate() - range.days);
        return { start, end: range.start };
    }, [period, range]);

    const previousTickets = useMemo(() => {
        if (!previousRange) return [];
        return ticketHistory.filter((ticket) => {
            return isTimestampInRange(ticket.createdAt, previousRange.start, previousRange.end);
        });
    }, [ticketHistory, previousRange]);

    const filteredTickets = useMemo(() => {
        const query = search.trim().toLocaleLowerCase("fr");
        return periodTickets
            .filter((ticket) =>
                !query || [ticket.number, ticket.title, ticket.creatorName ?? ""].some((value) => value.toLocaleLowerCase("fr").includes(query)),
            )
            .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
            .slice(0, 5);
    }, [periodTickets, search]);

    const countStatus = (status: string) => periodStatuses.find((item) => item.status === status)?.count ?? 0;
    const periodTotal = periodTickets.length;
    const resolutionRate = periodTotal ? Math.round(((countStatus("resolved") + countStatus("closed")) / periodTotal) * 100) : 0;
    const orderedStatuses = [...periodStatuses].sort((left, right) => statusOrder.indexOf(left.status) - statusOrder.indexOf(right.status));
    const deltaFor = (status?: string | string[]) => {
        const matches = (ticket: DashboardTicket) => !status || (Array.isArray(status) ? status.includes(ticket.status) : ticket.status === status);
        const previous = previousTickets.filter(matches).length;
        if (!previous) return null;
        return Math.round(((periodTickets.filter(matches).length - previous) / previous) * 100);
    };

    const cards = [
        { title: "Tickets créés", value: periodTotal, icon: Ticket, tone: "blue" as const, delta: deltaFor() },
        { title: TICKET_STATUS_LABELS.pending, value: countStatus("pending"), icon: Hourglass, tone: "orange" as const, delta: deltaFor("pending") },
        { title: TICKET_STATUS_LABELS.in_progress, value: countStatus("in_progress"), icon: Clock, tone: "violet" as const, delta: deltaFor(["in_progress", "processing"]) },
        { title: TICKET_STATUS_LABELS.resolved, value: countStatus("resolved"), icon: Check, tone: "orange" as const, delta: deltaFor("resolved"), goodWhen: "down" as const },
        { title: TICKET_STATUS_LABELS.closed, value: countStatus("closed"), icon: CheckCircle2, tone: "green" as const, delta: deltaFor("closed"), goodWhen: "up" as const },
        { title: "Taux de résolution", value: resolutionRate, icon: CheckCircle2, tone: "green" as const, suffix: "%", progress: resolutionRate },
    ];

    const bannerTitle = !periodTotal
        ? "Aucun ticket sur la période"
        : resolutionRate >= 50
            ? "Tout est sous contrôle !"
            : "Des tickets restent à traiter";

    return (
        <main className="mx-auto w-full max-w-[1600px] space-y-4 bg-slate-50 p-4 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex w-full items-center gap-3 rounded-full border border-slate-200/80 bg-white px-4 py-2.5 text-slate-400 shadow-sm focus-within:ring-2 focus-within:ring-blue-500/40 sm:max-w-md">
                    <Search size={17} aria-hidden="true" />
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Rechercher un ticket..."
                        aria-label="Rechercher un ticket sur la période"
                        className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
                    />
                </label>
                <p className="flex items-center gap-2 text-xs text-slate-500"><Activity size={15} className="text-blue-600" aria-hidden="true" />Actualisé le {formatDate(refreshedAt, dateTimeFormat)}</p>
            </div>

            <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-4">
                    <Ticket size={44} className="shrink-0 -rotate-12 fill-blue-600 text-white drop-shadow" strokeWidth={1.5} aria-hidden="true" />
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Suivi des Tickets</h1>
                        <p className="text-sm text-slate-500">Bonjour {user.name}, voici la vue d’ensemble de l’activité SAV.</p>
                    </div>
                </div>
                <div className="flex flex-col gap-2 lg:items-end">
                    <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-full border border-slate-200/80 bg-white p-1 shadow-sm" role="group" aria-label="Filtrer par période">
                        {([["today", "Aujourd’hui"], ["7days", "7 jours"], ["30days", "30 jours"], ["all", "Tout"], ["custom", "Personnalisé"]] as const).map(([key, label]) => (
                            <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)} className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${period === key ? "bg-blue-600 text-white shadow-sm" : "text-slate-700 hover:bg-slate-100"}`}>
                                {label}
                                {key === "custom" && <CalendarDays size={15} aria-hidden="true" />}
                            </button>
                        ))}
                    </div>
                    {period === "custom" && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <label className="sr-only" htmlFor="range-start">Du</label>
                            <input id="range-start" type="date" value={customStart} max={customEnd} onChange={(event) => event.target.value && setCustomStart(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-slate-700" />
                            <span>au</span>
                            <label className="sr-only" htmlFor="range-end">Au</label>
                            <input id="range-end" type="date" value={customEnd} min={customStart} max={localDateInputValue(new Date())} onChange={(event) => event.target.value && setCustomEnd(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-slate-700" />
                        </div>
                    )}
                </div>
            </header>

            <section aria-label={`Statistiques pour ${range.label}`}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-800">Statistiques des tickets</h2>
                    <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        Date de création : {range.label}
                    </span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6" aria-label="Indicateurs clés">
                    {cards.map((card) => <StatCard key={card.title} {...card} />)}
                </div>
            </section>

            <TicketWorkflow statuses={periodStatuses} />

            <div className="grid gap-4 xl:grid-cols-12">
                <section className={`${cardClass} min-w-0 p-4 xl:col-span-8`}>
                    <div className="flex items-center justify-between gap-3 px-1">
                        <SectionTitle icon={Ticket}>Liste des tickets récents</SectionTitle>
                        <Link href="/dashboard/tickets" className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900">
                            Voir tous <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                    </div>
                    <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[720px] text-left text-xs">
                            <thead className="bg-slate-50 text-slate-700">
                                <tr>
                                    {["# Ticket", "Sujet", "Statut", "Priorité", "Créé le", "Dernière mise à jour", "Actions"].map((heading) => (
                                        <th key={heading} scope="col" className="whitespace-nowrap px-2.5 py-2.5 font-semibold">{heading}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 border-b border-slate-100">
                                {filteredTickets.map((ticket) => {
                                    const status = ticketStatuses[ticket.status];
                                    const priority = priorities[ticket.priority];
                                    return (
                                        <tr key={ticket.id} className="transition-colors hover:bg-blue-50/40">
                                            <td className="whitespace-nowrap px-2.5 py-3 text-slate-800">{ticket.number}</td>
                                            <td className="px-2.5 py-3">
                                                <Link href={`/dashboard/tickets/${ticket.id}`} title={`${ticket.title} — ${ticket.creatorName || "Demandeur non renseigné"}`} className="block max-w-40 truncate text-slate-800 2xl:max-w-72 hover:text-blue-700">{ticket.title}</Link>
                                            </td>
                                            <td className="px-2.5 py-3"><span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${status?.className ?? "border-slate-200 bg-slate-100 text-slate-700"}`}>{status?.label ?? ticket.status}</span></td>
                                            <td className="px-2.5 py-3"><span className="inline-flex items-center gap-2 whitespace-nowrap text-slate-700"><span className={`size-2.5 rounded-full ${priority?.color ?? "bg-slate-400"}`} />{priority?.label ?? ticket.priority}</span></td>
                                            <td className="whitespace-nowrap px-2.5 py-3 tabular-nums text-slate-600">{formatDate(ticket.createdAt, tableDateFormat)}</td>
                                            <td className="whitespace-nowrap px-2.5 py-3 tabular-nums text-slate-600">{formatDate(ticket.updatedAt, tableDateFormat)}</td>
                                            <td className="px-2.5 py-3 text-center">
                                                <div className="inline-flex items-center gap-1">
                                                <Dialog>
                                                    <DialogTrigger asChild>
                                                        <button type="button" aria-label={`Suivi du ticket ${ticket.number}`} title="Suivi du ticket" className="inline-grid size-7 place-items-center rounded-lg text-slate-700 hover:bg-blue-50 hover:text-blue-700"><GitBranch size={16} aria-hidden="true" /></button>
                                                    </DialogTrigger>
                                                    <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-slate-200 shadow-2xl sm:max-w-3xl">
                                                        <DialogHeader className="rounded-t-2xl border-slate-100 bg-white pr-12">
                                                            <DialogTitle className="flex items-center gap-2.5 text-lg text-slate-900">
                                                                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600"><GitBranch className="size-4" aria-hidden="true" /></span>
                                                                Suivi du ticket
                                                            </DialogTitle>
                                                            <DialogDescription className="break-words pl-0 text-slate-500 sm:pl-[46px]">
                                                                <span className="font-semibold text-slate-700">{ticket.number}</span> · {ticket.title}
                                                            </DialogDescription>
                                                        </DialogHeader>
                                                        <TicketStatusTracking ticketId={ticket.id} status={ticket.status} confirmed={ticket.resolutionConfirmed} priority={ticket.priority as "low" | "medium" | "high" | "urgent"} />
                                                    </DialogContent>
                                                </Dialog>
                                                <Link href={`/dashboard/tickets/${ticket.id}`} aria-label={`Consulter le ticket ${ticket.number}`} title="Consulter" className="inline-grid size-7 place-items-center rounded-lg text-slate-700 hover:bg-blue-50 hover:text-blue-700"><MoreHorizontal size={17} aria-hidden="true" /></Link>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {filteredTickets.length === 0 && <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-500">{search ? "Aucun ticket ne correspond à cette recherche." : "Aucun ticket sur la période."}</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className={`${cardClass} flex min-w-0 flex-col gap-4 p-5 xl:col-span-4`}>
                    <SectionTitle icon={BarChart3}>Répartition par statut</SectionTitle>
                    <TicketStatusChart statuses={orderedStatuses} />
                </section>

                <section className={`${cardClass} min-w-0 p-4 sm:p-5 xl:col-span-8`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <SectionTitle icon={TrendingUp}>Évolution des tickets</SectionTitle>
                        <div className="flex items-center gap-4 text-xs text-slate-600">
                            <span className="text-slate-400">{range.granularity === "month" ? range.label : range.days < 7 ? "Sur 7 jours" : range.label}</span>
                            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-blue-600" />Créés</span>
                            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-green-600" />Résolus</span>
                        </div>
                    </div>
                    <div className="mt-3"><TicketTrendChart dailyCounts={trendData} granularity={range.granularity} /></div>
                </section>

                <aside className="relative flex min-h-44 items-center overflow-hidden rounded-2xl bg-gradient-to-br from-blue-100 to-indigo-50 p-6 xl:col-span-4">
                    <svg viewBox="0 0 400 80" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full text-blue-300" aria-hidden="true">
                        <path d="M0 80 C80 20 150 70 230 45 C300 22 350 40 400 15 L400 80 Z" fill="currentColor" opacity="0.3" />
                    </svg>
                    <div className="relative flex w-full items-center gap-3">
                        <Rocket size={30} className="shrink-0 self-start text-blue-600" aria-hidden="true" />
                        <div className="flex-1">
                            <h2 className="text-base font-bold text-slate-900">{bannerTitle}</h2>
                            <p className="mt-1.5 text-sm text-slate-600">Votre taux de résolution est de <strong className="text-lg text-blue-700">{resolutionRate}%</strong></p>
                        </div>
                        <div className="relative hidden shrink-0 sm:block" aria-hidden="true">
                            <Laptop size={96} strokeWidth={1} className="fill-white text-blue-800" />
                            {periodTotal > 0 && resolutionRate >= 50 && (
                                <span className="absolute left-1/2 top-[45%] grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-green-600 text-white"><Check size={19} strokeWidth={3} /></span>
                            )}
                        </div>
                    </div>
                </aside>
            </div>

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
                        <QuickAction href="/dashboard/users" icon={Users} label="Gérer les utilisateurs" detail={userCount === null ? "Donnée indisponible" : `${numberFormat.format(userCount)} profils`} />
                        <QuickAction href="/dashboard/stock" icon={Boxes} label="Gérer le stock" detail={stockItemCount === null ? "Donnée indisponible" : `${numberFormat.format(stockItemCount)} équipements`} />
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
    detail,
}: {
    href: string;
    icon: typeof Ticket;
    label: string;
    detail?: string;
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
                <span>
                    {label}
                    {detail && <span className="block text-xs font-normal text-slate-500">{detail}</span>}
                </span>
            </span>
            <ArrowUpRight size={15} aria-hidden="true" className="text-slate-400 group-hover:text-blue-700" />
        </Link>
    );
}
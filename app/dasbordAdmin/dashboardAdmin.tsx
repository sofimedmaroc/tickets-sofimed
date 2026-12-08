"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    Activity,
    AlertTriangle,
    ArrowDown,
    ArrowRight,
    ArrowUp,
    ArrowUpRight,
    BarChart3,
    Boxes,
    CalendarDays,
    Check,
    CheckCircle2,
    ChevronRight,
    FileWarning,
    Flag,
    FolderOpen,
    GitBranch,
    Hourglass,
    Info,
    Laptop,
    Monitor,
    MoreHorizontal,
    Search,
    Settings,
    Siren,
    Ticket,
    TrendingUp,
    Users,
    Wrench,
} from "lucide-react";
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    LabelList,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { getTicketTrackingStatus, normalizeTicketStatus, TICKET_STATUS_LABELS, TICKET_STATUS_STYLES, TICKET_TRACKING_STATUS_LABELS } from "@/shared/ticket-status";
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
const timeFormat = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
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
    awaiting_validation: { label: TICKET_TRACKING_STATUS_LABELS.awaiting_validation, color: TICKET_STATUS_STYLES.awaiting_validation.color, className: TICKET_STATUS_STYLES.awaiting_validation.badge },
    validated: { label: TICKET_TRACKING_STATUS_LABELS.validated, color: TICKET_STATUS_STYLES.validated.color, className: TICKET_STATUS_STYLES.validated.badge },
    closed: { label: TICKET_STATUS_LABELS.closed, color: TICKET_STATUS_STYLES.validated.color, className: TICKET_STATUS_STYLES.validated.badge },
    cancelled: { label: "Annulé", color: "#94a3b8", className: "border-slate-200 bg-slate-100 text-slate-700" },
};
const statusOrder = Object.keys(ticketStatuses);
const cardClass = "rounded-2xl border border-slate-200/70 bg-white shadow-sm";

const priorities: Record<string, { label: string; hex: string; pill: string }> = {
    urgent: { label: "Urgente", hex: "#dc2626", pill: "bg-red-100 text-red-700" },
    high: { label: "Haute", hex: "#f97316", pill: "bg-rose-100 text-rose-700" },
    medium: { label: "Normale", hex: "#3b82f6", pill: "bg-amber-100 text-amber-700" },
    low: { label: "Basse", hex: "#10b981", pill: "bg-emerald-100 text-emerald-700" },
};
const priorityOrder = ["urgent", "high", "medium", "low"];

const reportStatuses: Record<string, { label: string; className: string }> = {
    draft: { label: "Brouillon", className: "bg-slate-100 text-slate-700" },
    submitted: { label: "Soumis", className: "bg-amber-100 text-amber-700" },
    approved: { label: "Approuvé", className: "bg-emerald-100 text-emerald-700" },
    rejected: { label: "Rejeté", className: "bg-rose-100 text-rose-700" },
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
    return dayMonthFormat.format(new Date(`${day}T12:00:00`));
}

function formatAxisDayLong(day: string) {
    const date = new Date(`${day}T12:00:00`);
    const weekday = weekdayFormat.format(date).replace(".", "");
    return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${dayMonthFormat.format(date)}`;
}

function formatMonth(day: string) {
    return monthYearFormat.format(new Date(`${day}T12:00:00`));
}

function localDateInputValue(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

/* ------------------------------------------------------------------ */
/* Petits composants                                                   */
/* ------------------------------------------------------------------ */

function SectionTitle({ icon: Icon, children, extra }: { icon: typeof Ticket; children: string; extra?: string }) {
    return (
        <h2 className="flex items-center gap-2.5 text-base font-bold text-slate-900">
            <Icon size={20} className="shrink-0 fill-blue-100 text-blue-600" aria-hidden="true" />
            <span>
                {children}
                {extra && <span className="font-normal text-slate-600"> ({extra})</span>}
            </span>
        </h2>
    );
}

function SeeAll({ href, children }: { href: string; children: string }) {
    return (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800">
            {children} <ArrowRight size={14} aria-hidden="true" />
        </Link>
    );
}

const kpiTones = {
    blue: { card: "bg-gradient-to-br from-blue-50 to-white ring-blue-100", circle: "bg-blue-600" },
    green: { card: "bg-gradient-to-br from-emerald-50 to-white ring-emerald-100", circle: "bg-emerald-500" },
    orange: { card: "bg-gradient-to-br from-orange-50 to-white ring-orange-100", circle: "bg-orange-500" },
    violet: { card: "bg-gradient-to-br from-violet-50 to-white ring-violet-100", circle: "bg-violet-600" },
    cyan: { card: "bg-gradient-to-br from-cyan-50 to-white ring-cyan-100", circle: "bg-cyan-500" },
};

function KpiCard({
    title,
    value,
    icon: Icon,
    tone,
    href,
    delta,
    goodWhen,
    suffix = "",
    unavailable = false,
}: {
    title: string;
    value: number;
    icon: typeof Ticket;
    tone: keyof typeof kpiTones;
    href: string;
    delta?: number | null;
    goodWhen?: "up" | "down";
    suffix?: string;
    unavailable?: boolean;
}) {
    let deltaColor = "text-slate-500";
    if (delta && goodWhen) deltaColor = (delta > 0) === (goodWhen === "up") ? "text-emerald-600" : "text-red-600";
    const showDelta = delta !== undefined && delta !== null;

    return (
        <Link
            href={href}
            className={`group relative flex items-center gap-4 rounded-2xl p-5 shadow-sm ring-1 transition-all hover:-translate-y-0.5 hover:shadow-md ${kpiTones[tone].card}`}
        >
            <span className={`grid size-14 shrink-0 place-items-center rounded-full text-white shadow-md ${kpiTones[tone].circle}`}>
                <Icon size={26} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-3xl font-bold leading-none tracking-tight text-slate-900 tabular-nums">
                    {unavailable ? "—" : `${numberFormat.format(value)}${suffix}`}
                </p>
                <p className="mt-2 truncate text-sm text-slate-600">{title}</p>
            </div>
            {showDelta ? (
                <span
                    className={`absolute right-4 top-4 flex items-center gap-0.5 text-xs font-semibold ${deltaColor}`}
                    title="Par rapport à la période précédente de même durée"
                >
                    {delta > 0 && <ArrowUp size={13} aria-hidden="true" />}
                    {delta < 0 && <ArrowDown size={13} aria-hidden="true" />}
                    {delta > 0 ? "+" : ""}{delta}%
                </span>
            ) : (
                <ChevronRight size={18} className="absolute right-4 top-4 text-slate-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            )}
        </Link>
    );
}

/* ------------------------------------------------------------------ */
/* Étapes du traitement (inchangé)                                     */
/* ------------------------------------------------------------------ */

function TicketWorkflow({ statuses }: { statuses: StatusCount[] }) {
    const counts = new Map(statuses.map(({ status, count }) => [status, count]));
    // Une seule étape finale : « Validé » remplace « En attente de validation » dès qu'il n'y a plus de ticket à valider.
    const finalKey = (counts.get("awaiting_validation") ?? 0) > 0 ? "awaiting_validation" : "validated";
    const steps = [
        { key: "open", label: TICKET_STATUS_LABELS.open, icon: FolderOpen },
        { key: "pending", label: TICKET_STATUS_LABELS.pending, icon: Hourglass },
        { key: "in_progress", label: TICKET_STATUS_LABELS.in_progress, icon: Settings },
        { key: "resolved", label: TICKET_STATUS_LABELS.resolved, icon: Check },
        {
            key: finalKey,
            label: TICKET_TRACKING_STATUS_LABELS[finalKey],
            icon: finalKey === "validated" ? Flag : Hourglass,
        },
    ];

    return (
        <section className={`${cardClass} p-5 sm:px-6`} aria-label="États des tickets">
            <SectionTitle icon={Activity}>Étapes du traitement</SectionTitle>
            <div className="overflow-x-auto">
                <ol className="mt-4 flex min-w-[700px]">
                    {steps.map((step, index) => {
                        const color = ticketStatuses[step.key].color;
                        const isLast = index === steps.length - 1;
                        return (
                            <li key={step.key} className="relative flex flex-1 flex-col items-center text-center">
                                {index > 0 && <span className="absolute left-0 right-1/2 top-7 h-0.5" style={{ backgroundColor: color }} aria-hidden="true" />}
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

/* ------------------------------------------------------------------ */
/* Graphiques                                                          */
/* ------------------------------------------------------------------ */

function TicketStatusChart({ statuses }: { statuses: StatusCount[] }) {
    const total = statuses.reduce((sum, item) => sum + item.count, 0);
    return (
        <div className="flex flex-1 flex-wrap items-center justify-center gap-6">
            <div className="relative size-44 shrink-0" role="img" aria-label={`Répartition de ${numberFormat.format(total)} tickets par statut`}>
                {statuses.length === 0 && <div className="absolute inset-2 rounded-full border-[22px] border-slate-100" aria-hidden="true" />}
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie data={statuses} dataKey="count" nameKey="status" innerRadius={58} outerRadius={84} startAngle={90} endAngle={-270} stroke="#fff" strokeWidth={2}>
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
                    <span className="text-sm text-slate-700">Total</span>
                </div>
            </div>
            <ul className="min-w-44 flex-1 space-y-3.5">
                {statuses.map((item) => (
                    <li key={item.status} className="flex items-center gap-2.5 text-sm text-slate-700">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: ticketStatuses[item.status]?.color ?? "#94a3b8" }} />
                        <span className="flex-1 truncate">{ticketStatuses[item.status]?.label ?? item.status}</span>
                        <span className="whitespace-nowrap tabular-nums text-slate-600">
                            <strong className="text-slate-900">{numberFormat.format(item.count)}</strong> ({total ? Math.round((item.count / total) * 100) : 0}%)
                        </span>
                    </li>
                ))}
                {statuses.length === 0 && <li className="text-center text-xs text-slate-500">Aucune donnée pour cette période.</li>}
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
        <div className="h-52 w-full min-w-0" role="img" aria-label="Évolution des tickets créés et résolus">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyCounts} margin={{ top: 8, right: 12, bottom: 0, left: -24 }}>
                    <defs>
                        <linearGradient id="createdFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#2563eb" stopOpacity={0.2} />
                            <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="resolvedFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10b981" stopOpacity={0.15} />
                            <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="day" tickFormatter={granularity === "month" ? formatMonth : formatAxisDay} tickLine={false} axisLine={false} minTickGap={24} tick={{ fill: "#64748b", fontSize: 11 }} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#64748b", fontSize: 11 }} />
                    <Tooltip
                        labelFormatter={(day) => granularity === "month" ? formatMonth(String(day)) : formatAxisDayLong(String(day))}
                        cursor={{ stroke: "#94a3b8", strokeDasharray: "4 4" }}
                        contentStyle={{ border: "1px solid #e2e8f0", borderRadius: "12px", fontSize: "12px" }}
                    />
                    <Area type="monotone" dataKey="created" name="Créés" stroke="#2563eb" strokeWidth={2.5} fill="url(#createdFill)" dot={showDots ? { r: 3.5, fill: "#2563eb", stroke: "#fff", strokeWidth: 2, fillOpacity: 1 } : false} />
                    <Area type="monotone" dataKey="resolved" name="Résolus" stroke="#10b981" strokeWidth={2.5} fill="url(#resolvedFill)" dot={showDots ? { r: 3.5, fill: "#10b981", stroke: "#fff", strokeWidth: 2, fillOpacity: 1 } : false} />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}

function PriorityChart({ tickets }: { tickets: DashboardTicket[] }) {
    const data = priorityOrder.map((key) => ({
        key,
        label: priorities[key].label,
        color: priorities[key].hex,
        count: tickets.filter((ticket) => ticket.priority === key).length,
    }));

    return (
        <div className="flex flex-1 flex-col">
            <div className="h-40 w-full min-w-0" role="img" aria-label="Tickets par priorité">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 22, right: 4, bottom: 0, left: 4 }}>
                        <XAxis dataKey="label" hide />
                        <Tooltip
                            cursor={{ fill: "#f1f5f9" }}
                            formatter={(value) => [numberFormat.format(Number(value)), "Tickets"]}
                            contentStyle={{ border: "1px solid #e2e8f0", borderRadius: "12px", fontSize: "12px" }}
                        />
                        <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={56}>
                            {data.map((item) => <Cell key={item.key} fill={item.color} />)}
                            <LabelList dataKey="count" position="top" className="fill-slate-900 text-sm font-bold" />
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <ul className="mt-2 grid grid-cols-4 border-t border-slate-100 pt-3 text-center">
                {data.map((item) => (
                    <li key={item.key} className="flex flex-col items-center gap-1.5 text-xs text-slate-700">
                        <Flag size={18} style={{ color: item.color }} aria-hidden="true" />
                        {item.label}
                    </li>
                ))}
            </ul>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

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
                .reduce<Date | null>((earliest, date) => (!earliest || date < earliest ? date : earliest), null);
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
        return { start, end, days, granularity: "day" as const, label: period === "today" ? "Aujourd’hui" : `${days} derniers jours` };
    }, [period, customStart, customEnd, ticketHistory]);

    const periodTickets = useMemo(() => ticketHistory.filter((ticket) => {
        const createdAt = new Date(ticket.createdAt).getTime();
        return Number.isFinite(createdAt) && createdAt >= range.start.getTime() && createdAt < range.end.getTime();
    }), [ticketHistory, range.start, range.end]);

    const periodStatuses = useMemo(() => {
        const counts = new Map<string, number>();
        for (const ticket of periodTickets) {
            const status = getTicketTrackingStatus(ticket.status, ticket.resolutionConfirmed);
            counts.set(status, (counts.get(status) ?? 0) + 1);
        }
        return [...counts].map(([status, count]) => ({ status, count }));
    }, [periodTickets]);

    const trendData = useMemo(() => {
        const bucketCount = range.granularity === "month" ? range.monthCount : Math.max(range.days, 7);
        const start = range.granularity === "month" ? new Date(range.start) : new Date(range.end);
        if (range.granularity === "day") start.setDate(start.getDate() - bucketCount);
        const counts = new Map<string, { created: number; resolved: number }>();
        const add = (value: string, field: "created" | "resolved") => {
            if (!value) return;
            const date = new Date(value);
            if (!(date >= start && date < range.end)) return;
            const key = localDateInputValue(range.granularity === "month" ? new Date(date.getFullYear(), date.getMonth(), 1) : date);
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
            if (range.granularity === "month") day.setMonth(start.getMonth() + index);
            else day.setDate(start.getDate() + index);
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
        return ticketHistory.filter((ticket) => isTimestampInRange(ticket.createdAt, previousRange.start, previousRange.end));
    }, [ticketHistory, previousRange]);

    const filteredTickets = useMemo(() => {
        const query = search.trim().toLocaleLowerCase("fr");
        return periodTickets
            .filter((ticket) => !query || [ticket.number, ticket.title, ticket.creatorName ?? ""].some((value) => value.toLocaleLowerCase("fr").includes(query)))
            .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
            .slice(0, 5);
    }, [periodTickets, search]);

    // Alertes calculées à partir des données existantes (tous tickets actifs, pas seulement la période).
    const alerts = useMemo(() => {
        const active = ticketHistory.filter((ticket) => ["open", "pending", "in_progress"].includes(normalizeTicketStatus(ticket.status)));
        const priorityTickets = active.filter((ticket) => ticket.priority === "urgent" || ticket.priority === "high");
        const pendingTickets = active.filter((ticket) => normalizeTicketStatus(ticket.status) === "pending");
        const toConfirm = ticketHistory.filter((ticket) => normalizeTicketStatus(ticket.status) === "resolved" && !ticket.resolutionConfirmed);

        const list: { key: string; level: "urgent" | "warning" | "info"; title: string; detail: string; href: string }[] = [];
        if (priorityTickets.length) list.push({ key: "priority", level: "urgent", title: "Tickets prioritaires non traités", detail: `${priorityTickets.length} ticket${priorityTickets.length > 1 ? "s" : ""} urgent${priorityTickets.length > 1 ? "s" : ""} ou haute priorité`, href: "/dashboard/tickets" });
        if (todayReports.length) list.push({ key: "reports", level: "warning", title: "Déclarations de panne", detail: `${todayReports.length} déclaration${todayReports.length > 1 ? "s" : ""} aujourd’hui`, href: "/dashboard/stock/assignments/reports" });
        if (pendingTickets.length) list.push({ key: "pending", level: "info", title: `Tickets « ${TICKET_STATUS_LABELS.pending} »`, detail: `${pendingTickets.length} ticket${pendingTickets.length > 1 ? "s" : ""} à suivre`, href: "/dashboard/tickets" });
        if (toConfirm.length) list.push({ key: "confirm", level: "info", title: "Résolutions à confirmer", detail: `${toConfirm.length} ticket${toConfirm.length > 1 ? "s" : ""} en attente de validation`, href: "/dashboard/tickets" });
        return { list: list.slice(0, 3), total: list.length, priorityCount: priorityTickets.length };
    }, [ticketHistory, todayReports]);

    const countStatus = (status: string) => periodStatuses.find((item) => item.status === status)?.count ?? 0;
    const periodTotal = periodTickets.length;
    const resolutionRate = periodTotal ? Math.round(((countStatus("awaiting_validation") + countStatus("validated")) / periodTotal) * 100) : 0;
    const orderedStatuses = [...periodStatuses].sort((left, right) => statusOrder.indexOf(left.status) - statusOrder.indexOf(right.status));
    const deltaFor = (status?: string | string[]) => {
        const matches = (ticket: DashboardTicket) => !status || (Array.isArray(status) ? status.includes(ticket.status) : ticket.status === status);
        const previous = previousTickets.filter(matches).length;
        if (!previous) return null;
        return Math.round(((periodTickets.filter(matches).length - previous) / previous) * 100);
    };

    const kpis = [
        { title: "Équipements au total", value: stockItemCount ?? 0, unavailable: stockItemCount === null, icon: Laptop, tone: "blue" as const, href: "/dashboard/stock" },
        { title: "Taux de résolution", value: resolutionRate, suffix: "%", icon: CheckCircle2, tone: "green" as const, href: "/dashboard/tickets" },
        { title: TICKET_STATUS_LABELS.pending, value: countStatus("pending"), icon: AlertTriangle, tone: "orange" as const, href: "/dashboard/tickets", delta: deltaFor("pending"), goodWhen: "down" as const },
        { title: TICKET_STATUS_LABELS.in_progress, value: countStatus("in_progress"), icon: Wrench, tone: "violet" as const, href: "/dashboard/tickets", delta: deltaFor(["in_progress", "processing"]), goodWhen: "down" as const },
        { title: "Tickets ouverts", value: countStatus("open"), icon: Ticket, tone: "cyan" as const, href: "/dashboard/tickets", delta: deltaFor("open"), goodWhen: "down" as const },
    ];

    const alertStyles = {
        urgent: { row: "bg-red-50", icon: AlertTriangle, iconClass: "fill-red-600 text-white", badge: "bg-red-100 text-red-700", label: "Urgent" },
        warning: { row: "bg-amber-50", icon: AlertTriangle, iconClass: "fill-amber-500 text-white", badge: "bg-amber-100 text-amber-700", label: "Attention" },
        info: { row: "bg-blue-50", icon: Info, iconClass: "fill-blue-600 text-white", badge: "bg-blue-100 text-blue-700", label: "À suivre" },
    };

    const healthy = alerts.priorityCount === 0;

    return (
        <main className="mx-auto w-full max-w-[1600px] space-y-5 bg-slate-50 p-4 sm:p-6">
            {/* En-tête */}
            <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-4">
                    <Monitor size={52} strokeWidth={1.5} className="shrink-0 fill-blue-50 text-blue-600" aria-hidden="true" />
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Gestion du Parc Informatique</h1>
                        <p className="text-base text-slate-600">Tableau de bord général · Bonjour {user.name}</p>
                    </div>
                </div>
                <label className="flex w-full items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-slate-500 shadow-sm focus-within:ring-2 focus-within:ring-blue-500/40 lg:max-w-md">
                    <Search size={18} aria-hidden="true" />
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Rechercher un ticket, un utilisateur..."
                        aria-label="Rechercher un ticket sur la période"
                        className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
                    />
                </label>
            </header>

            {/* Période */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-full border border-slate-200/80 bg-white p-1 shadow-sm" role="group" aria-label="Filtrer par période">
                        {([["today", "Aujourd’hui"], ["7days", "7 jours"], ["30days", "30 jours"], ["all", "Tout"], ["custom", "Personnalisé"]] as const).map(([key, label]) => (
                            <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)} className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${period === key ? "bg-blue-600 text-white shadow-sm" : "text-slate-700 hover:bg-slate-100"}`}>
                                {label}
                                {key === "custom" && <CalendarDays size={14} aria-hidden="true" />}
                            </button>
                        ))}
                    </div>
                    {period === "custom" && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <label className="sr-only" htmlFor="range-start">Du</label>
                            <input id="range-start" type="date" value={customStart} max={customEnd} onChange={(event) => event.target.value && setCustomStart(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-slate-700" />
                            <span>au</span>
                            <label className="sr-only" htmlFor="range-end">Au</label>
                            <input id="range-end" type="date" value={customEnd} min={customStart} max={localDateInputValue(new Date())} onChange={(event) => event.target.value && setCustomEnd(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-slate-700" />
                        </div>
                    )}
                </div>
                <p className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    Actualisé le {formatDate(refreshedAt, dateTimeFormat)}
                </p>
            </div>

            {/* KPIs */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5" aria-label={`Indicateurs clés — ${range.label}`}>
                {kpis.map((kpi) => <KpiCard key={kpi.title} {...kpi} />)}
            </section>

            {/* Graphiques */}
            <div className="grid gap-4 xl:grid-cols-12">
                <section className={`${cardClass} flex min-w-0 flex-col gap-4 p-5 xl:col-span-4`}>
                    <SectionTitle icon={BarChart3}>Vue d’ensemble</SectionTitle>
                    <TicketStatusChart statuses={orderedStatuses} />
                </section>

                <section className={`${cardClass} min-w-0 p-5 xl:col-span-5`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <SectionTitle icon={TrendingUp} extra={range.granularity === "month" ? range.label : range.days < 7 ? "7 jours" : range.label}>
                            Évolution des tickets
                        </SectionTitle>
                        <div className="flex items-center gap-4 text-xs text-slate-700">
                            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-blue-600" />Créés</span>
                            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-emerald-500" />Résolus</span>
                        </div>
                    </div>
                    <div className="mt-3"><TicketTrendChart dailyCounts={trendData} granularity={range.granularity} /></div>
                </section>

                <section className={`${cardClass} flex min-w-0 flex-col gap-2 p-5 xl:col-span-3`}>
                    <SectionTitle icon={Flag}>Tickets par priorité</SectionTitle>
                    <PriorityChart tickets={periodTickets} />
                </section>
            </div>

            {/* Tickets récents + alertes */}
            <div className="grid gap-4 xl:grid-cols-12">
                <section className={`${cardClass} min-w-0 p-5 xl:col-span-7`}>
                    <div className="flex items-center justify-between gap-3">
                        <SectionTitle icon={Ticket}>Tickets récents</SectionTitle>
                        <SeeAll href="/dashboard/tickets">Voir tous</SeeAll>
                    </div>
                    <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[640px] text-left text-xs">
                            <thead className="bg-slate-50 text-slate-700">
                                <tr>
                                    {["#", "Sujet", "Priorité", "Statut", "Mise à jour", ""].map((heading, index) => (
                                        <th key={index} scope="col" className="whitespace-nowrap px-2.5 py-2.5 font-semibold first:rounded-l-lg last:rounded-r-lg">{heading}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredTickets.map((ticket) => {
                                    const statusKey = getTicketTrackingStatus(ticket.status, ticket.resolutionConfirmed);
                                    const status = ticketStatuses[statusKey] ?? ticketStatuses[normalizeTicketStatus(ticket.status)] ?? ticketStatuses[ticket.status];
                                    const priority = priorities[ticket.priority];
                                    return (
                                        <tr key={ticket.id} className="transition-colors hover:bg-blue-50/40">
                                            <td className="whitespace-nowrap px-2.5 py-2.5 font-medium text-slate-800">{ticket.number}</td>
                                            <td className="px-2.5 py-2.5">
                                                <Link href={`/dashboard/tickets/${ticket.id}`} title={`${ticket.title} — ${ticket.creatorName || "Demandeur non renseigné"}`} className="block max-w-52 truncate text-slate-800 hover:text-blue-700 2xl:max-w-80">{ticket.title}</Link>
                                            </td>
                                            <td className="px-2.5 py-2.5">
                                                <span className={`inline-flex min-w-16 justify-center whitespace-nowrap rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${priority?.pill ?? "bg-slate-100 text-slate-700"}`}>{priority?.label ?? ticket.priority}</span>
                                            </td>
                                            <td className="px-2.5 py-2.5">
                                                <span className={`inline-flex whitespace-nowrap rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${status?.className ?? "border-slate-200 bg-slate-100 text-slate-700"}`}>{status?.label ?? ticket.status}</span>
                                            </td>
                                            <td className="whitespace-nowrap px-2.5 py-2.5 tabular-nums text-slate-600">{formatDate(ticket.updatedAt, tableDateFormat)}</td>
                                            <td className="px-2.5 py-2.5 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    <Dialog>
                                                        <DialogTrigger asChild>
                                                            <button type="button" aria-label={`Suivi du ticket ${ticket.number}`} title="Suivi du ticket" className="inline-grid size-7 place-items-center rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700"><GitBranch size={15} aria-hidden="true" /></button>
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
                                                    <Link href={`/dashboard/tickets/${ticket.id}`} aria-label={`Consulter le ticket ${ticket.number}`} title="Consulter" className="inline-grid size-7 place-items-center rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700"><MoreHorizontal size={16} aria-hidden="true" /></Link>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {filteredTickets.length === 0 && (
                                    <tr><td colSpan={6} className="px-5 py-12 text-center text-slate-500">{search ? "Aucun ticket ne correspond à cette recherche." : "Aucun ticket sur la période."}</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className={`${cardClass} flex min-w-0 flex-col p-5 xl:col-span-5`}>
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="flex items-center gap-2.5 text-base font-bold text-slate-900">
                            <Siren size={20} className="text-red-600" aria-hidden="true" />
                            Alertes &amp; Notifications
                            {alerts.total > 0 && <span className="grid size-5 place-items-center rounded-full bg-red-600 text-[11px] font-bold text-white">{alerts.total}</span>}
                        </h2>
                        <SeeAll href="/dashboard/tickets">Voir toutes</SeeAll>
                    </div>
                    <ul className="mt-3 flex-1 space-y-2.5">
                        {alerts.list.map((alert) => {
                            const style = alertStyles[alert.level];
                            const Icon = style.icon;
                            return (
                                <li key={alert.key}>
                                    <Link href={alert.href} className={`flex items-center gap-3.5 rounded-xl px-4 py-3 transition-opacity hover:opacity-90 ${style.row}`}>
                                        <Icon size={26} className={`shrink-0 ${style.iconClass}`} aria-hidden="true" />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-slate-900">{alert.title}</p>
                                            <p className="truncate text-xs text-slate-600">{alert.detail}</p>
                                        </div>
                                        <span className={`shrink-0 rounded-full px-3 py-0.5 text-[11px] font-semibold ${style.badge}`}>{style.label}</span>
                                    </Link>
                                </li>
                            );
                        })}
                        {alerts.list.length === 0 && (
                            <li className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                                <CheckCircle2 size={16} className="text-emerald-500" aria-hidden="true" /> Aucune alerte pour le moment.
                            </li>
                        )}
                    </ul>
                </section>
            </div>

            <TicketWorkflow statuses={periodStatuses} />

            {/* Déclarations + bannière */}
            <div className="grid gap-4 xl:grid-cols-12">
                <section className={`${cardClass} min-w-0 p-5 xl:col-span-7`}>
                    <div className="flex items-center justify-between gap-3">
                        <SectionTitle icon={FileWarning}>Déclarations de panne du jour</SectionTitle>
                        <SeeAll href="/dashboard/stock/assignments/reports">Voir l’historique</SeeAll>
                    </div>
                    <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[520px] text-left text-xs">
                            <thead className="bg-slate-50 text-slate-700">
                                <tr>
                                    {["Heure", "Matériel", "Utilisateur", "Statut"].map((heading) => (
                                        <th key={heading} scope="col" className="whitespace-nowrap px-2.5 py-2.5 font-semibold first:rounded-l-lg last:rounded-r-lg">{heading}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {todayReports.map((report) => {
                                    const status = reportStatuses[report.status];
                                    return (
                                        <tr key={report.id} className="hover:bg-slate-50/70">
                                            <td className="whitespace-nowrap px-2.5 py-2.5 tabular-nums text-slate-600">{formatDate(report.createdAt, timeFormat)}</td>
                                            <td className="max-w-52 truncate px-2.5 py-2.5 font-medium text-slate-800">{report.equipmentName}</td>
                                            <td className="max-w-44 truncate px-2.5 py-2.5 text-slate-700">{report.userName}</td>
                                            <td className="px-2.5 py-2.5">
                                                <span className={`inline-flex rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${status?.className ?? "bg-slate-100 text-slate-600"}`}>{status?.label ?? report.status}</span>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {todayReports.length === 0 && (
                                    <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-500">Aucune déclaration de panne aujourd’hui.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                <aside className="relative flex min-h-48 items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b2a5b] via-[#0f3a7a] to-[#0b2a5b] p-6 text-white shadow-lg xl:col-span-5">
                    <div className="pointer-events-none absolute -left-10 -top-10 size-48 rounded-full bg-blue-500/30 blur-3xl" aria-hidden="true" />
                    <div className="relative flex w-full items-center gap-5">
                        <Laptop size={96} strokeWidth={1.25} className="hidden shrink-0 text-sky-300 drop-shadow-[0_0_14px_rgba(56,189,248,0.7)] sm:block" aria-hidden="true" />
                        <span className={`grid size-12 shrink-0 place-items-center rounded-full shadow-lg ${healthy ? "bg-emerald-500" : "bg-amber-500"}`}>
                            {healthy ? <Check size={26} strokeWidth={3} aria-hidden="true" /> : <AlertTriangle size={24} aria-hidden="true" />}
                        </span>
                        <div className="min-w-0 flex-1">
                            <h2 className="text-xl font-bold leading-tight">
                                {healthy ? "Parc informatique en bon état" : `${alerts.priorityCount} ticket${alerts.priorityCount > 1 ? "s" : ""} prioritaire${alerts.priorityCount > 1 ? "s" : ""} à traiter`}
                            </h2>
                            <p className="mt-1 text-sm text-blue-100">
                                {healthy ? "Aucune alerte majeure" : "Des interventions sont nécessaires"} · résolution {resolutionRate}%
                            </p>
                            <Link href="/dashboard/tickets" className="mt-4 inline-flex items-center gap-2 rounded-lg border border-white/40 px-4 py-2 text-sm font-semibold transition-colors hover:bg-white/10">
                                Voir le détail <ArrowRight size={16} aria-hidden="true" />
                            </Link>
                        </div>
                    </div>
                </aside>
            </div>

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


import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminDashboard from "@/app/dasbordAdmin/dashboardAdmin";
import { getCurrentUserProfile } from "@/app/dashboard/_actions";
import { getTickets } from "@/app/dashboard/tickets/_actions";
import { getEquipmentReports } from "@/app/dashboard/stock/assignments/_actions";
import UserDashboard from "@/app/dashboard/user-dashboard";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getConfirmedTicketIds } from "@/lib/ticket-confirmations";
import type { Ticket } from "@/types/database";

export const metadata: Metadata = {
  title: "Tableau de bord",
  description: "Suivez vos demandes auprès de l’équipe support",
};

function localDayBounds(date: Date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

export default async function DashboardPage() {
  const userProfile = await getCurrentUserProfile();

  if (!userProfile) redirect("/auth/login");
  if (userProfile.role !== "admin" && userProfile.role !== "manager") {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user || user.id !== userProfile.id) {
      redirect("/auth/login");
    }

    const today = new Date();
    const todayUtc = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
    );
    const trendDays = Array.from({ length: 7 }, (_, index) => {
      const start = new Date(todayUtc);
      start.setUTCDate(todayUtc.getUTCDate() - (6 - index));
      const end = new Date(start);
      end.setUTCDate(start.getUTCDate() + 1);
      return { day: start.toISOString().slice(0, 10), start, end };
    });

    const ticketCount = (status?: string | string[]) => {
      let query = supabase
        .from("tickets")
        .select("id", { count: "exact", head: true })
        .eq("created_by", user.id);
      if (Array.isArray(status)) query = query.in("status", status);
      else if (status) query = query.eq("status", status);
      return query;
    };

    const [total, open, pendingTickets, inProgress, resolvedTickets, closed, recent, ...dailyCounts] =
      await Promise.all([
        ticketCount(),
        ticketCount("open"),
        ticketCount("pending"),
        ticketCount(["in_progress", "processing"]),
        supabase
          .from("tickets")
          .select("id")
          .eq("created_by", user.id)
          .eq("status", "resolved"),
        ticketCount("closed"),
        supabase
          .from("tickets")
          .select("id, ticket_number, title, category, priority, status, created_at, due_date")
          .eq("created_by", user.id)
          .order("created_at", { ascending: false })
          .limit(50),
        ...trendDays.map(({ start, end }) =>
          supabase
            .from("tickets")
            .select("id", { count: "exact", head: true })
            .eq("created_by", user.id)
            .gte("created_at", start.toISOString())
            .lt("created_at", end.toISOString()),
        ),
      ]);

    const queryError = [
      total.error,
      open.error,
      pendingTickets.error,
      inProgress.error,
      resolvedTickets.error,
      closed.error,
      recent.error,
      ...dailyCounts.map((result) => result.error),
    ].find(Boolean);

    if (queryError) {
      console.error("Error loading user dashboard:", queryError);
      return (
        <UserDashboard
          user={{
            name: userProfile.full_name || userProfile.email || "Utilisateur",
            avatarUrl: userProfile.avatar_url || null,
          }}
          error="Impossible de charger vos tickets. Veuillez réessayer plus tard."
        />
      );
    }

    const recentTickets: Pick<
      Ticket,
      | "id"
      | "ticket_number"
      | "title"
      | "category"
      | "priority"
      | "status"
      | "created_at"
      | "due_date"
    >[] = recent.data ?? [];
    const resolvedIds = (resolvedTickets.data ?? []).map((ticket) => ticket.id);
    const ticketIds = recentTickets.map((ticket) => ticket.id);
    let confirmedIds: Set<string>;
    try {
      confirmedIds = await getConfirmedTicketIds([...new Set([...ticketIds, ...resolvedIds])]);
    } catch (confirmationError) {
      console.error("Error loading user ticket confirmations:", confirmationError);
      return (
        <UserDashboard
          user={{
            name: userProfile.full_name || userProfile.email || "Utilisateur",
            avatarUrl: userProfile.avatar_url || null,
          }}
          error="Impossible de charger la validation de vos tickets. Veuillez réessayer plus tard."
        />
      );
    }

    const validatedResolved = resolvedIds.filter((id) => confirmedIds.has(id)).length;
    const tickets = recentTickets.map((ticket) => ({
      ...ticket,
      resolution_confirmed: confirmedIds.has(ticket.id),
    }));

    return (
      <UserDashboard
        user={{
          name: userProfile.full_name || userProfile.email || "Utilisateur",
          avatarUrl: userProfile.avatar_url || null,
        }}
        data={{
          total: total.count ?? 0,
          open: open.count ?? 0,
          pendingTreatment: pendingTickets.count ?? 0,
          processing: inProgress.count ?? 0,
          awaitingValidation: resolvedIds.length - validatedResolved,
          validated: validatedResolved + (closed.count ?? 0),
          tickets,
          trend: trendDays.map((item, index) => ({
            day: item.day,
            count: dailyCounts[index]?.count ?? 0,
          })),
        }}
      />
    );
  }

  const [tickets, reports] = await Promise.all([
    getTickets(),
    getEquipmentReports(),
  ]);
  let stockItemCount: number | null = null;
  let userCount: number | null = null;

  if (userProfile.role === "admin") {
    const [stockCountResult, userCountResult] = await Promise.all([
      supabaseAdmin
        .from("stock_assignments")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null),
      supabaseAdmin
        .from("profiles")
        .select("id", { count: "exact", head: true }),
    ]);

    if (stockCountResult.error) {
      console.error("Error loading dashboard equipment count:", stockCountResult.error);
    } else {
      stockItemCount = stockCountResult.count ?? 0;
    }

    if (userCountResult.error) {
      console.error("Error loading dashboard user count:", userCountResult.error);
    } else {
      userCount = userCountResult.count ?? 0;
    }
  }

  const { start: today, end: tomorrow } = localDayBounds(new Date());
  let confirmedIds = new Set<string>();
  try {
    confirmedIds = await getConfirmedTicketIds(
      tickets
        .filter((ticket: Record<string, unknown>) => ticket.status === "resolved" || ticket.status === "closed")
        .map((ticket: Record<string, unknown>) => String(ticket.id)),
    );
  } catch (confirmationError) {
    console.error("Error loading admin ticket confirmations:", confirmationError);
  }
  const dashboardTickets = [...tickets]
    .sort((left, right) =>
      new Date(String(right.updated_at)).getTime() -
      new Date(String(left.updated_at)).getTime(),
    )
    .map((ticket: Record<string, unknown>) => ({
      id: String(ticket.id),
      number: String(ticket.ticket_number || ticket.id),
      title: String(ticket.title || "Sans titre"),
      status: String(ticket.status || "unknown"),
      priority: String(ticket.priority || "medium"),
      resolutionConfirmed: confirmedIds.has(String(ticket.id)),
      createdAt: String(ticket.created_at || ""),
      updatedAt: String(ticket.updated_at || ticket.created_at || ""),
      resolvedAt: String(ticket.resolved_at || ticket.closed_at || ""),
      creatorName:
        typeof ticket.creator_name === "string" ? ticket.creator_name : null,
    }));
  const todayReports = reports
    .filter((report) => {
      const createdAt = new Date(report.created_at);
      return createdAt >= today && createdAt < tomorrow;
    })
    .slice(0, 8)
    .map((report) => ({
      id: String(report.id),
      equipmentName: String(report.equipment_name || "Équipement"),
      userName: String(report.user_name || "Demandeur non renseigné"),
      status: String(report.report_status || "unknown"),
      createdAt: String(report.created_at || ""),
    }));

  return (
    <AdminDashboard
      user={{
        name:
          userProfile.full_name ||
          userProfile.email?.split("@")[0] ||
          "Administrateur",
        email: userProfile.email || "",
      }}
      isAdmin={userProfile.role === "admin"}
      ticketHistory={dashboardTickets}
      todayReports={todayReports}
      stockItemCount={stockItemCount}
      userCount={userCount}
      refreshedAt={new Date().toISOString()}
    />
  );
}

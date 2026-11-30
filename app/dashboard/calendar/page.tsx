import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/app/dashboard/_actions";
import { TicketCalendar } from "@/components/ticketui/ticket-calendar";
import { getConfirmedTicketIds } from "@/lib/ticket-confirmations";
import { createClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "Calendrier des tickets",
  description: "Retrouvez vos tickets dans un calendrier",
};

export default async function CalendarPage() {
  const userProfile = await getCurrentUserProfile();
  if (!userProfile) redirect("/auth/login");

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user || user.id !== userProfile.id) redirect("/auth/login");

  const { data, error } = await supabase
    .from("tickets")
    .select("id, ticket_number, title, status, created_at, due_date")
    .eq("created_by", user.id)
    .order("created_at", { ascending: false })
    .limit(1000);

  let confirmedIds = new Set<string>();
  let loadError: string | null = null;
  if (error) {
    console.error("Error loading ticket calendar:", error);
    loadError = "Impossible de charger vos tickets. Veuillez réessayer plus tard.";
  } else {
    try {
      confirmedIds = await getConfirmedTicketIds((data ?? []).map((ticket) => ticket.id));
    } catch (confirmationError) {
      console.error("Error loading calendar ticket confirmations:", confirmationError);
      loadError = "Impossible de charger la validation de vos tickets. Veuillez réessayer plus tard.";
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1600px] space-y-4 bg-slate-50 p-4 sm:p-6">
      {loadError ? (
        <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          {loadError}
        </p>
      ) : (
        <TicketCalendar
          tickets={(data ?? []).map((ticket) => ({
            ...ticket,
            resolution_confirmed: confirmedIds.has(ticket.id),
          }))}
        />
      )}
    </main>
  );
}

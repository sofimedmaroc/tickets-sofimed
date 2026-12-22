import { redirect } from "next/navigation"

export default function ArchivedAssignmentsPage() {
  redirect("/dashboard/stock/assignments?state=ended")
}

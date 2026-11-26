import { redirect } from "next/navigation"
import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

export default async function ProfilePage() {
  const profile = await getCurrentUserProfile()

  if (!profile) redirect("/auth/login")

  const name = profile.full_name || profile.email || "Utilisateur"
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part: string) => part[0])
    .join("")
    .toUpperCase()
  const details = [
    { label: "Adresse e-mail", value: profile.email },
    { label: "Département", value: profile.department },
    { label: "Filiale", value: profile.subsidiary },
    { label: "Fonction", value: profile.job_title },
    { label: "Téléphone", value: profile.phone_number },
  ]

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Mon profil</h1>
        <p className="mt-1 text-sm text-slate-500">
          Vos informations de compte enregistrées.
        </p>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
          <Avatar className="size-16">
            <AvatarImage src={profile.avatar_url || undefined} alt={name} />
            <AvatarFallback className="text-lg">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-slate-950">{name}</h2>
            <p className="truncate text-sm text-slate-500">{profile.email}</p>
          </div>
        </div>
        <dl className="grid gap-x-8 sm:grid-cols-2">
          {details.map(({ label, value }) => (
            <div key={label} className="border-b border-slate-100 py-4 last:border-b-0">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
              <dd className="mt-1 text-sm text-slate-900">{value || "Non renseigné"}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  )
}

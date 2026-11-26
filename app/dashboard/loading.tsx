export default function DashboardLoading() {
  return (
    <main
      aria-label="Chargement du tableau de bord"
      aria-busy="true"
      className="mx-auto w-full max-w-7xl animate-pulse space-y-6 p-4 sm:p-6 lg:p-8"
    >
      <div className="h-48 rounded-3xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-32 rounded-2xl bg-slate-200" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.65fr_0.85fr]">
        <div className="h-64 rounded-2xl bg-slate-200" />
        <div className="h-64 rounded-2xl bg-slate-200" />
      </div>
      <div className="h-96 rounded-2xl bg-slate-200" />
    </main>
  )
}

import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Monitor, Headset, Package, User, SquarePen } from 'lucide-react'
import LoginForm from './login-form'

// --- DONNÉES ---

const features = [
  { icon: Monitor, label: 'Parc informatique' },
  { icon: Headset, label: 'Support & Tickets' },
  { icon: Package, label: 'Stock & Équipements' },
]

// --- SOUS-COMPOSANTS ---

const Logo = () => (
  <Image
    src="/logo/sofimed-min.png"
    alt="SOFIMED"
    width={500}
    height={150}
    priority
    className="h-14 w-auto sm:h-16"
  />
)

const AuthTabs = ({ active }: { active: 'login' | 'register' }) => {
  const base =
    'flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600'
  const on = 'bg-white text-blue-700 shadow-sm ring-1 ring-slate-200/80'
  const off = 'text-slate-500 hover:text-blue-700'

  return (
    <div className="flex rounded-2xl bg-slate-100 p-1">
      <Link href="/auth/login" className={`${base} ${active === 'login' ? on : off}`}>
        <User className="h-4 w-4" />
        Connexion
      </Link>
      <Link href="/auth/register" className={`${base} ${active === 'register' ? on : off}`}>
        <SquarePen className="h-4 w-4" />
        Inscription
      </Link>
    </div>
  )
}

// --- PAGE PRINCIPALE ---

interface LoginPageProps {
  searchParams: Promise<{
    error?: string
    message?: string
  }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error, message } = await searchParams

  return (
    <main className="relative flex min-h-[100dvh] w-full flex-col overflow-hidden bg-[#f5f8fc] lg:flex-row">
      {/* ---------- Colonne gauche : visuel + présentation ---------- */}
      <section className="relative flex min-h-[340px] flex-col justify-between overflow-hidden px-6 py-8 sm:px-10 lg:min-h-[100dvh] lg:w-[52%] lg:px-14 lg:py-12 xl:px-20">
        {/* Image de fond */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: 'url(/banner.png)' }}
        />
        {/* Dégradé bleu par-dessus l'image */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#082456]/95 via-[#123f80]/90 to-[#1266a4]/75" />
        {/* Vague décorative en bas */}
        <svg
          className="absolute inset-x-0 bottom-0 h-40 w-full text-white/90"
          viewBox="0 0 1440 200"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path fill="currentColor" d="M0 140C300 60 700 190 1100 120c140-25 250-60 340-100V200H0Z" opacity=".12" />
          <path fill="currentColor" d="M0 170C320 100 720 210 1100 160c140-18 250-40 340-70V200H0Z" opacity=".18" />
        </svg>

        <div className="relative z-10">
          <Logo />
        </div>

        <div className="relative z-10 my-10 max-w-xl lg:my-16">
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-blue-50 backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-sky-300" />
            Espace de travail SOFIMED
          </span>
          <h2 className="text-3xl font-bold leading-[1.15] tracking-tight text-white sm:text-4xl xl:text-5xl">
            Gestion Intelligente
            <br />
            de votre <span className="text-sky-300">parc informatique</span>
          </h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-blue-50/90 sm:text-lg">
            Une solution moderne pour gérer, suivre et optimiser vos équipements IT.
          </p>
          <div className="mt-7 h-1 w-20 rounded-full bg-sky-400" />
        </div>

        <div className="relative z-10 space-y-8">
          <ul className="flex flex-wrap gap-3">
            {features.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm font-medium text-white backdrop-blur-sm"
              >
                <Icon className="h-4 w-4 shrink-0 text-sky-200" strokeWidth={1.75} />
                <span>{label}</span>
              </li>
            ))}
          </ul>

          <p className="text-xs text-blue-100/90">© 2026 SOFIMED. Tous droits réservés.</p>
        </div>
      </section>

      {/* ---------- Colonne droite : carte de connexion ---------- */}
      <section className="relative flex flex-1 items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        {/* Formes décoratives */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-200/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-10 h-72 w-72 rounded-full bg-sky-200/30 blur-3xl" />

        <div className="relative z-10 w-full max-w-md rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-[0_24px_70px_-20px_rgba(15,42,85,0.18)] sm:p-10">
          <div className="mb-7">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Votre espace</p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Bienvenue</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">Connectez-vous à votre espace</p>
          </div>

          <AuthTabs active="login" />

          {(error || message) && (
            <div
              role="alert"
              className={`mt-5 rounded-xl border px-4 py-3 text-sm ${
                error
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-blue-200 bg-blue-50 text-blue-700'
              }`}
            >
              {error ?? message}
            </div>
          )}

          <div className="mt-6">
            {/* Champs : email pro, mot de passe (avec œil), lien "Mot de passe oublié ?", bouton "Se connecter" */}
            <LoginForm />
          </div>

          <div className="relative my-7 flex items-center justify-center">
            <span className="absolute inset-x-0 top-1/2 border-t border-slate-200" />
            <span className="relative bg-white px-4 text-sm text-slate-500">ou</span>
          </div>

          <p className="text-center text-sm text-slate-600">
            Vous n&apos;avez pas de compte ?{' '}
            <Link href="/auth/register" className="font-semibold text-blue-700 hover:underline">
              Créer un compte
            </Link>
          </p>
        </div>

        <p className="absolute bottom-6 right-8 hidden items-center gap-3 text-xs font-medium tracking-widest text-slate-600 xl:flex">
          Ensemble, vers une IT plus performante
          <span className="h-1 w-16 rounded-full bg-gradient-to-r from-blue-700 to-sky-400" />
        </p>
      </section>
    </main>
  )
}
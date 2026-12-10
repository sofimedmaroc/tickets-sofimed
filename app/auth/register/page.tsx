import Image from 'next/image'
import Link from 'next/link'
import RegisterForm from './register-form'

export default function RegisterPage() {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#f5f8fc] px-5 py-10">
      <section className="w-full max-w-md rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-[0_24px_70px_-20px_rgba(15,42,85,0.18)] sm:p-10">
        <Link href="/auth/login" aria-label="Retour à la connexion">
          <Image src="/logo/sofimed-min.png" alt="SOFIMED" width={500} height={150} className="h-14 w-auto" priority />
        </Link>
        <h1 className="mt-8 text-3xl font-bold tracking-tight text-slate-900">Créer un compte</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Après validation par un administrateur, un lien vous permettra de confirmer votre adresse et de définir votre mot de passe.
        </p>
        <RegisterForm />
        <p className="mt-6 text-center text-sm text-slate-600">
          Vous avez déjà un compte ?{' '}
          <Link href="/auth/login" className="font-semibold text-blue-700 hover:underline">Se connecter</Link>
        </p>
      </section>
    </main>
  )
}

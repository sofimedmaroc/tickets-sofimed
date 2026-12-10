'use client'

import { useState } from 'react'
import { signup } from '@/app/auth/login/actions'

export default function RegisterForm() {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return
    const form = event.currentTarget
    setLoading(true)
    setMessage(null)
    try {
      const result = await signup(new FormData(form))
      if (result.error) setMessage({ text: result.error, error: true })
      else if (result.success && result.message) {
        setMessage({ text: result.message, error: false })
        form.reset()
      } else setMessage({ text: 'Impossible de vérifier la demande.', error: true })
    } catch (error) {
      console.error('Registration failed:', error)
      setMessage({ text: 'Impossible de traiter votre demande. Veuillez réessayer.', error: true })
    } finally {
      setLoading(false)
    }
  }

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100'
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {message && <p role="status" className={`rounded-xl px-4 py-3 text-sm ${message.error ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}`}>{message.text}</p>}
      <div>
        <label htmlFor="full_name" className="mb-2 block text-sm font-semibold text-slate-700">Nom complet</label>
        <input id="full_name" name="full_name" type="text" autoComplete="name" minLength={3} maxLength={200} required className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">Email professionnel</label>
        <input id="email" name="email" type="email" autoComplete="email" placeholder="nom@sofimedmaroc.com" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className="mb-2 block text-sm font-semibold text-slate-700">Mot de passe</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </div>
      <div>
        <label htmlFor="confirm_password" className="mb-2 block text-sm font-semibold text-slate-700">Confirmation du mot de passe</label>
        <input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </div>
      <button type="submit" disabled={loading} className="w-full rounded-xl bg-blue-700 py-3.5 font-semibold text-white shadow-lg shadow-blue-700/20 transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
        {loading ? 'Création en cours...' : 'Créer mon compte'}
      </button>
    </form>
  )
}

import { redirect } from 'next/navigation'
import { getCurrentUserProfile } from '@/app/dashboard/_actions'
import { requireStockManagerOrAdmin } from '@/lib/stock-security'

export default async function StockLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const profile = await getCurrentUserProfile()
  if (!profile) {
    redirect('/auth/login')
  }

  try {
    await requireStockManagerOrAdmin()
  } catch {
    redirect('/dashboard/tickets')
  }

  return <>{children}</>
}


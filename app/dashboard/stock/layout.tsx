import { redirect } from 'next/navigation'
import { getCurrentUserProfile } from '@/app/dashboard/_actions'

export default async function StockLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Check user role and redirect if not admin
  const userProfile = await getCurrentUserProfile()
  
  if (!userProfile) {
    // If no profile found, redirect to login
    redirect('/auth/login')
  }
  
  if (userProfile.role !== 'admin' && userProfile.role !== 'manager') {
    // Redirect non-admin/non-manager users to tickets page
    redirect('/dashboard/tickets')
  }

  return <>{children}</>
}


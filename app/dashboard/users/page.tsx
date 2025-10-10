// @ts-nocheck
import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Building, Users, Key, RefreshCw } from "lucide-react"
import { UsersDataTable, type User } from "@/components/users-data-table"
import { getUsers, getDepartmentStats, getSubsidiaries, getDepartments } from '@/lib/supabase-server'
import { Separator } from "@/components/ui/separator"
import { 
  sendPasswordResetForUser, 
  sendPasswordResetForAllUsers 
} from './_actions'
import { toast } from "sonner"
import ResetPasswordButton from "./_components/reset-password-button"
import { getCurrentUserProfile } from '@/app/dashboard/_actions'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Users',
  description: 'Gestion des utilisateurs du système'
}

// Loading components
function StatsCardsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5" />
            <Skeleton className="h-4 w-[100px]" />
          </div>
          <Skeleton className="h-8 w-[60px] mt-2" />
        </div>
      ))}
    </div>
  )
}

function UsersTableSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-10 w-[250px]" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-[100px]" />
          <Skeleton className="h-9 w-[100px]" />
        </div>
      </div>
      <div className="rounded-lg border">
        <div className="p-4">
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-[200px]" />
                  <Skeleton className="h-3 w-[150px]" />
                </div>
                <Skeleton className="h-6 w-[80px]" />
                <Skeleton className="h-6 w-[80px]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// Stats component that fetches data
async function UsersStats() {
  const [users, departmentStats] = await Promise.all([
    getUsers(),
    getDepartmentStats()
  ])

  const activeUsers = users.filter(u => u.is_active).length
  const totalDepartments = departmentStats.length
  const adminUsers = users.filter(u => u.role === 'admin').length

  // Calculate percentages and changes
  const totalUsers = users.length
  const activePercentage = totalUsers > 0 ? ((activeUsers / totalUsers) * 100).toFixed(1) : '0.0'
  const adminPercentage = totalUsers > 0 ? ((adminUsers / totalUsers) * 100).toFixed(1) : '0.0'
  const departmentCoverage = departmentStats.length > 0 ? '100.0' : '0.0'
  
  return (
    <div className="grid gap-4 md:grid-cols-4">
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Total des Utilisateurs</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{totalUsers}</h3>
          <span className="text-sm text-gray-500">utilisateurs</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Taux d'Activité</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{activePercentage}%</h3>
          <span className="text-sm text-gray-500">sur {totalUsers} utilisateurs</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Couverture des Départements</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{departmentCoverage}%</h3>
          <span className="text-sm text-gray-500">sur {totalDepartments} dépts</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Taux d'Administrateurs</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{adminPercentage}%</h3>
          <span className="text-sm text-gray-500">sur {totalUsers} utilisateurs</span>
        </div>
      </div>
    </div>
  )
}

// Users table component that fetches data
async function UsersTable() {
  const users = await getUsers()
  const subsidiaries = await getSubsidiaries()
  const departments = await getDepartments()
  console.log("this is users", users)
  // Transform the data to match the expected interface
  const transformedUsers: User[] = users.map(user => ({
    id: user.id,
    full_name: user.full_name || '',
    email: user.email || '',
    department: user.department || '',
    subsidiary: user.subsidiary || '',
    job_title: user.job_title,
    phone_number: user.phone_number,
    role: user.role as 'user' | 'agent' | 'admin',
    avatar_url: user.avatar_url,
    is_active: user.is_active ?? true,
    created_at: user.created_at,
    updated_at: user.updated_at,
  }))

  return <UsersDataTable data={transformedUsers} subsidiaries={subsidiaries} departments={departments} />
}

export default async function UsersPage() {
  // Check user role and redirect if not admin
  const userProfile = await getCurrentUserProfile()
  
  if (!userProfile) {
    // If no profile found, redirect to login
    redirect('/auth/login')
  }
  
  if (userProfile.role !== 'admin') {
    // Redirect non-admin users to tickets page
    redirect('/dashboard/tickets')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <ResetPasswordButton />

    
      <Separator className="my-4" />
        {/* Stats Cards with Suspense */}
      {/* <Suspense fallback={<StatsCardsSkeleton />}>
        <UsersStats />
      </Suspense> */}
      {/* Advanced Data Table with Suspense */}
      <Suspense fallback={<UsersTableSkeleton />}>
        <UsersTable />
      </Suspense>
    </div>
  )
} 
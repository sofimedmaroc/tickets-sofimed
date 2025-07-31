"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusBadge, PriorityBadge, DepartmentBadge, TicketBadges, statusConfig, priorityConfig, departmentConfig } from "@/lib/ticket-badges"

export function BadgeShowcase() {
  return (
    <div className="space-y-6 p-6">
      <Card>
        <CardHeader>
          <CardTitle>Status Badges</CardTitle>
          <CardDescription>All available status badge variations with colors and icons</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {Object.entries(statusConfig).map(([status, config]) => (
              <div key={status} className="space-y-2">
                <div className="font-medium text-sm capitalize">{status.replace('_', ' ')}</div>
                <div className="space-y-2">
                  <StatusBadge status={status as any} showIcon={true} />
                  <StatusBadge status={status as any} showIcon={true} />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Priority Badges</CardTitle>
          <CardDescription>All available priority badge variations with colors and icons</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(priorityConfig).map(([priority, config]) => (
              <div key={priority} className="space-y-2">
                <div className="font-medium text-sm capitalize">{priority}</div>
                <div className="space-y-2">
                  <PriorityBadge priority={priority as any} showIcon={true} />
                  <PriorityBadge priority={priority as any} showIcon={true} />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Department Badges</CardTitle>
          <CardDescription>All available department badge variations with colors and icons</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(departmentConfig).map(([department, config]) => (
              <div key={department} className="space-y-2">
                <div className="font-medium text-sm capitalize">{department === 'hr' ? 'HR' : department}</div>
                <div className="space-y-2">
                  <DepartmentBadge department={department as any} showIcon={true} />
                  <DepartmentBadge department={department as any} showIcon={true} />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Combined Badges</CardTitle>
          <CardDescription>Status and priority badges displayed together</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="font-medium text-sm">With Icons</div>
              <div className="flex flex-wrap gap-4">
                <TicketBadges status="open" priority="urgent" showIcons={true} />
                <TicketBadges status="in_progress" priority="high" showIcons={true} />
                <TicketBadges status="pending" priority="medium" showIcons={true} />
                <TicketBadges status="resolved" priority="low" showIcons={true} />
              </div>
            </div>
            <div className="space-y-2">
              <div className="font-medium text-sm">Without Icons (Compact)</div>
              <div className="flex flex-wrap gap-4">
                <TicketBadges status="open" priority="urgent" showIcons={false} />
                <TicketBadges status="in_progress" priority="high" showIcons={false} />
                <TicketBadges status="pending" priority="medium" showIcons={false} />
                <TicketBadges status="resolved" priority="low" showIcons={false} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
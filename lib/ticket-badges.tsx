import { Badge } from "@/components/ui/badge"
import { 
  Circle, 
  PlayCircle, 
  Pause, 
  CheckCircle, 
  XCircle, 
  Ban,
  ArrowUp,
  Minus,
  ArrowDown,
  Zap,
  Building2,
  Users,
  DollarSign,
  Headphones,
  Wrench,
  Briefcase,
  Heart,
  Shield
} from "lucide-react"
import { cn } from "@/lib/utils"
import { getTicketStatusStyle, getTicketTrackingStatus, TICKET_STATUS_LABELS, TICKET_STATUS_STYLES, TICKET_TRACKING_STATUS_LABELS } from "@/shared/ticket-status"

// Status types and their configurations
export const statusConfig = {
  open: {
    label: TICKET_STATUS_LABELS.open,
    icon: Circle,
    className: TICKET_STATUS_STYLES.open.badge
  },
  in_progress: {
    label: TICKET_STATUS_LABELS.in_progress,
    icon: PlayCircle,
    className: TICKET_STATUS_STYLES.in_progress.badge
  },
  processing: {
    label: TICKET_STATUS_LABELS.in_progress,
    icon: PlayCircle,
    className: TICKET_STATUS_STYLES.in_progress.badge
  },
  pending: {
    label: TICKET_STATUS_LABELS.pending,
    icon: Pause,
    className: TICKET_STATUS_STYLES.pending.badge
  },
  resolved: {
    label: TICKET_STATUS_LABELS.resolved,
    icon: CheckCircle,
    className: TICKET_STATUS_STYLES.resolved.badge
  },
  closed: {
    label: TICKET_STATUS_LABELS.closed,
    icon: XCircle,
    className: TICKET_STATUS_STYLES.validated.badge
  },
  cancelled: {
    label: "Annulé",
    icon: Ban,
    className: "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
  }
} as const

// Priority types and their configurations
export const priorityConfig = {
  low: {
    label: "Faible",
    icon: ArrowDown,
    className: "bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
  },
  medium: {
    label: "Moyenne",
    icon: Minus,
    className: "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
  },
  high: {
    label: "Élevée",
    icon: ArrowUp,
    className: "bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100"
  },
  urgent: {
    label: "Urgente",
    icon: Zap,
    className: "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
  }
} as const

// Department configurations
export const departmentConfig = {
  sales: {
    label: "Sales",
    icon: DollarSign,
    className: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
  },
  marketing: {
    label: "Marketing",
    icon: Briefcase,
    className: "bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100"
  },
  support: {
    label: "Support",
    icon: Headphones,
    className: "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
  },
  engineering: {
    label: "Engineering", 
    icon: Wrench,
    className: "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
  },
  hr: {
    label: "Human Resources",
    icon: Heart,
    className: "bg-pink-50 text-pink-700 border-pink-200 hover:bg-pink-100"
  },
  finance: {
    label: "Finance",
    icon: Building2,
    className: "bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100"
  },
  security: {
    label: "Security",
    icon: Shield,
    className: "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
  },
  general: {
    label: "General",
    icon: Users,
    className: "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
  }
} as const

// Status badge component
interface StatusBadgeProps {
  status: keyof typeof statusConfig
  showIcon?: boolean
  className?: string
  resolutionConfirmed?: boolean
}

export function StatusBadge({ status, showIcon = true, className, resolutionConfirmed = false }: StatusBadgeProps) {
  const config = statusConfig[status]
  if (!config) return null

  const Icon = config.icon
  const displayStatus = getTicketTrackingStatus(status, resolutionConfirmed)
  const label = TICKET_TRACKING_STATUS_LABELS[displayStatus as keyof typeof TICKET_TRACKING_STATUS_LABELS] ?? config.label

  return (
    <Badge 
      variant="outline" 
      className={cn(
        "text-xs h-5 px-2 font-medium flex items-center gap-1",
        getTicketStatusStyle(status, resolutionConfirmed).badge,
        className
      )}
    >
      {showIcon && <Icon className="w-3 h-3" />}
      {label}
    </Badge>
  )
}

// Priority badge component
interface PriorityBadgeProps {
  priority: keyof typeof priorityConfig
  showIcon?: boolean
  className?: string
}

export function PriorityBadge({ priority, showIcon = true, className }: PriorityBadgeProps) {
  const config = priorityConfig[priority]
  if (!config) return null

  const Icon = config.icon

  return (
    <Badge 
      variant="outline" 
      className={cn(
        "text-xs h-5 px-2 font-medium flex items-center gap-1",
        config.className,
        className
      )}
    >
      {showIcon && <Icon className="w-3 h-3" />}
      {config.label}
    </Badge>
  )
}

// Department badge component
interface DepartmentBadgeProps {
  department: keyof typeof departmentConfig
  showIcon?: boolean
  className?: string
}

export function DepartmentBadge({ department, showIcon = true, className }: DepartmentBadgeProps) {
  const config = departmentConfig[department]
  if (!config) return null

  const Icon = config.icon

  return (
    <Badge 
      variant="outline" 
      className={cn(
        "text-xs h-5 px-2 font-medium flex items-center gap-1",
        config.className,
        className
      )}
    >
      {showIcon && <Icon className="w-3 h-3" />}
      {config.label}
    </Badge>
  )
}

// Combined badge component for displaying both status and priority
interface TicketBadgesProps {
  status: keyof typeof statusConfig
  priority: keyof typeof priorityConfig
  showIcons?: boolean
  className?: string
  resolutionConfirmed?: boolean
}

export function TicketBadges({ status, priority, showIcons = true, className, resolutionConfirmed = false }: TicketBadgesProps) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <StatusBadge status={status} showIcon={showIcons} resolutionConfirmed={resolutionConfirmed} />
      <PriorityBadge priority={priority} showIcon={showIcons} />
    </div>
  )
}
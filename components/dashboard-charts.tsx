"use client"

import { Pie, PieChart, Sector, Bar, BarChart, XAxis, YAxis } from "recharts"
import { PieSectorDataItem } from "recharts/types/polar/Pie"
import { normalizeTicketStatus, TICKET_STATUS_LABELS } from "@/shared/ticket-status"
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PieChart as PieChartIcon, BarChart3, Package } from "lucide-react"

interface TicketStatusData {
  status: string
  count: number
}

interface EquipmentReportData {
  status: string
  count: number
}

interface StockModelData {
  name: string
  active_assignments?: number
  total_assignments?: number
}

// Ticket Status Chart with Pie Chart
export function TicketStatusChart({ data }: { data: TicketStatusData[] }) {
  const chartData = data.map((item) => {
    const status = normalizeTicketStatus(item.status)
    return {
      status,
      count: item.count,
      fill: `var(--color-${status})`,
    }
  })

  const chartConfig = {
    count: {
      label: "Tickets",
    },
    open: {
      label: TICKET_STATUS_LABELS.open,
      color: "var(--chart-1)",
    },
    pending: {
      label: TICKET_STATUS_LABELS.pending,
      color: "var(--chart-4)",
    },
    in_progress: {
      label: TICKET_STATUS_LABELS.in_progress,
      color: "var(--chart-3)",
    },
    resolved: {
      label: TICKET_STATUS_LABELS.resolved,
      color: "var(--chart-5)",
    },
    closed: {
      label: TICKET_STATUS_LABELS.closed,
      color: "var(--chart-2)",
    },
  } satisfies ChartConfig

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle className="flex items-center gap-2">
          <PieChartIcon className="h-5 w-5" />
          Ticket Status Distribution
        </CardTitle>
        <CardDescription>Breakdown of tickets by current status</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        <ChartContainer
          config={chartConfig}
          className="mx-auto aspect-square max-h-[250px]"
        >
          <PieChart>
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <Pie
              data={chartData}
              dataKey="count"
              nameKey="status"
              innerRadius={60}
              strokeWidth={5}
              activeIndex={0}
              activeShape={({
                outerRadius = 0,
                ...props
              }: PieSectorDataItem) => (
                <Sector {...props} outerRadius={outerRadius + 10} />
              )}
            />
          </PieChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

// Equipment Reports Chart with Bar Chart
export function EquipmentReportsChart({ data }: { data: EquipmentReportData[] }) {
  const chartData = data.map((item) => ({
    status: item.status,
    count: item.count,
    fill: item.status === 'submitted' ? 'var(--color-submitted)' : 
          item.status === 'approved' ? 'var(--color-approved)' : 
          item.status === 'rejected' ? 'var(--color-rejected)' : 
          item.status === 'draft' ? 'var(--color-draft)' : 'var(--color-other)'
  }))

  const chartConfig = {
    count: {
      label: "Reports",
    },
    submitted: {
      label: "Submitted",
      color: "var(--chart-1)",
    },
    approved: {
      label: "Approved",
      color: "var(--chart-2)",
    },
    rejected: {
      label: "Rejected",
      color: "var(--chart-3)",
    },
    draft: {
      label: "Draft",
      color: "var(--chart-4)",
    },
    other: {
      label: "Other",
      color: "var(--chart-5)",
    },
  } satisfies ChartConfig

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          Equipment Report Status
        </CardTitle>
        <CardDescription>Status distribution of equipment reports</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <BarChart
            accessibilityLayer
            data={chartData}
            layout="vertical"
            margin={{
              left: 0,
            }}
          >
            <YAxis
              dataKey="status"
              type="category"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              tickFormatter={(value: string) =>
                chartConfig[value as keyof typeof chartConfig]?.label
              }
            />
            <XAxis dataKey="count" type="number" hide />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <Bar dataKey="count" layout="vertical" radius={5} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

// Stock Model Distribution Chart
export function StockModelDistributionChart({ data }: { data: StockModelData[] }) {
  const chartData = data.slice(0, 5).map((item) => ({
    model: item.name,
    active: item.active_assignments || 0,
    total: item.total_assignments || 0,
    fill: 'var(--color-active)'
  }))

  const chartConfig = {
    active: {
      label: "Active Assignments",
      color: "var(--chart-1)",
    },
    total: {
      label: "Total Assignments",
      color: "var(--chart-2)",
    },
  } satisfies ChartConfig

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          Top Stock Models
        </CardTitle>
        <CardDescription>Most assigned equipment models</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <BarChart
            accessibilityLayer
            data={chartData}
            layout="vertical"
            margin={{
              left: 0,
            }}
          >
            <YAxis
              dataKey="model"
              type="category"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
            />
            <XAxis dataKey="active" type="number" hide />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <Bar dataKey="active" layout="vertical" radius={5} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

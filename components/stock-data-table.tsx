"use client"

import * as React from "react"
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import { 
  ChevronDown, 
  Search, 
  Package, 
  Users, 
  DollarSign,
  Smartphone,
  Monitor,
  Tablet,
  Cable
} from "lucide-react"

export type StockModel = {
  id: string
  model_number: string
  name: string
  description: string
  brand: string
  model: string
  purchase_price: number
  sell_price: number
  category_name: string
  category_icon: string
  total_assignments: number
  active_assignments: number
  maintenance_count: number
  returned_count: number
  lost_count: number
  stolen_count: number
  total_value: number
  created_at: string
  updated_at: string
}

const categoryIcons = {
  Phones: Smartphone,
  Computers: Monitor,
  Tablets: Tablet,
  Accessories: Cable
}

const columns: ColumnDef<StockModel>[] = [
  {
    accessorKey: "name",
    header: "Model",
    cell: ({ row }) => {
      const model = row.original
      return (
        <div className="flex flex-col">
          <div className="font-medium">{model.name}</div>
          <div className="text-sm text-muted-foreground">{model.model_number}</div>
          <div className="text-xs text-muted-foreground">
            {model.brand} {model.model}
          </div>
        </div>
      )
    },
  },
  {
    accessorKey: "category_name",
    header: "Category",
    cell: ({ row }) => {
      const categoryName = row.getValue("category_name") as string
      const IconComponent = categoryIcons[categoryName as keyof typeof categoryIcons] || Package
      return (
        <div className="flex items-center gap-2">
          <IconComponent className="h-4 w-4" />
          <span>{categoryName}</span>
        </div>
      )
    },
  },
  {
    accessorKey: "active_assignments",
    header: "Assignments",
    cell: ({ row }) => {
      const model = row.original
      return (
        <div className="flex flex-col">
          <div className="flex items-center gap-1">
            <Users className="h-3 w-3" />
            <span className="font-medium">{model.active_assignments}</span>
            <span className="text-sm text-muted-foreground">active</span>
          </div>
          <div className="text-xs text-muted-foreground">
            {model.total_assignments} total • {model.maintenance_count} maintenance
          </div>
        </div>
      )
    },
  },
  {
    accessorKey: "sell_price",
    header: "Value",
    cell: ({ row }) => {
      const model = row.original
      const price = model.sell_price || model.purchase_price || 0
      return (
        <div className="flex flex-col">
          <div className="font-medium">
            {new Intl.NumberFormat('en-US', {
              style: 'currency',
              currency: 'USD'
            }).format(price)}
          </div>
          {model.purchase_price && model.sell_price && model.purchase_price !== model.sell_price && (
            <div className="text-xs text-muted-foreground">
              Bought: {new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'USD'
              }).format(model.purchase_price)}
            </div>
          )}
        </div>
      )
    },
  },
  {
    accessorKey: "total_value",
    header: "Total Value",
    cell: ({ row }) => {
      const totalValue = row.getValue("total_value") as number
      return (
        <div className="flex items-center gap-1">
          <DollarSign className="h-3 w-3" />
          <span className="font-medium">
            {new Intl.NumberFormat('en-US', {
              style: 'currency',
              currency: 'USD',
              minimumFractionDigits: 0,
              maximumFractionDigits: 0
            }).format(totalValue)}
          </span>
        </div>
      )
    },
  },
  {
    accessorKey: "created_at",
    header: "Created",
    cell: ({ row }) => {
      const date = new Date(row.getValue("created_at"))
      return (
        <div className="text-sm text-muted-foreground">
          {date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
          })}
        </div>
      )
    },
  },
]

interface StockDataTableProps {
  data: StockModel[]
}

export function StockDataTable({ data }: StockDataTableProps) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState({})

  const table = useReactTable({
    data,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
  })

  return (
    <div className="w-full">
      <div className="flex items-center py-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search models..."
            value={(table.getColumn("name")?.getFilterValue() as string) ?? ""}
            onChange={(event) =>
              table.getColumn("name")?.setFilterValue(event.target.value)
            }
            className="pl-10 max-w-sm"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="ml-auto">
              Columns <ChevronDown className="ml-2 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {table
              .getAllColumns()
              .filter((column) => column.getCanHide())
              .map((column) => {
                return (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    className="capitalize"
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) =>
                      column.toggleVisibility(!!value)
                    }
                  >
                    {column.id}
                  </DropdownMenuCheckboxItem>
                )
              })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-end space-x-2 py-4">
        <div className="flex-1 text-sm text-muted-foreground">
          {table.getFilteredSelectedRowModel().rows.length} of{" "}
          {table.getFilteredRowModel().rows.length} row(s) selected.
        </div>
        <div className="space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  )
} 
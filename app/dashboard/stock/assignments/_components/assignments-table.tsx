"use client"

import * as React from "react"
import {
    ColumnDef,
    ColumnFiltersState,
    flexRender,
    getCoreRowModel,
    getFacetedRowModel,
    getFacetedUniqueValues,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    Row,
    SortingState,
    useReactTable,
    VisibilityState,
} from "@tanstack/react-table"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogBody,
} from "@/components/ui/dialog"
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { 
    IconChevronDown,
    IconChevronLeft,
    IconChevronRight,
    IconChevronsLeft,
    IconChevronsRight,
    IconDotsVertical,
    IconLayoutColumns,
    IconPlus,
    IconEdit,
    IconTrash,
    IconEye,
} from "@tabler/icons-react"
import { AssignmentCreateDialog } from "./assignment-create-dialog"
import EquipmentReportForm from "./equipment-report-form"
import { CategoryFilterDemo } from "./category-filter-demo"

export interface StockAssignment {
  id: string
  assignment_number: string
  stock_model_id: string
  user_id: string
  serial_number: string
  imei_1: string
  imei_2: string
  ip_address: string
  condition: string
  status: string
  assigned_date: string
  returned_date: string
  notes: string
  department: string
  subsidiary: string
  created_at: string
  updated_at: string
  
  // Joined data from stock_model_users view
  model_name: string
  model_number: string
  brand: string
  model: string
  category_name: string
  category_icon: string
  user_name: string
  user_email: string
  user_avatar: string
  user_role: string
}

const columns: ColumnDef<StockAssignment>[] = [
    {
        id: "select",
        header: ({ table }) => (
            <Checkbox
                checked={
                    table.getIsAllPageRowsSelected() ||
                    (table.getIsSomePageRowsSelected() && "indeterminate")
                }
                onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
                aria-label="Select all"
                className="border-muted-foreground/30"
            />
        ),
        cell: ({ row }) => (
            <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                aria-label="Select row"
                className="border-muted-foreground/30"
            />
        ),
        enableSorting: false,
        enableHiding: false,
        size: 40,
    },
    {
        accessorKey: "model_name",
        header: "Equipment",
        cell: ({ row }) => {
            const assignment = row.original
            return (
                <div className="flex items-center gap-3 py-2">
                    <span className="text-lg text-muted-foreground">{assignment.category_icon}</span>
                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{assignment.model_name}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.brand} {assignment.model}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.model_number}</span>
                    </div>
                </div>
            )
        },
        enableHiding: false,
    },
    {
        accessorKey: "user_name",
        header: "User",
        cell: ({ row }) => {
            const assignment = row.original
            return (
                <div className="flex items-center gap-3 py-2">
                    {/* <Avatar className="h-8 w-8">
                        <AvatarImage src={assignment.user_avatar} alt={assignment.user_name} />
                        <AvatarFallback>
                            {assignment.user_name.split(' ').map(n => n[0]).join('').toUpperCase()}
                        </AvatarFallback>
                    </Avatar> */}
                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{assignment.user_name}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.user_email}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.user_role}</span>
                    </div>
                </div>
            )
        },
    },
    {
        accessorKey: "serial_number",
        header: "Serial Number",
        cell: ({ row }) => {
            const assignment = row.original
            return (
                <div className="flex flex-col min-w-0">
                    <span className="font-mono text-sm text-foreground truncate">{assignment.serial_number || 'N/A'}</span>
                    {assignment.imei_1 && (
                        <span className="text-xs text-muted-foreground truncate">IMEI: {assignment.imei_1}</span>
                    )}
                    {assignment.ip_address && (
                        <span className="text-xs text-muted-foreground truncate">IP: {assignment.ip_address}</span>
                    )}
                </div>
            )
        },
    },
  {
    accessorKey: "department",
    header: "Department",
    cell: ({ row }) => {
      const assignment = row.original
      return (
        <div className="flex flex-col">
          <div className="font-medium">{assignment.department}</div>
          <div className="text-sm text-muted-foreground">{assignment.subsidiary}</div>
        </div>
      )
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.getValue("status") as string
      const getStatusColor = (status: string) => {
        switch (status) {
          case 'assigned':
            return 'bg-green-100 text-green-800 border-green-200'
          case 'maintenance':
            return 'bg-yellow-100 text-yellow-800 border-yellow-200'
          case 'returned':
            return 'bg-blue-100 text-blue-800 border-blue-200'
          case 'lost':
            return 'bg-red-100 text-red-800 border-red-200'
          case 'stolen':
            return 'bg-red-100 text-red-800 border-red-200'
          default:
            return 'bg-gray-100 text-gray-800 border-gray-200'
        }
      }
      
      return (
        <Badge variant="outline" className={getStatusColor(status)}>
          {status.charAt(0).toUpperCase() + status.slice(1)}
        </Badge>
      )
    },
  },
  {
    accessorKey: "condition",
    header: "Condition",
    cell: ({ row }) => {
      const condition = row.getValue("condition") as string
      const getConditionColor = (condition: string) => {
        switch (condition) {
          case 'new':
            return 'bg-green-100 text-green-800 border-green-200'
          case 'excellent':
            return 'bg-blue-100 text-blue-800 border-blue-200'
          case 'good':
            return 'bg-yellow-100 text-yellow-800 border-yellow-200'
          case 'fair':
            return 'bg-orange-100 text-orange-800 border-orange-200'
          case 'poor':
            return 'bg-red-100 text-red-800 border-red-200'
          case 'broken':
            return 'bg-red-100 text-red-800 border-red-200'
          default:
            return 'bg-gray-100 text-gray-800 border-gray-200'
        }
      }
      
      return (
        <Badge variant="outline" className={getConditionColor(condition)}>
          {condition.charAt(0).toUpperCase() + condition.slice(1)}
        </Badge>
      )
    },
  },
  {
    accessorKey: "assigned_date",
    header: "Assigned Date",
    cell: ({ row }) => {
      const date = new Date(row.getValue("assigned_date"))
      return (
        <div className="flex flex-col">
          <div className="font-medium">{date.toLocaleDateString()}</div>
          <div className="text-sm text-muted-foreground">{date.toLocaleDateString('en-US', { weekday: 'short' })}</div>
        </div>
      )
    },
  },
    {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
            const assignment = row.original
            return (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                        >
                            <IconDotsVertical className="h-4 w-4" />
                            <span className="sr-only">Open menu</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem asChild>
                            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs w-full flex items-center justify-start">
                                <IconEye className="h-3 w-3 mr-1" />
                                View Details
                            </Button>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs w-full flex items-center justify-start">
                                <IconEdit className="h-3 w-3 mr-1" />
                                Edit Assignment
                            </Button>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={() => {
                                toast.promise(
                                    new Promise((resolve) => setTimeout(resolve, 1000)),
                                    {
                                        loading: `Deleting assignment...`,
                                        success: "Assignment deleted successfully",
                                        error: "Failed to delete assignment",
                                    }
                                )
                            }}
                        >
                            <IconTrash className="h-4 w-4 mr-2" />
                            Delete Assignment
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )
        },
    },
]

export function AssignmentsDataTable({ data: initialData }: { data: StockAssignment[] }) {
    const [data, setData] = React.useState(() => initialData)
    const [rowSelection, setRowSelection] = React.useState({})
    const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
    const [sorting, setSorting] = React.useState<SortingState>([])
    const [pagination, setPagination] = React.useState({
        pageIndex: 0,
        pageSize: 10,
    })
    const [selectedCategoryId, setSelectedCategoryId] = React.useState<string | null>(null)

    // Filter data based on selected category
    const filteredData = React.useMemo(() => {
        if (!selectedCategoryId) return data
        return data.filter(item => item.category_name && 
            data.find(cat => cat.id === selectedCategoryId)?.category_name === item.category_name)
    }, [data, selectedCategoryId])

    const table = useReactTable({
        data: filteredData,
        columns,
        state: {
            sorting,
            columnVisibility,
            rowSelection,
            columnFilters,
            pagination,
        },
        getRowId: (row) => row.id,
        enableRowSelection: true,
        onRowSelectionChange: setRowSelection,
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        onColumnVisibilityChange: setColumnVisibility,
        onPaginationChange: setPagination,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFacetedRowModel: getFacetedRowModel(),
        getFacetedUniqueValues: getFacetedUniqueValues(),
    })

    return (
        <div className="w-full space-y-4 ">
            {/* Header Controls */}
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center space-x-2">
                    <Input
                        placeholder="Filter equipment..."
                        value={(table.getColumn("model_name")?.getFilterValue() as string) ?? ""}
                        onChange={(event) =>
                            table.getColumn("model_name")?.setFilterValue(event.target.value)
                        }
                        className="max-w-sm h-9"
                    />
                    <Select defaultValue="all">
                        <SelectTrigger className="w-40 h-9">
                            <SelectValue placeholder="All Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="assigned">Assigned</SelectItem>
                            <SelectItem value="maintenance">Maintenance</SelectItem>
                            <SelectItem value="returned">Returned</SelectItem>
                            <SelectItem value="lost">Lost</SelectItem>
                            <SelectItem value="stolen">Stolen</SelectItem>
                        </SelectContent>
                    </Select>
                    <CategoryFilterDemo 
                        selectedCategoryId={selectedCategoryId || undefined}
                        onCategoryChange={setSelectedCategoryId}
                    />
                </div>
                <div className="flex items-center gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" className="h-9">
                                <IconLayoutColumns className="h-4 w-4 mr-2" />
                                Columns
                                <IconChevronDown className="h-4 w-4 ml-2" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                            {table
                                .getAllColumns()
                                .filter(
                                    (column) =>
                                        typeof column.accessorFn !== "undefined" &&
                                        column.getCanHide()
                                )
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
                    <EquipmentReportForm />
                    <AssignmentCreateDialog />
                </div>
            </div>

            {/* Table */}
            <div className="border border-gray-400/50 rounded-lg overflow-hidden bg-sidebar">
                <Table>
                    <TableHeader>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <TableRow key={headerGroup.id} className="border-gray-400/50 hover:bg-transparent">
                                {headerGroup.headers.map((header) => {
                                    return (
                                        <TableHead key={header.id} className="px-4 py-3 text-xs font-medium text-muted-foreground">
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
                                    className="hover:bg-muted/50 border-gray-400/50"
                                >
                                    {row.getVisibleCells().map((cell) => (
                                        <TableCell key={cell.id} className="px-4 py-3">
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
                                    className="h-24 text-center text-muted-foreground"
                                >
                                    No assignments found.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                    {table.getFilteredSelectedRowModel().rows.length} of{" "}
                    {table.getFilteredRowModel().rows.length} assignment(s) selected.
                </div>
                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">Rows per page</span>
                        <Select
                            value={`${table.getState().pagination.pageSize}`}
                            onValueChange={(value) => {
                                table.setPageSize(Number(value))
                            }}
                        >
                            <SelectTrigger className="h-8 w-16">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent side="top">
                                {[10, 20, 30, 40, 50].map((pageSize) => (
                                    <SelectItem key={pageSize} value={`${pageSize}`}>
                                        {pageSize}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="text-sm text-muted-foreground">
                        Page {table.getState().pagination.pageIndex + 1} of{" "}
                        {table.getPageCount()}
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => table.setPageIndex(0)}
                            disabled={!table.getCanPreviousPage()}
                            className="h-8 w-8 p-0"
                        >
                            <IconChevronsLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => table.previousPage()}
                            disabled={!table.getCanPreviousPage()}
                            className="h-8 w-8 p-0"
                        >
                            <IconChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => table.nextPage()}
                            disabled={!table.getCanNextPage()}
                            className="h-8 w-8 p-0"
                        >
                            <IconChevronRight className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                            disabled={!table.getCanNextPage()}
                            className="h-8 w-8 p-0"
                        >
                            <IconChevronsRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </div>
    </div>
  )
} 
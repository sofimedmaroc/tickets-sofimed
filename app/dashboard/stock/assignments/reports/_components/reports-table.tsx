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
    IconDownload,
    IconCheck,
    IconX,
} from "@tabler/icons-react"
import { EquipmentReport } from "@/types/equipment-reports"
import { updateEquipmentReportStatus, deleteEquipmentReport } from "../../_actions"

const columns: ColumnDef<EquipmentReport>[] = [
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
        accessorKey: "report_number",
        header: "Report",
        cell: ({ row }) => {
            const report = row.original
            return (
                <div className="flex items-center gap-3 py-2">
                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{report.report_number}</span>
                        <span className="text-xs text-muted-foreground truncate">{report.equipment_name}</span>
                        <span className="text-xs text-muted-foreground truncate">{report.equipment_serial}</span>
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
            const report = row.original
            return (
                <div className="flex items-center gap-3 py-2">
                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{report.user_name}</span>
                        <span className="text-xs text-muted-foreground truncate">{report.user_email}</span>
                        <span className="text-xs text-muted-foreground truncate">{report.user_department}</span>
                    </div>
                </div>
            )
        },
    },
    {
        accessorKey: "user_subsidiary",
        header: "Subsidiary",
        cell: ({ row }) => {
            const report = row.original
            return (
                <div className="flex flex-col">
                    <div className="font-medium">{report.user_subsidiary}</div>
                    <div className="text-sm text-muted-foreground">{report.user_role}</div>
                </div>
            )
        },
    },
    {
        accessorKey: "report_status",
        header: "Status",
        cell: ({ row }) => {
            const status = row.getValue("report_status") as string
            const getStatusColor = (status: string) => {
                switch (status) {
                    case 'submitted':
                        return 'bg-blue-100 text-blue-800 border-blue-200'
                    case 'approved':
                        return 'bg-green-100 text-green-800 border-green-200'
                    case 'rejected':
                        return 'bg-red-100 text-red-800 border-red-200'
                    case 'draft':
                        return 'bg-gray-100 text-gray-800 border-gray-200'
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
        accessorKey: "report_date",
        header: "Report Date",
        cell: ({ row }) => {
            const date = new Date(row.getValue("report_date"))
            return (
                <div className="flex flex-col">
                    <div className="font-medium">{date.toLocaleDateString()}</div>
                    <div className="text-sm text-muted-foreground">{date.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                </div>
            )
        },
    },
    {
        accessorKey: "comments",
        header: "Comments",
        cell: ({ row }) => {
            const report = row.original
            return (
                <div className="max-w-xs">
                    <span className="text-sm text-muted-foreground line-clamp-2">
                        {report.comments || "No comments"}
                    </span>
                </div>
            )
        },
    },
    {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
            const report = row.original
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
                    <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem asChild>
                            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs w-full flex items-center justify-start">
                                <IconEye className="h-3 w-3 mr-1" />
                                View Details
                            </Button>
                        </DropdownMenuItem>
                        {report.pdf_file_path && (
                            <DropdownMenuItem asChild>
                                <Button variant="ghost" size="sm" className="h-8 px-2 text-xs w-full flex items-center justify-start">
                                    <IconDownload className="h-3 w-3 mr-1" />
                                    Download PDF
                                </Button>
                            </DropdownMenuItem>
                        )}
                        {report.report_status === 'submitted' && (
                            <>
                                <DropdownMenuItem asChild>
                                    <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="h-8 px-2 text-xs w-full flex items-center justify-start text-green-600"
                                        onClick={() => handleStatusUpdate(report.id, 'approved')}
                                    >
                                        <IconCheck className="h-3 w-3 mr-1" />
                                        Approve
                                    </Button>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="h-8 px-2 text-xs w-full flex items-center justify-start text-red-600"
                                        onClick={() => handleStatusUpdate(report.id, 'rejected')}
                                    >
                                        <IconX className="h-3 w-3 mr-1" />
                                        Reject
                                    </Button>
                                </DropdownMenuItem>
                            </>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={() => handleDelete(report.id)}
                        >
                            <IconTrash className="h-4 w-4 mr-2" />
                            Delete Report
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )
        },
    },
]

export function ReportsDataTable({ data: initialData }: { data: EquipmentReport[] }) {
    const [data, setData] = React.useState(() => initialData)
    const [rowSelection, setRowSelection] = React.useState({})
    const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
    const [sorting, setSorting] = React.useState<SortingState>([])
    const [pagination, setPagination] = React.useState({
        pageIndex: 0,
        pageSize: 10,
    })

    const handleStatusUpdate = async (reportId: string, status: 'approved' | 'rejected') => {
        try {
            const result = await updateEquipmentReportStatus(reportId, status)
            if (result.success) {
                toast.success(`Report ${status} successfully`)
                // Refresh the data
                window.location.reload()
            } else {
                toast.error(result.error || 'Failed to update status')
            }
        } catch (error) {
            toast.error('Failed to update status')
        }
    }

    const handleDelete = async (reportId: string) => {
        if (confirm('Are you sure you want to delete this report?')) {
            try {
                const result = await deleteEquipmentReport(reportId)
                if (result.success) {
                    toast.success('Report deleted successfully')
                    // Refresh the data
                    window.location.reload()
                } else {
                    toast.error(result.error || 'Failed to delete report')
                }
            } catch (error) {
                toast.error('Failed to delete report')
            }
        }
    }

    const table = useReactTable({
        data,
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
        <div className="w-full space-y-4">
            {/* Header Controls */}
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center space-x-2">
                    <Input
                        placeholder="Filter reports..."
                        value={(table.getColumn("report_number")?.getFilterValue() as string) ?? ""}
                        onChange={(event) =>
                            table.getColumn("report_number")?.setFilterValue(event.target.value)
                        }
                        className="max-w-sm h-9"
                    />
                    <Select defaultValue="all">
                        <SelectTrigger className="w-40 h-9">
                            <SelectValue placeholder="All Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="submitted">Submitted</SelectItem>
                            <SelectItem value="approved">Approved</SelectItem>
                            <SelectItem value="rejected">Rejected</SelectItem>
                        </SelectContent>
                    </Select>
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
                                    No reports found.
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
                    {table.getFilteredRowModel().rows.length} report(s) selected.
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

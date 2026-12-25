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
import {
    STOCK_TABLE_CELL,
    STOCK_TABLE_CONTAINER,
    STOCK_TABLE_EMPTY,
    STOCK_TABLE_FOOTER,
    STOCK_TABLE_HEADER,
    STOCK_TABLE_HEADER_CELL,
    STOCK_TABLE_ROW,
} from "../../../_components/table-styles"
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
    IconLayoutColumns,
    IconDotsVertical,
    IconEdit,
    IconTrash,
    IconEye,
    IconArchive,
    IconArchiveOff,
    IconUser,
    IconCalendar,
    IconBuilding,
} from "@tabler/icons-react"
import { unarchiveStockAssignment } from "../../_actions"

export interface ArchivedAssignment {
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
  archived_date: string
  archived_by: string
  last_user_id: string
  archive_reason: string
  notes: string
  department: string
  subsidiary: string
  created_at: string
  updated_at: string
  
  // Equipment details
  equipment_name: string
  equipment_brand: string
  equipment_model: string
  equipment_model_number: string
  purchase_price: number
  sell_price: number
  specifications: Record<string, unknown>
  
  // Category details
  category_name: string
  category_icon: string
  
  // Current user details
  current_user_name: string
  current_user_email: string
  current_user_avatar: string
  current_user_role: string
  
  // Last user details
  last_user_name: string
  last_user_email: string
  last_user_avatar: string
  last_user_role: string
  
  // Archived by user details
  archived_by_name: string
  archived_by_email: string
  archived_by_avatar: string
  archived_by_role: string
}

const columns: ColumnDef<ArchivedAssignment>[] = [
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
        accessorKey: "equipment_name",
        header: "Équipement",
        cell: ({ row }) => {
            const assignment = row.original
            return (
                <div className="flex items-center gap-3 py-2">
                    <span className="text-lg text-muted-foreground">{assignment.category_icon}</span>
                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{assignment.equipment_name}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.equipment_brand} {assignment.equipment_model}</span>
                        <span className="text-xs text-muted-foreground truncate">#{assignment.assignment_number}</span>
                    </div>
                </div>
            )
        },
        enableHiding: false,
    },
    {
        accessorKey: "serial_number",
        header: "Numéro de Série",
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
        accessorKey: "last_user_name",
        header: "Dernier Utilisateur",
        cell: ({ row }) => {
            const assignment = row.original
            return (
                <div className="flex items-center gap-3 py-2">
                    <Avatar className="h-8 w-8">
                        <AvatarImage src={assignment.last_user_avatar} alt={assignment.last_user_name} />
                        <AvatarFallback>
                            {assignment.last_user_name?.split(' ').map(n => n[0]).join('').toUpperCase()}
                        </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{assignment.last_user_name}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.last_user_email}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.last_user_role}</span>
                    </div>
                </div>
            )
        },
    },
    {
        accessorKey: "archived_by_name",
        header: "Archivé par",
        cell: ({ row }) => {
            const assignment = row.original
            return (
                <div className="flex items-center gap-3 py-2">
                    <Avatar className="h-8 w-8">
                        <AvatarImage src={assignment.archived_by_avatar} alt={assignment.archived_by_name} />
                        <AvatarFallback>
                            {assignment.archived_by_name?.split(' ').map(n => n[0]).join('').toUpperCase()}
                        </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{assignment.archived_by_name}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.archived_by_email}</span>
                    </div>
                </div>
            )
        },
    },
    {
        accessorKey: "archived_date",
        header: "Date d'Archivage",
        cell: ({ row }) => {
            const date = new Date(row.getValue("archived_date"))
            return (
                <div className="flex flex-col">
                    <div className="font-medium">{date.toLocaleDateString()}</div>
                    <div className="text-sm text-muted-foreground">{date.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                </div>
            )
        },
    },
    {
        accessorKey: "archive_reason",
        header: "Raison",
        cell: ({ row }) => {
            const reason = row.getValue("archive_reason") as string
            return (
                <div className="max-w-[200px]">
                    <span className="text-sm text-muted-foreground truncate block">
                        {reason || 'Aucune raison spécifiée'}
                    </span>
                </div>
            )
        },
    },
    {
        accessorKey: "purchase_price",
        header: "Valeur",
        cell: ({ row }) => {
            const price = row.getValue("purchase_price") as number
            return (
                <div className="text-right">
                    <div className="font-medium">
                        {new Intl.NumberFormat('fr-FR', {
                            style: 'currency',
                            currency: 'MAD',
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 0
                        }).format(price || 0)}
                    </div>
                </div>
            )
        },
    },
    {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
            const assignment = row.original
            
            const handleUnarchiveAssignment = async () => {
                try {
                    const result = await unarchiveStockAssignment(assignment.id)
                    
                    if (result?.success) {
                        toast.success('Attribution désarchivée avec succès!')
                        // Refresh the page to show updated data
                        window.location.reload()
                    } else {
                        toast.error(result?.error || 'Erreur lors du désarchivage')
                    }
                } catch (error) {
                    console.error('Error unarchiving assignment:', error)
                    toast.error('Erreur lors du désarchivage de l\'attribution')
                }
            }

            const handleViewDetails = () => {
                // Open a detailed view dialog
                console.log('View details for assignment:', assignment.id)
            }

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
                        <DropdownMenuItem 
                            onClick={handleViewDetails}
                            className="flex items-center gap-2 cursor-pointer"
                        >
                            <IconEye className="h-4 w-4" />
                            <span>Voir les Détails</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            onClick={handleUnarchiveAssignment}
                            className="flex items-center gap-2 cursor-pointer text-green-600 focus:text-green-600 focus:bg-green-50"
                        >
                            <IconArchiveOff className="h-4 w-4" />
                            <span>Désarchiver</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )
        },
    },
]

export function ArchivedAssignmentsTable({ data: initialData }: { data: ArchivedAssignment[] }) {
    const [data, setData] = React.useState(() => initialData)
    const [rowSelection, setRowSelection] = React.useState({})
    const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
    const [sorting, setSorting] = React.useState<SortingState>([])
    const [pagination, setPagination] = React.useState({
        pageIndex: 0,
        pageSize: 10,
    })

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
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:flex-row lg:items-center">
                <div className="flex items-center space-x-2">
                    <Input
                        placeholder="Filtrer les équipements archivés..."
                        value={(table.getColumn("equipment_name")?.getFilterValue() as string) ?? ""}
                        onChange={(event) =>
                            table.getColumn("equipment_name")?.setFilterValue(event.target.value)
                        }
                        className="max-w-sm h-9"
                    />
                    <Select defaultValue="all">
                        <SelectTrigger className="w-40 h-9">
                            <SelectValue placeholder="Toutes les Catégories" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Toutes les Catégories</SelectItem>
                            <SelectItem value="computers">Ordinateurs</SelectItem>
                            <SelectItem value="phones">Téléphones</SelectItem>
                            <SelectItem value="accessories">Accessoires</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="flex items-center gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" className="h-9">
                                <IconLayoutColumns className="h-4 w-4 mr-2" />
                                Colonnes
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
            <div className={STOCK_TABLE_CONTAINER}>
                <Table>
                    <TableHeader className={STOCK_TABLE_HEADER}>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <TableRow key={headerGroup.id} className="border-slate-200 hover:bg-transparent">
                                {headerGroup.headers.map((header) => {
                                    return (
                                        <TableHead key={header.id} className={STOCK_TABLE_HEADER_CELL}>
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
                                    className={STOCK_TABLE_ROW}
                                >
                                    {row.getVisibleCells().map((cell) => (
                                        <TableCell key={cell.id} className={STOCK_TABLE_CELL}>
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
                                    className={STOCK_TABLE_EMPTY}
                                >
                                    Aucun équipement archivé trouvé.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Pagination */}
            <div className={`flex flex-col justify-between gap-4 sm:flex-row sm:items-center ${STOCK_TABLE_FOOTER}`}>
                <div className="text-sm text-muted-foreground">
                    {table.getFilteredSelectedRowModel().rows.length} sur{" "}
                    {table.getFilteredRowModel().rows.length} équipement(s) sélectionné(s).
                </div>
                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">Lignes par page</span>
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
                        Page {table.getState().pagination.pageIndex + 1} sur{" "}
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

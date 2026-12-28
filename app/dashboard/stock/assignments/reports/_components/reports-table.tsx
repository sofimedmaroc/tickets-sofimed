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

// Define the column handlers interface
interface ColumnHandlers {
  onDownload: (report: EquipmentReport) => void
  onStatusUpdate: (reportId: string, status: 'approved' | 'rejected') => void
  onDelete: (reportId: string) => void
}

// Create columns function that accepts handlers
const createColumns = (handlers: ColumnHandlers): ColumnDef<EquipmentReport>[] => [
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
        header: "Rapport",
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
        header: "Utilisateur",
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
        header: "Filiale",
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
        header: "Statut",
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
            
            const getStatusLabel = (status: string) => {
                switch (status) {
                    case 'submitted':
                        return 'Soumis'
                    case 'approved':
                        return 'Approuvé'
                    case 'rejected':
                        return 'Rejeté'
                    case 'draft':
                        return 'Brouillon'
                    default:
                        return status.charAt(0).toUpperCase() + status.slice(1)
                }
            }
            
            return (
                <Badge variant="outline" className={getStatusColor(status)}>
                    {getStatusLabel(status)}
                </Badge>
            )
        },
    },
    {
        accessorKey: "report_date",
        header: "Date du Rapport",
        cell: ({ row }) => {
            const date = new Date(row.getValue("report_date"))
            return (
                <div className="flex flex-col">
                    <div className="font-medium">{date.toLocaleDateString()}</div>
                    <div className="text-sm text-muted-foreground">{date.toLocaleDateString('fr-FR', { weekday: 'short' })}</div>
                </div>
            )
        },
    },
    {
        accessorKey: "comments",
        header: "Commentaires",
        cell: ({ row }) => {
            const report = row.original
            return (
                <div className="max-w-xs">
                    <span className="text-sm text-muted-foreground line-clamp-2">
                        {report.comments || "Aucun commentaire"}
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
                            <span className="sr-only">Ouvrir le menu</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem asChild>
                            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs w-full flex items-center justify-start">
                                <IconEye className="h-3 w-3 mr-1" />
                                Voir les Détails
                            </Button>
                        </DropdownMenuItem>
                        {report.pdf_file_path && (
                            <DropdownMenuItem asChild>
                                <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="h-8 px-2 text-xs w-full flex items-center justify-start"
                                    onClick={() => handlers.onDownload(report)}
                                >
                                    <IconDownload className="h-3 w-3 mr-1" />
                                    Télécharger PDF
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
                                        onClick={() => handlers.onStatusUpdate(report.id, 'approved')}
                                    >
                                        <IconCheck className="h-3 w-3 mr-1" />
                                        Approuver
                                    </Button>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="h-8 px-2 text-xs w-full flex items-center justify-start text-red-600"
                                        onClick={() => handlers.onStatusUpdate(report.id, 'rejected')}
                                    >
                                        <IconX className="h-3 w-3 mr-1" />
                                        Rejeter
                                    </Button>
                                </DropdownMenuItem>
                            </>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={() => handlers.onDelete(report.id)}
                        >
                            <IconTrash className="h-4 w-4 mr-2" />
                            Supprimer le Rapport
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
                toast.success(`Rapport ${status} avec succès`)
                // Refresh the data
                window.location.reload()
            } else {
                toast.error(result.error || 'Échec de la mise à jour du statut')
            }
        } catch (error) {
            toast.error('Échec de la mise à jour du statut')
        }
    }

    const handleDelete = async (reportId: string) => {
        if (confirm('Êtes-vous sûr de vouloir supprimer ce rapport?')) {
            try {
                const result = await deleteEquipmentReport(reportId)
                if (result.success) {
                    toast.success('Rapport supprimé avec succès')
                    // Refresh the data
                    window.location.reload()
                } else {
                    toast.error(result.error || 'Échec de la suppression du rapport')
                }
            } catch (error) {
                toast.error('Échec de la suppression du rapport')
            }
        }
    }

    const handleDownload = async (report: EquipmentReport) => {
        const fileName = report.pdf_file_name || ''
        if (!fileName) {
            toast.error('Aucun fichier PDF disponible pour le téléchargement')
            return
        }
        
        const popup = window.open('about:blank', '_blank')
        if (!popup) {
            toast.error('Autorisez les fenêtres contextuelles pour télécharger le rapport')
            return
        }

        try {
            const privateReportPath = report.pdf_file_path
            const isPrivateReportPath =
                typeof privateReportPath === 'string' &&
                /^reports\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$/i.test(privateReportPath)

            if (isPrivateReportPath) {
                const response = await fetch('/api/documents/signed-url', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ filePath: privateReportPath }),
                })
                if (!response.ok) {
                    popup.close()
                    toast.error('Impossible de créer un lien sécurisé pour ce rapport')
                    return
                }

                const result: { signedUrl?: string } = await response.json()
                if (!result.signedUrl) {
                    popup.close()
                    toast.error('Le lien sécurisé du rapport est invalide')
                    return
                }
                popup.location.replace(result.signedUrl)
            } else {
                popup.location.replace(
                    `/api/templates/download/${encodeURIComponent(fileName)}`,
                )
            }
            toast.success('Téléchargement démarré')
        } catch (error) {
            popup.close()
            console.error('Download error:', error)
            toast.error('Échec du téléchargement PDF')
        }
    }

    // Create columns with handlers
    const columns = createColumns({
        onDownload: handleDownload,
        onStatusUpdate: handleStatusUpdate,
        onDelete: handleDelete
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
                        placeholder="Filtrer les rapports..."
                        value={(table.getColumn("report_number")?.getFilterValue() as string) ?? ""}
                        onChange={(event) =>
                            table.getColumn("report_number")?.setFilterValue(event.target.value)
                        }
                        className="max-w-sm h-9"
                    />
                    <Select defaultValue="all">
                        <SelectTrigger className="w-40 h-9">
                            <SelectValue placeholder="Tous les statuts" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Tous les statuts</SelectItem>
                            <SelectItem value="draft">Brouillon</SelectItem>
                            <SelectItem value="submitted">Soumis</SelectItem>
                            <SelectItem value="approved">Approuvé</SelectItem>
                            <SelectItem value="rejected">Rejeté</SelectItem>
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
                                    colSpan={table.getAllColumns().length}
                                    className={STOCK_TABLE_EMPTY}
                                >
                                    Aucun rapport trouvé.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Pagination */}
            <div className={`flex flex-col justify-between gap-4 sm:flex-row sm:items-center ${STOCK_TABLE_FOOTER}`}>
                <div className="text-sm text-muted-foreground">
                    {table.getFilteredSelectedRowModel().rows.length} de{" "}
                    {table.getFilteredRowModel().rows.length} rapport(s) sélectionné(s).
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
                        Page {table.getState().pagination.pageIndex + 1} de{" "}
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

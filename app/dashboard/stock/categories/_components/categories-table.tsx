"use client"

import * as React from "react"
import {
    closestCenter,
    DndContext,
    KeyboardSensor,
    MouseSensor,
    TouchSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
    type UniqueIdentifier,
} from "@dnd-kit/core"
import { restrictToVerticalAxis } from "@dnd-kit/modifiers"
import {
    arrayMove,
    SortableContext,
    useSortable,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
    IconChevronDown,
    IconChevronLeft,
    IconChevronRight,
    IconChevronsLeft,
    IconChevronsRight,
    IconDotsVertical,
    IconGripVertical,
    IconLayoutColumns,
    IconPlus,
    IconEdit,
    IconTrash,
} from "@tabler/icons-react"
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
import toast from "react-hot-toast"
import { useRouter } from "next/navigation"

import { Badge } from "@/components/ui/badge"
import { CategoryCreateDialog } from "./category-create-dialog"
import { deleteStockCategory, updateStockCategory } from "../_actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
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
import { Textarea } from "@/components/ui/textarea"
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
import {
    STOCK_TABLE_CELL,
    STOCK_TABLE_CONTAINER,
    STOCK_TABLE_EMPTY,
    STOCK_TABLE_FOOTER,
    STOCK_TABLE_HEADER,
    STOCK_TABLE_HEADER_CELL,
    STOCK_TABLE_ROW,
} from "../../_components/table-styles"

export interface StockCategory {
    id: string
    name: string
    description: string
    icon: string
    is_active: boolean
    created_at: string
    updated_at: string
    model_count?: number
    assigned_count?: number
}

// Create a separate component for the drag handle
function DragHandle({ id }: { id: string }) {
    const { attributes, listeners } = useSortable({
        id,
    })

    return (
        <Button
            {...attributes}
            {...listeners}
            variant="ghost"
            size="icon"
            className="text-muted-foreground size-4 hover:bg-transparent cursor-grab active:cursor-grabbing"
        >
            <IconGripVertical className="size-3" />
            <span className="sr-only">Drag to reorder</span>
        </Button>
    )
}

const createColumns = (
    onEdit: (category: StockCategory) => void,
    onDelete: (category: StockCategory) => void,
): ColumnDef<StockCategory>[] => [
    {
        id: "select",
        header: ({ table }) => (
            <Checkbox
                checked={
                    table.getIsAllPageRowsSelected() ||
                    (table.getIsSomePageRowsSelected() && "indeterminate")
                }
                onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
                aria-label="Sélectionner tout"
                className="border-muted-foreground/30"
            />
        ),
        cell: ({ row }) => (
            <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                aria-label="Sélectionner la ligne"
                className="border-muted-foreground/30"
            />
        ),
        enableSorting: false,
        enableHiding: false,
        size: 40,
    },
    {
        accessorKey: "name",
        header: "Catégorie",
        cell: ({ row }) => {
            const category = row.original
            return (
                <div className="flex items-center gap-3 py-2">
                    <span className="text-lg text-muted-foreground">{category.icon}</span>
                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{category.name}</span>
                        <span className="text-xs text-muted-foreground truncate">{category.description}</span>
                    </div>
                </div>
            )
        },
        enableHiding: false,
    },
    {
        accessorKey: "model_count",
        header: "Modèles",
        cell: ({ row }) => (
            <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                    {row.original.model_count || 0} modèles
                </span>
                <Badge variant="secondary" className="rounded-sm">{row.original.assigned_count || 0} attribués</Badge>
            </div>
        ),
    },
    {
        accessorKey: "is_active",
        header: "Statut",
        cell: ({ row }) => (
            <div className="flex items-center gap-2">
                <Badge variant="outline" className={`text-xs ${row.original.is_active ? 'text-green-500' : 'text-red-500'}`}>
                    {row.original.is_active ? "Actif" : "Inactif"}
                </Badge>
            </div>
        ),
    },
    {
        accessorKey: "updated_at",
        header: "Dernière Mise à Jour",
        cell: ({ row }) => {
            const date = new Date(row.original.updated_at)
            return (
                <span className="text-xs text-muted-foreground">
                    {date.toLocaleDateString('fr-FR')}
                </span>
            )
        },
    },
    {
        accessorKey: "created_at",
        header: "Créé le",
        cell: ({ row }) => {
            const date = new Date(row.original.created_at)
            return (
                <span className="text-xs text-muted-foreground">
                    {date.toLocaleDateString('fr-FR')}
                </span>
            )
        },
    },
    {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
            const category = row.original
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
                    <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem onSelect={() => onEdit(category)}>
                            <IconEdit className="h-4 w-4 mr-2" />
                            Modifier
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onSelect={() => onDelete(category)}
                        >
                            <IconTrash className="h-4 w-4 mr-2" />
                            Supprimer
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )
        },
    },
]

function DraggableRow({ row }: { row: Row<StockCategory> }) {
    const { transform, transition, setNodeRef, isDragging } = useSortable({
        id: row.original.id,
    })

    return (
        <TableRow
            data-state={row.getIsSelected() && "selected"}
            data-dragging={isDragging}
            ref={setNodeRef}
            className={`relative z-0 data-[dragging=true]:z-10 data-[dragging=true]:opacity-80 ${STOCK_TABLE_ROW}`}
            style={{
                transform: CSS.Transform.toString(transform),
                transition: transition,
            }}
        >
            {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} className={STOCK_TABLE_CELL}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
            ))}
        </TableRow>
    )
}

export function CategoriesDataTable({
    data: initialData,
    readOnly = false,
}: {
    data: StockCategory[]
    readOnly?: boolean
}) {
    const router = useRouter()
    const [data, setData] = React.useState(() => initialData)
    const [editingCategory, setEditingCategory] = React.useState<StockCategory | null>(null)
    const [deletingCategory, setDeletingCategory] = React.useState<StockCategory | null>(null)
    const [isSaving, setIsSaving] = React.useState(false)
    const [rowSelection, setRowSelection] = React.useState({})
    const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
    const [sorting, setSorting] = React.useState<SortingState>([])
    const [pagination, setPagination] = React.useState({
        pageIndex: 0,
        pageSize: 10,
    })

    React.useEffect(() => {
        setData(initialData)
    }, [initialData])

    const sortableId = React.useId()
    const sensors = useSensors(
        useSensor(MouseSensor, {}),
        useSensor(TouchSensor, {}),
        useSensor(KeyboardSensor, {})
    )

    const dataIds = React.useMemo<UniqueIdentifier[]>(
        () => data?.map(({ id }) => id) || [],
        [data]
    )

    const activeColumns = React.useMemo(
        () => {
            const columns = createColumns(setEditingCategory, setDeletingCategory)
            return readOnly ? columns.filter(col => col.id !== 'actions') : columns
        },
        [readOnly]
    )

    async function handleEdit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (!editingCategory || isSaving) return

        const formData = new FormData(event.currentTarget)
        setIsSaving(true)
        try {
            const result = await updateStockCategory(editingCategory.id, formData)
            if (!result?.success || !result.data) {
                toast.error(result?.error || "Impossible de modifier la catégorie.")
                return
            }
            setData(current => current.map(category =>
                category.id === editingCategory.id ? { ...category, ...result.data } : category
            ))
            setEditingCategory(null)
            toast.success("Catégorie modifiée avec succès.")
            router.refresh()
        } catch (error) {
            console.error("Error updating category:", error)
            toast.error("Impossible de modifier la catégorie.")
        } finally {
            setIsSaving(false)
        }
    }

    async function handleDelete() {
        if (!deletingCategory || isSaving) return

        setIsSaving(true)
        try {
            const result = await deleteStockCategory(deletingCategory.id)
            if (!result?.success) {
                toast.error(result?.error || "Impossible de supprimer la catégorie.")
                return
            }
            setData(current => current.filter(category => category.id !== deletingCategory.id))
            setDeletingCategory(null)
            toast.success("Catégorie supprimée avec succès.")
            router.refresh()
        } catch (error) {
            console.error("Error deleting category:", error)
            toast.error("Impossible de supprimer la catégorie.")
        } finally {
            setIsSaving(false)
        }
    }

    const table = useReactTable({
        data,
        columns: activeColumns,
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

    function handleDragEnd(event: DragEndEvent) {
        const { active, over } = event
        if (active && over && active.id !== over.id) {
            setData((data) => {
                const oldIndex = dataIds.indexOf(active.id)
                const newIndex = dataIds.indexOf(over.id)
                return arrayMove(data, oldIndex, newIndex)
            })
        }
    }

    return (
        <div className="w-full space-y-4 ">
            <Dialog open={!!editingCategory} onOpenChange={(open) => {
                if (!open && !isSaving) setEditingCategory(null)
            }}>
                {editingCategory && (
                    <DialogContent showCloseButton={!isSaving}>
                        <DialogHeader>
                            <DialogTitle>Modifier la catégorie</DialogTitle>
                            <DialogDescription>Modifiez les informations de la catégorie.</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleEdit}>
                            <DialogBody className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="edit-category-name">Nom *</Label>
                                    <Input id="edit-category-name" name="name" defaultValue={editingCategory.name} required disabled={isSaving} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="edit-category-description">Description</Label>
                                    <Textarea id="edit-category-description" name="description" defaultValue={editingCategory.description ?? ""} disabled={isSaving} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="edit-category-icon">Icône</Label>
                                    <Input id="edit-category-icon" name="icon" defaultValue={editingCategory.icon ?? ""} disabled={isSaving} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="edit-category-status">Statut</Label>
                                    <Select name="is_active" defaultValue={String(editingCategory.is_active)} disabled={isSaving}>
                                        <SelectTrigger id="edit-category-status">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="true">Actif</SelectItem>
                                            <SelectItem value="false">Inactif</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </DialogBody>
                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setEditingCategory(null)} disabled={isSaving}>Annuler</Button>
                                <Button type="submit" disabled={isSaving}>{isSaving ? "Enregistrement..." : "Enregistrer"}</Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                )}
            </Dialog>
            <Dialog open={!!deletingCategory} onOpenChange={(open) => {
                if (!open && !isSaving) setDeletingCategory(null)
            }}>
                {deletingCategory && (
                    <DialogContent showCloseButton={!isSaving}>
                        <DialogHeader>
                            <DialogTitle>Supprimer la catégorie</DialogTitle>
                            <DialogDescription>
                                Supprimer « {deletingCategory.name} » ? Cette action est irréversible.
                                Les catégories liées à des modèles ne peuvent pas être supprimées.
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setDeletingCategory(null)} disabled={isSaving}>Annuler</Button>
                            <Button variant="destructive" onClick={handleDelete} disabled={isSaving}>
                                {isSaving ? "Suppression..." : "Supprimer"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                )}
            </Dialog>
            {/* Header Controls */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:flex-row lg:items-center">
                <div className="flex items-center space-x-2">
                    <Input
                        placeholder="Filtrer les catégories..."
                        value={(table.getColumn("name")?.getFilterValue() as string) ?? ""}
                        onChange={(event) =>
                            table.getColumn("name")?.setFilterValue(event.target.value)
                        }
                        className="max-w-sm h-9"
                    />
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
                    {!readOnly && <CategoryCreateDialog />}
                </div>
            </div>

            {/* Table */}
            <div className={STOCK_TABLE_CONTAINER}>
                <DndContext
                    collisionDetection={closestCenter}
                    modifiers={[restrictToVerticalAxis]}
                    onDragEnd={handleDragEnd}
                    sensors={sensors}
                    id={sortableId}
                >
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
                                <SortableContext
                                    items={dataIds}
                                    strategy={verticalListSortingStrategy}
                                >
                                    {table.getRowModel().rows.map((row) => (
                                        <DraggableRow key={row.id} row={row} />
                                    ))}
                                </SortableContext>
                            ) : (
                                <TableRow>
                                    <TableCell
                                        colSpan={activeColumns.length}
                                        className={STOCK_TABLE_EMPTY}
                                    >
                                        Aucune catégorie trouvée.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </DndContext>
            </div>

            {/* Pagination */}
            <div className={`flex flex-col justify-between gap-4 sm:flex-row sm:items-center ${STOCK_TABLE_FOOTER}`}>
                <div className="text-sm text-muted-foreground">
                    {table.getFilteredSelectedRowModel().rows.length} sur{" "}
                    {table.getFilteredRowModel().rows.length} catégorie(s) sélectionnée(s).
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
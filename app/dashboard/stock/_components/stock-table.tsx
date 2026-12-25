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
    IconUserOff,
    IconUserCheck,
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
import { toast } from "sonner"
import { useRouter } from "next/navigation"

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
import { Switch } from "@/components/ui/switch"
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
} from "./table-styles"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { StockCreateDialog } from "./stock-create-dialog"
import { StockEditDialog } from "./stock-edit-dialog"
import { matchesStockModelSearch } from "./stock-model-search"
import { deleteStockModel, toggleStockModelStatus, getAssignmentsForStockModel, getStockModels } from "../_actions"
import { getStockCategories } from "../_actions"
import { deleteStockAssignment } from "../assignments/_actions"
import { Loader, Trash2 } from "lucide-react"

// User type definition
// export interface User {
//   id: string
//   full_name: string
//   email: string
//   department: string
//   subsidiary: string
//   job_title?: string
//   phone_number?: string
//   role: 'user' | 'agent' | 'admin'
//   is_active: boolean
//   created_at: string
//   updated_at: string
//   avatar_url: string
// }

export interface StockModel {
    id: string
    name: string
    brand: string
    model: string
    model_number: string
    purchase_price: number
    sell_price: number
    created_at: string
    updated_at: string
    category_icon: string
    category_name: string
    is_active: boolean
    description: string
    category_id: string
    characteristics?: string
    specifications?: Record<string, unknown>
    subsidiaries?: string[]
    assignment_identifiers?: string[]
    notes?: string | null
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

// User Edit Modal Component
// function UserEditModal({ user, onSave }: { user: User; onSave: (user: User) => void }) {
//   const [open, setOpen] = React.useState(false)
//   const [formData, setFormData] = React.useState(user)

//   const handleSave = () => {
//     onSave(formData)
//     setOpen(false)
//     toast.success("User updated successfully")
//   }

//   return (
//     <Dialog open={open} onOpenChange={setOpen}>
//       <DialogTrigger asChild>
//         <Button variant="ghost" size="sm" className="h-8 px-2 text-xs w-full flex items-center justify-start">
//           <IconEdit className="h-3 w-3 mr-1" />
//           Edit
//         </Button>
//       </DialogTrigger>
//       <DialogContent className="sm:max-w-[600px]">
//         <DialogHeader>
//           <DialogTitle>Edit User</DialogTitle>
//           <DialogDescription>
//             Update user information and permissions.
//           </DialogDescription>
//         </DialogHeader>

//         <DialogBody>
//           {/* Basic Information */}
//           <div className="grid grid-cols-2 gap-4">
//             <div className="space-y-2">
//               <Label htmlFor="full_name">Full Name *</Label>
//               <Input
//                 id="full_name"
//                 value={formData.full_name}
//                 onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
//                 className="border-gray-400 rounded-sm"
//               />
//             </div>
//             <div className="space-y-2">
//               <Label htmlFor="email">Email *</Label>
//               <Input
//                 id="email"
//                 value={formData.email}
//                 onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
//                 className="border-gray-400 rounded-sm"
//               />
//             </div>
//           </div>

//           {/* Department and Subsidiary */}
//           <div className="grid grid-cols-2 gap-4 pt-4">
//             <div className="space-y-2">
//               <Label htmlFor="department">Department *</Label>
//               <Select value={formData.department} onValueChange={(value) => setFormData(prev => ({ ...prev, department: value }))}>
//                 <SelectTrigger className="w-full border-gray-400 rounded-sm">
//                   <SelectValue />
//                 </SelectTrigger>
//                 <SelectContent>
//                   <SelectItem value="IT">IT</SelectItem>
//                   <SelectItem value="HR">HR</SelectItem>
//                   <SelectItem value="Finance">Finance</SelectItem>
//                   <SelectItem value="Marketing">Marketing</SelectItem>
//                   <SelectItem value="Sales">Sales</SelectItem>
//                   <SelectItem value="Operations">Operations</SelectItem>
//                 </SelectContent>
//               </Select>
//             </div>
//             <div className="space-y-2">
//               <Label htmlFor="subsidiary">Subsidiary *</Label>
//               <Select value={formData.subsidiary} onValueChange={(value) => setFormData(prev => ({ ...prev, subsidiary: value }))}>
//                 <SelectTrigger className="w-full border-gray-400 rounded-sm">
//                   <SelectValue />
//                 </SelectTrigger>
//                 <SelectContent>
//                   <SelectItem value="HQ">Headquarters</SelectItem>
//                   <SelectItem value="Branch A">Branch A</SelectItem>
//                   <SelectItem value="Branch B">Branch B</SelectItem>
//                   <SelectItem value="Remote">Remote</SelectItem>
//                 </SelectContent>
//               </Select>
//             </div>
//           </div>

//           {/* Job Title */}
//           <div className="space-y-2 pt-4">
//             <Label htmlFor="job_title">Job Title</Label>
//             <Input
//               id="job_title"
//               value={formData.job_title || ''}
//               onChange={(e) => setFormData(prev => ({ ...prev, job_title: e.target.value }))}
//               className="border-gray-400 rounded-sm"
//             />
//           </div>

//           {/* Phone and Role */}
//           <div className="grid grid-cols-2 gap-4 pt-4">
//             <div className="space-y-2">
//               <Label htmlFor="phone_number">Phone Number</Label>
//               <Input
//                 id="phone_number"
//                 value={formData.phone_number || ''}
//                 onChange={(e) => setFormData(prev => ({ ...prev, phone_number: e.target.value }))}
//                 className="border-gray-400 rounded-sm"
//               />
//             </div>
//             <div className="space-y-2">
//               <Label htmlFor="role">Role *</Label>
//               <Select value={formData.role} onValueChange={(value) => setFormData(prev => ({ ...prev, role: value as User['role'] }))}>
//                 <SelectTrigger className="w-full border-gray-400 rounded-sm">
//                   <SelectValue />
//                 </SelectTrigger>
//                 <SelectContent>
//                   <SelectItem value="user">User</SelectItem>
//                   <SelectItem value="agent">Agent</SelectItem>
//                   <SelectItem value="admin">Admin</SelectItem>
//                 </SelectContent>
//               </Select>
//             </div>
//           </div>

//           {/* Status */}
//           <div className="grid grid-cols-2 gap-4 pt-4">
//             <div className="space-y-2">
//               <Label htmlFor="is_active">Status *</Label>
//               <Select value={formData.is_active.toString()} onValueChange={(value) => setFormData(prev => ({ ...prev, is_active: value === 'true' }))}>
//                 <SelectTrigger className="w-full border-gray-400 rounded-sm">
//                   <SelectValue />
//                 </SelectTrigger>
//                 <SelectContent>
//                   <SelectItem value="true">Active</SelectItem>
//                   <SelectItem value="false">Inactive</SelectItem>
//                 </SelectContent>
//               </Select>
//             </div>
//             <div className="space-y-2">
//               {/* Empty space for alignment */}
//             </div>
//           </div>
//         </DialogBody>

//         <DialogFooter>
//           <Button type="button" variant="outline" onClick={() => setOpen(false)} className="rounded-sm">
//             Cancel
//           </Button>
//           <Button type="button" onClick={handleSave} className="bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-36 rounded-sm">
//             Save Changes
//           </Button>
//         </DialogFooter>
//       </DialogContent>
//     </Dialog>
//   )
// }

const getRoleColor = (role: string) => {
    switch (role) {
        case "admin":
            return "bg-red-500/10 text-red-400 border-red-500/20"
        case "agent":
            return "bg-blue-500/10 text-blue-400 border-blue-500/20"
        default:
            return "bg-gray-500/10 text-gray-400 border-gray-500/20"
    }
}

const getInitials = (name: string) => {
    return name.split(" ").map(n => n[0]).join("").toUpperCase()
}

const createColumns = (
    setData: React.Dispatch<React.SetStateAction<StockModel[]>>,
    onDeleteClick: (model: StockModel) => void,
    router: ReturnType<typeof useRouter>
): ColumnDef<StockModel>[] => [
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
        header: "Nom",
        cell: ({ row }) => {
            const model = row.original
            return (
                <div className={`flex items-center gap-3 py-2 ${model.is_active ? '' : 'grayscale-100'}`}>
                    <span className="text-lg text-muted-foreground">{model.category_icon}</span>

                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{model.name}</span>
                        <span className="text-xs text-muted-foreground truncate">{model.brand} {model.model}</span>
                    </div>
                </div>
            )
        },
        enableHiding: false,
    },
    {
        id: "brand_model",
        header: "Marque/Modèle",
        cell: ({ row }) => (
            <span className="text-sm text-muted-foreground">{row.original.brand} {row.original.model}</span>
        ),
    },
    {
        accessorKey: "category_name",
        header: "Catégorie",
        filterFn: (row, columnId, filterValue) =>
            !filterValue || row.getValue<string>(columnId) === filterValue,
        cell: ({ row }) => (
            <span className="text-sm text-muted-foreground">{row.original.category_name}</span>
        ),
    },
    {
        id: "internal_ref",
        header: "Réf Interne",
        cell: ({ row }) => (
            <span className="text-sm text-muted-foreground font-mono">
                {String(row.original.specifications?.internal_ref || "—")}
            </span>
        ),
    },
    {
        accessorKey: "model_number",
        header: "Numéro de Modèle",
        cell: ({ row }) => (
            <span className="text-sm text-muted-foreground">{row.original.model_number || "—"}</span>
        ),
    },
    {
        accessorKey: "purchase_price",
        header: "Prix d'Achat",
        cell: ({ row }) => (
            <span className={`text-sm text-primary font-semibold ${row.original.is_active ? '' : 'grayscale-100'}`}>
                {
                    new Intl.NumberFormat("fr-FR", { style: "currency", currency: "mad" }).format(
                        row.original.purchase_price,
                    )
            }
            </span>
        ),
    },
    {
        accessorKey: "is_active",
        header: "Statut",
        cell: ({ row }) => (
            <div className="flex items-center gap-2">
                <div className={`h-2 w-2 rounded-full ${row.original.is_active ? 'bg-green-500' : 'bg-gray-500'}`} />
                <span className={`text-xs ${row.original.is_active ? 'text-green-500' : 'text-gray-500'}`}>
                    {row.original.is_active ? "Actif" : "Inactif"}
                </span>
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
            const model = row.original
            
            const handleToggleStatus = async () => {
                const loadingToast = toast.loading(model.is_active ? 'Désactivation du modèle...' : 'Activation du modèle...')
                
                try {
                    const result = await toggleStockModelStatus(model.id)
                    
                    if (result?.error) {
                        toast.error(result.error, { id: loadingToast })
                    } else {
                        toast.success(`Modèle ${model.is_active ? 'désactivé' : 'activé'} avec succès!`, { id: loadingToast })
                        // Optimistically update the local data
                        setData(prevData => 
                            prevData.map(item => 
                                item.id === model.id 
                                    ? { ...item, is_active: !item.is_active }
                                    : item
                            )
                        )
                        router.refresh()
                    }
                } catch (error) {
                    toast.error('Erreur lors du changement de statut', { id: loadingToast })
                }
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
                            <span className="sr-only">Ouvrir le menu</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem asChild>
                            <StockEditDialog model={model} onSuccess={() => window.location.reload()} />
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {model.is_active ? (
                            <DropdownMenuItem
                                className="text-orange-600 focus:text-orange-600"
                                onClick={(e) => {
                                    e.preventDefault()
                                    handleToggleStatus()
                                }}
                            >
                                <IconUserOff className="h-4 w-4 mr-2" />
                                Désactiver
                            </DropdownMenuItem>
                        ) : (
                            <DropdownMenuItem
                                className="text-green-600 focus:text-green-600"
                                onClick={(e) => {
                                    e.preventDefault()
                                    handleToggleStatus()
                                }}
                            >
                                <IconUserCheck className="h-4 w-4 mr-2" />
                                Activer
                            </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={(e) => {
                                e.preventDefault()
                                onDeleteClick(model)
                            }}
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

function DraggableRow({ row }: { row: Row<StockModel> }) {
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

export function StockDataTable({
    data: initialData,
    subsidiaries,
    readOnly = false,
}: {
    data: StockModel[]
    subsidiaries: string[]
    readOnly?: boolean
}) {
    const [models, setModels] = React.useState(() => initialData)
    const [rowSelection, setRowSelection] = React.useState({})
    const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
    const [sorting, setSorting] = React.useState<SortingState>([])
    const [search, setSearch] = React.useState("")
    const [selectedSubsidiary, setSelectedSubsidiary] = React.useState("all")
    const [pagination, setPagination] = React.useState({
        pageIndex: 0,
        pageSize: 10,
    })
    const [categories, setCategories] = React.useState<Array<{ id: string; name: string; icon?: string }>>([])
    const [isLoadingCategories, setIsLoadingCategories] = React.useState(false)
    const [showInactive, setShowInactive] = React.useState(false)
    const [showDeleteDialog, setShowDeleteDialog] = React.useState(false)
    const [selectedModelForDelete, setSelectedModelForDelete] = React.useState<StockModel | null>(null)
    const [assignmentsForDelete, setAssignmentsForDelete] = React.useState<Array<{
        id: string
        serial_number: string | null
        status: string
        assigned_date: string | null
        full_name: string
        email: string
    }>>([])
    const [isLoadingAssignments, setIsLoadingAssignments] = React.useState(false)
    const [isDeleting, setIsDeleting] = React.useState(false)
    const [deletingAssignmentId, setDeletingAssignmentId] = React.useState<string | null>(null)
    const router = useRouter()

    const sortableId = React.useId()
    const sensors = useSensors(
        useSensor(MouseSensor, {}),
        useSensor(TouchSensor, {}),
        useSensor(KeyboardSensor, {})
    )

    React.useEffect(() => {
        let mounted = true
        const load = async () => {
            try {
                setIsLoadingCategories(true)
                const cats = await getStockCategories()
                if (mounted && Array.isArray(cats)) {
                    setCategories(cats.map((category) => ({ id: category.id, name: category.name, icon: category.icon })))
                }
            } catch (e) {
                // no-op
            } finally {
                setIsLoadingCategories(false)
            }
        }
        load()
        return () => { mounted = false }
    }, [])

    const visibleModels = React.useMemo(
        () => (showInactive ? models : models.filter(model => model.is_active))
            .filter(model =>
                selectedSubsidiary === "all" ||
                model.subsidiaries?.includes(selectedSubsidiary)
            )
            .filter(model => matchesStockModelSearch(model, search)),
        [models, search, selectedSubsidiary, showInactive]
    )

    const dataIds = React.useMemo<UniqueIdentifier[]>(
        () => visibleModels?.map(({ id }) => id) || [],
        [visibleModels]
    )

    const handleDeleteClick = React.useCallback(async (model: StockModel) => {
        setSelectedModelForDelete(model)
        setIsLoadingAssignments(true)
        setShowDeleteDialog(true)
        
        try {
            const assignments = await getAssignmentsForStockModel(model.id)
            setAssignmentsForDelete(assignments)
        } catch (error) {
            console.error('Error loading assignments:', error)
            setAssignmentsForDelete([])
        } finally {
            setIsLoadingAssignments(false)
        }
    }, [])

    const handleDeleteAssignment = React.useCallback(async (assignmentId: string) => {
        setDeletingAssignmentId(assignmentId)
        const loadingToast = toast.loading('Suppression de l\'attribution...')
        
        try {
            const result = await deleteStockAssignment(assignmentId)
            
            if (result?.error) {
                toast.error(result.error, { id: loadingToast })
            } else {
                toast.success('Attribution supprimée avec succès!', { id: loadingToast })
                // Remove from local assignments list
                setAssignmentsForDelete(prev => prev.filter(a => a.id !== assignmentId))
                // Refresh assignments list
                if (selectedModelForDelete) {
                    const assignments = await getAssignmentsForStockModel(selectedModelForDelete.id)
                    setAssignmentsForDelete(assignments)
                    try {
                        const refreshedModels = await getStockModels()
                        const refreshedModel = refreshedModels.find(model => model.id === selectedModelForDelete.id)
                        if (refreshedModel) {
                            setModels(current => current.map(model =>
                                model.id === refreshedModel.id
                                    ? { ...model, subsidiaries: refreshedModel.subsidiaries, assignment_identifiers: refreshedModel.assignment_identifiers }
                                    : model
                            ))
                        }
                    } catch (error) {
                        console.error('Error refreshing model search data:', error)
                        toast.error("Impossible d'actualiser les données de recherche. Rechargez la page.")
                    }
                }
            }
        } catch (error) {
            console.error('Error deleting assignment:', error)
            toast.error('Erreur lors de la suppression de l\'attribution', { id: loadingToast })
        } finally {
            setDeletingAssignmentId(null)
        }
    }, [selectedModelForDelete])

    const handleDeleteModel = React.useCallback(async () => {
        if (!selectedModelForDelete) return

        setIsDeleting(true)
        try {
            const result = await deleteStockModel(selectedModelForDelete.id)
            
            if (result?.error) {
                toast.error(result.error)
            } else {
                toast.success("Modèle supprimé avec succès")
                // Remove from local data
                setModels(prevData => prevData.filter(item => item.id !== selectedModelForDelete.id))
                setShowDeleteDialog(false)
                setSelectedModelForDelete(null)
                setAssignmentsForDelete([])
                router.refresh()
            }
        } catch (error) {
            console.error('Error deleting model:', error)
            toast.error("Échec de la suppression du modèle")
        } finally {
            setIsDeleting(false)
        }
    }, [selectedModelForDelete, router])

    const columns = React.useMemo(() => {
        const cols = createColumns(setModels, handleDeleteClick, router)
        return readOnly ? cols.filter(col => col.id !== 'actions') : cols
    }, [handleDeleteClick, readOnly, router])

    const table = useReactTable({
        data: visibleModels,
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

    function handleDragEnd(event: DragEndEvent) {
        const { active, over } = event
        if (active && over && active.id !== over.id) {
            setModels((currentModels) => {
                const currentIds = currentModels.map(({ id }) => id)
                const oldIndex = currentIds.indexOf(active.id as string)
                const newIndex = currentIds.indexOf(over.id as string)
                if (oldIndex === -1 || newIndex === -1) {
                    return currentModels
                }
                return arrayMove(currentModels, oldIndex, newIndex)
            })
        }
    }

    return (
        <div className="w-full space-y-4 ">
            {/* Header Controls */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:flex-row lg:items-center">
                <div className="flex w-full flex-wrap items-center gap-3">
                    <Input
                        placeholder="Nom, marque, série, caractéristiques..."
                        aria-label="Rechercher un modèle"
                        value={search}
                        onChange={(event) => {
                            setSearch(event.target.value)
                            setPagination((current) => ({ ...current, pageIndex: 0 }))
                        }}
                        className="max-w-sm h-9"
                    />
                    <Select defaultValue="all" onValueChange={(value) => {
                        const col = table.getColumn("category_name")
                        if (!col) return
                        if (value === "all") {
                            col.setFilterValue("")
                        } else {
                            col.setFilterValue(value)
                        }
                    }}>
                        <SelectTrigger className="w-40 h-9">
                            <SelectValue placeholder="Toutes les Catégories" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Toutes les Catégories</SelectItem>
                            {categories.map((cat) => (
                                <SelectItem key={cat.id} value={cat.name}>
                                    <span className="flex items-center gap-2">
                                        <span className="text-sm">{cat.icon || "📦"}</span>
                                        {cat.name}
                                    </span>
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select
                        value={selectedSubsidiary}
                        onValueChange={(value) => {
                            setSelectedSubsidiary(value)
                            setPagination((current) => ({ ...current, pageIndex: 0 }))
                        }}
                    >
                        <SelectTrigger className="w-40 h-9">
                            <SelectValue placeholder="Toutes les filiales" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Toutes les filiales</SelectItem>
                            {subsidiaries.map((subsidiary) => (
                                <SelectItem key={subsidiary} value={subsidiary}>
                                    {subsidiary}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <div className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5">
                        <Switch id="toggle-inactive" checked={showInactive} onCheckedChange={setShowInactive} />
                        <Label htmlFor="toggle-inactive" className="text-sm text-muted-foreground">
                            Afficher les modèles désactivés
                        </Label>
                    </div>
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
                    {!readOnly && <StockCreateDialog />}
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
                                        colSpan={columns.length}
                                        className={STOCK_TABLE_EMPTY}
                                    >
                                        Aucun modèle trouvé.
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
                    {table.getFilteredRowModel().rows.length} modèle(s) sélectionné(s).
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

            {/* Delete Confirmation Dialog */}
            {selectedModelForDelete && (
                <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                    <DialogContent showCloseButton={false} className="max-w-md">
                        <DialogHeader>
                            <DialogTitle className="text-red-600 flex items-center gap-2">
                                <Trash2 className="h-5 w-5" />
                                Supprimer le modèle
                            </DialogTitle>
                            <DialogDescription asChild>
                                <div className="space-y-3 pt-2">
                                    <p className="text-gray-700">
                                        Cette action est <span className="font-semibold text-red-600">irréversible</span>. 
                                        Le modèle sera définitivement supprimé.
                                    </p>
                                    <div className="bg-gray-50 p-3 rounded-md border">
                                        <div className="text-sm text-gray-600 space-y-1">
                                            <div className="block"><strong>Nom :</strong> <span className="font-mono text-red-600">{selectedModelForDelete.name}</span></div>
                                            <div className="block"><strong>Marque/Modèle :</strong> {selectedModelForDelete.brand} {selectedModelForDelete.model}</div>
                                            <div className="block"><strong>Catégorie :</strong> {selectedModelForDelete.category_name}</div>
                                        </div>
                                    </div>
                                    
                                    {isLoadingAssignments ? (
                                        <div className="flex items-center justify-center py-4">
                                            <Loader className="h-4 w-4 animate-spin mr-2" />
                                            <span className="text-sm text-gray-600">Chargement des attributions...</span>
                                        </div>
                                    ) : assignmentsForDelete.length > 0 ? (
                                        <div className="bg-red-50 border border-red-200 p-3 rounded-md">
                                            <p className="text-sm font-semibold text-red-800 mb-2">
                                                ⚠️ Ce modèle a {assignmentsForDelete.length} attribution(s) active(s) :
                                            </p>
                                            <div className="max-h-48 overflow-y-auto space-y-2">
                                                {assignmentsForDelete.map((assignment) => (
                                                    <div key={assignment.id} className="bg-white p-2 rounded border border-red-200 text-xs flex items-start justify-between gap-2">
                                                        <div className="flex-1 min-w-0">
                                                            <div className="font-medium text-gray-900">{assignment.full_name}</div>
                                                            <div className="text-gray-600">
                                                                {assignment.serial_number && <span>N° Série: {assignment.serial_number} • </span>}
                                                                Statut: <span className="font-semibold">{assignment.status}</span>
                                                                {assignment.assigned_date && (
                                                                    <> • Date: {new Date(assignment.assigned_date).toLocaleDateString('fr-FR')}</>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => handleDeleteAssignment(assignment.id)}
                                                            disabled={deletingAssignmentId === assignment.id}
                                                            className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 flex-shrink-0"
                                                        >
                                                            {deletingAssignmentId === assignment.id ? (
                                                                <Loader className="h-3 w-3 animate-spin" />
                                                            ) : (
                                                                <Trash2 className="h-3 w-3" />
                                                            )}
                                                        </Button>
                                                    </div>
                                                ))}
                                            </div>
                                            <p className="text-sm text-red-700 mt-2 font-medium">
                                                Supprimez les attributions ci-dessus pour pouvoir supprimer ce modèle.
                                            </p>
                                        </div>
                                    ) : (
                                        <p className="text-sm text-gray-600">
                                            Ce modèle n&apos;a aucune attribution active. La suppression peut être effectuée.
                                        </p>
                                    )}
                                </div>
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="gap-2">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setShowDeleteDialog(false)
                                    setSelectedModelForDelete(null)
                                    setAssignmentsForDelete([])
                                }}
                                disabled={isDeleting || isLoadingAssignments}
                                className="bg-white"
                            >
                                Annuler
                            </Button>
                            <Button
                                onClick={handleDeleteModel}
                                disabled={isDeleting || isLoadingAssignments || assignmentsForDelete.length > 0}
                                className="bg-red-600 hover:bg-red-700 text-white"
                            >
                                {isDeleting ? (
                                    <>
                                        <Loader className="h-4 w-4 animate-spin mr-2" />
                                        Suppression...
                                    </>
                                ) : (
                                    <>
                                        <Trash2 className="h-4 w-4 mr-2" />
                                        Supprimer définitivement
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
        </div>
    )
}

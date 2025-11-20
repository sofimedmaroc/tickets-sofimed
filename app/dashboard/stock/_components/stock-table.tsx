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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { StockCreateDialog } from "./stock-create-dialog"
import { StockEditDialog } from "./stock-edit-dialog"
import { deleteStockModel, toggleStockModelStatus } from "../_actions"
import { getStockCategories } from "../_actions"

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
    specifications?: any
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
    setData: React.Dispatch<React.SetStateAction<StockModel[]>>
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
        accessorKey: "brand",
        header: "Marque",
        cell: ({ row }) => (
            <span className="text-sm text-muted-foreground">{row.original.brand}</span>
        ),
    },
    {
        accessorKey: "model",
        header: "Modèle",
        cell: ({ row }) => (
            <span className="text-sm text-muted-foreground">{row.original.model}</span>
        ),
    },
    {
        accessorKey: "category_name",
        header: "Catégorie",
        cell: ({ row }) => (
            <span className="text-sm text-muted-foreground">{row.original.category_name}</span>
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
            const router = useRouter()
            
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
                            onClick={async () => {
                                if (!confirm(`Êtes-vous sûr de vouloir supprimer le modèle "${model.name}" ?`)) {
                                    return
                                }
                                
                                try {
                                    const result = await deleteStockModel(model.id)
                                    
                                    if (result?.error) {
                                        toast.error(result.error)
                                    } else {
                                        toast.success("Modèle supprimé avec succès")
                                        window.location.reload()
                                    }
                                } catch (error) {
                                    toast.error("Échec de la suppression du modèle")
                                }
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
            className="relative z-0 data-[dragging=true]:z-10 data-[dragging=true]:opacity-80 hover:bg-muted/50 border-gray-400/50"
            style={{
                transform: CSS.Transform.toString(transform),
                transition: transition,
            }}
        >
            {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} className="px-4 py-3">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
            ))}
        </TableRow>
    )
}

export function StockDataTable({
    data: initialData,
}: {
    data: StockModel[]
}) {
    const [models, setModels] = React.useState(() => initialData)
    const [rowSelection, setRowSelection] = React.useState({})
    const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
    const [sorting, setSorting] = React.useState<SortingState>([])
    const [pagination, setPagination] = React.useState({
        pageIndex: 0,
        pageSize: 10,
    })
    const [categories, setCategories] = React.useState<Array<{ id: string; name: string; icon?: string }>>([])
    const [isLoadingCategories, setIsLoadingCategories] = React.useState(false)
    const [showInactive, setShowInactive] = React.useState(false)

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
                    setCategories(cats.map((c: any) => ({ id: c.id, name: c.name, icon: c.icon })))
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
        () => (showInactive ? models : models.filter(model => model.is_active)),
        [models, showInactive]
    )

    const dataIds = React.useMemo<UniqueIdentifier[]>(
        () => visibleModels?.map(({ id }) => id) || [],
        [visibleModels]
    )

    const columns = React.useMemo(() => createColumns(setModels), [])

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
            <div className="flex items-center justify-between gap-4">
                <div className="flex w-full items-center gap-3">
                    <Input
                        placeholder="Filtrer les modèles..."
                        value={(table.getColumn("model")?.getFilterValue() as string) ?? ""}
                        onChange={(event) =>
                            table.getColumn("model")?.setFilterValue(event.target.value)
                        }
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
                    <StockCreateDialog />
                </div>
            </div>

            {/* Table */}
            <div className="border border-gray-400/50 rounded-lg overflow-hidden bg-sidebar">
                <DndContext
                    collisionDetection={closestCenter}
                    modifiers={[restrictToVerticalAxis]}
                    onDragEnd={handleDragEnd}
                    sensors={sensors}
                    id={sortableId}
                >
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
                                        className="h-24 text-center text-muted-foreground"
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
            <div className="flex items-center justify-between">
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
        </div>
    )
} 
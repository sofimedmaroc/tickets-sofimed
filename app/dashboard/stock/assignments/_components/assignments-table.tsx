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
import { toast } from "react-hot-toast"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader, Trash2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
    STOCK_TABLE_CELL,
    STOCK_TABLE_CONTAINER,
    STOCK_TABLE_EMPTY,
    STOCK_TABLE_FOOTER,
    STOCK_TABLE_HEADER,
    STOCK_TABLE_HEADER_CELL,
    STOCK_TABLE_ROW,
} from "../../_components/table-styles"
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
    IconFileDownload,
} from "@tabler/icons-react"
import { AssignmentCreateDialog } from "./assignment-create-dialog"
import { AssignmentModifyDialog } from "./assignment-modify-dialog"
import { AssignmentDetailsDialog } from "./assignment-details-dialog"
import EquipmentReportForm from "./equipment-report-form"
import { CategoryFilterDemo } from "./category-filter-demo"
import { getSubsidiaryLogo, archiveStockAssignment, unarchiveStockAssignment, deleteStockAssignment } from "../_actions"
import { getDispositionTemplateForSubsidiary, prepareDispositionData } from "./disposition-utils"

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
  model: string
  model_number: string
  brand: string
  category_name: string
  category_id?: string | null
  category_icon: string
  full_name: string
  email: string
  user_avatar: string
  user_role: string
}

const createColumns = (
    setSelectedAssignment: (assignment: StockAssignment | null) => void,
    setModifyDialogOpen: (open: boolean) => void,
    setSelectedAssignmentForDetails: (assignment: StockAssignment | null) => void,
    setDetailsDialogOpen: (open: boolean) => void,
    setData: React.Dispatch<React.SetStateAction<StockAssignment[]>>,
    isAdmin: boolean,
    setSelectedAssignmentForDelete: (assignment: StockAssignment | null) => void,
    setShowDeleteDialog: (open: boolean) => void
): ColumnDef<StockAssignment>[] => [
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
        accessorKey: "model",
        header: "Équipement",
        cell: ({ row }) => {
            const assignment = row.original
            return (
                <div className="flex items-center gap-3 py-2">
                    <span className="text-lg text-muted-foreground">{assignment.category_icon}</span>
                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{assignment.model}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.brand}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.model_number}</span>
                    </div>
                </div>
            )
        },
        enableHiding: false,
    },
    {
        accessorKey: "full_name",
        header: "Utilisateur",
        cell: ({ row }) => {
            const assignment = row.original
            return (
                <div className="flex items-center gap-3 py-2">
                    {/* <Avatar className="h-8 w-8">
                        <AvatarImage src={assignment.user_avatar} alt={assignment.full_name} />
                        <AvatarFallback>
                            {assignment.full_name.split(' ').map(n => n[0]).join('').toUpperCase()}
                        </AvatarFallback>
                    </Avatar> */}
                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{assignment.full_name}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.email}</span>
                        <span className="text-xs text-muted-foreground truncate">{assignment.user_role}</span>
                    </div>
                </div>
            )
        },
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
    accessorKey: "department",
    header: "Département",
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
    header: "Statut",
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
          case 'archived':
            return 'bg-gray-100 text-gray-800 border-gray-200'
          default:
            return 'bg-gray-100 text-gray-800 border-gray-200'
        }
      }
      
      const getStatusLabel = (status: string) => {
        switch (status) {
          case 'assigned':
            return 'Attribué'
          case 'maintenance':
            return 'Maintenance'
          case 'returned':
            return 'Retourné'
          case 'lost':
            return 'Perdu'
          case 'stolen':
            return 'Volé'
          case 'archived':
            return 'Archivé'
          default:
            return 'Attribué'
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
    accessorKey: "condition",
    header: "État",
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
      
      const getConditionLabel = (condition: string) => {
        switch (condition) {
          case 'new':
            return 'Neuf'
          case 'excellent':
            return 'Excellent'
          case 'good':
            return 'Bon'
          case 'fair':
            return 'Correct'
          case 'poor':
            return 'Mauvais'
          case 'broken':
            return 'Cassé'
          default:
            return 'Bon'
        }
      }
      
      return (
        <Badge variant="outline" className={getConditionColor(condition)}>
          {getConditionLabel(condition)}
        </Badge>
      )
    },
  },
  {
    accessorKey: "assigned_date",
    header: "Date d'Attribution",
    cell: ({ row }) => {
      const date = new Date(row.getValue("assigned_date"))
      const formattedDate = date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      })
      const weekday = date.toLocaleDateString('fr-FR', { weekday: 'short' })
      
      return (
        <div className="flex flex-col">
          <div className="font-medium">{formattedDate}</div>
          <div className="text-sm text-muted-foreground">{weekday}</div>
        </div>
      )
    },
  },
    {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
            const assignment = row.original
            
            const handleDownloadDisposition = async () => {
                const loadingToast = toast.loading('Génération du PDF de disposition...')
                console.log("downloading disposition")
                try {
                    // Fetch subsidiary logo
                    let subsidiaryLogo = ''
                    try {
                        subsidiaryLogo = await getSubsidiaryLogo(assignment.subsidiary)
                    } catch (error) {
                        console.error('Error fetching subsidiary logo:', error)
                    }

                    const templateName = getDispositionTemplateForSubsidiary(assignment.subsidiary)
                    console.log(`Selected disposition template for ${assignment.subsidiary}: ${templateName}`)
                    
                    // Prepare data for the disposition template
                    const dispositionData = prepareDispositionData(
                        assignment.full_name,
                        assignment.department,
                        assignment.subsidiary,
                        assignment.model,
                        assignment.brand,
                        assignment.serial_number || assignment.imei_1 || '',
                        assignment.assigned_date,
                        subsidiaryLogo
                    )

                    console.log('Sending disposition data to template:', dispositionData)
                    
                    const response = await fetch('/api/templates/process', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            templateName: templateName,
                            data: dispositionData,
                            outputFormat: 'pdf',
                            uploadToSupabase: true,
                            username: assignment.full_name,
                            equipmentName: assignment.model
                        }),
                    })

                    if (!response.ok) {
                        const errorData = await response.json()
                        console.error('Disposition template processing error:', errorData)
                        throw new Error(`Failed to generate disposition PDF: ${errorData.error || 'Unknown error'}`)
                    }

                    const result = await response.json()
                    console.log('Disposition template processing result:', result)
                    
                    if (result.files?.pdf) {
                        // Download the generated PDF
                        window.open(`/api/templates/download/${result.files.pdf.filename}`)
                        toast.success('Disposition PDF généré avec succès!', { id: loadingToast })
                    } else {
                        throw new Error('Disposition PDF generation failed')
                    }
                    
                } catch (error) {
                    console.error('Error generating disposition PDF:', error)
                    const errorMessage = error instanceof Error ? error.message : 'Erreur lors de la génération du PDF de disposition'
                    toast.error(errorMessage, { id: loadingToast })
                }
            }

            const handleArchiveAssignment = async () => {
                try {
                    const reason = prompt('Raison de l\'archivage (optionnel):')
                    const result = await archiveStockAssignment(assignment.id, reason || undefined)
                    
                    if (result?.success) {
                        toast.success('Attribution archivée avec succès!')
                        // Optimistically update the local data
                        setData(prevData => 
                            prevData.map(item => 
                                item.id === assignment.id 
                                    ? { ...item, status: 'archived' }
                                    : item
                            )
                        )
                    } else {
                        toast.error(result?.error || 'Erreur lors de l\'archivage')
                    }
                } catch (error) {
                    console.error('Error archiving assignment:', error)
                    toast.error('Erreur lors de l\'archivage de l\'attribution')
                }
            }

            const handleUnarchiveAssignment = async () => {
                try {
                    const result = await unarchiveStockAssignment(assignment.id)
                    
                    if (result?.success) {
                        toast.success('Attribution désarchivée avec succès!')
                        // Optimistically update the local data
                        setData(prevData => 
                            prevData.map(item => 
                                item.id === assignment.id 
                                    ? { ...item, status: 'assigned' }
                                    : item
                            )
                        )
                    } else {
                        toast.error(result?.error || 'Erreur lors du désarchivage')
                    }
                } catch (error) {
                    console.error('Error unarchiving assignment:', error)
                    toast.error('Erreur lors du désarchivage de l\'attribution')
                }
            }

            const handleDeleteClick = () => {
                setSelectedAssignmentForDelete(assignment)
                setShowDeleteDialog(true)
            }

            const handleModifyAssignment = () => {
                setSelectedAssignment(assignment)
                setModifyDialogOpen(true)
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
                            onClick={() => {
                                setSelectedAssignmentForDetails(assignment)
                                setDetailsDialogOpen(true)
                            }}
                            className="flex items-center gap-2 cursor-pointer"
                        >
                            <IconEye className="h-4 w-4" />
                            <span>Voir les Détails</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                            onClick={handleModifyAssignment}
                            className="flex items-center gap-2 cursor-pointer text-blue-600 focus:text-blue-600 focus:bg-blue-50"
                        >
                            <IconEdit className="h-4 w-4" />
                            <span>Modifier l&apos;Attribution</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {assignment.status !== 'archived' ? (
                            <DropdownMenuItem
                                onClick={handleArchiveAssignment}
                                className="flex items-center gap-2 cursor-pointer text-orange-600 focus:text-orange-600 focus:bg-orange-50"
                            >
                                <IconTrash className="h-4 w-4" />
                                <span>Archiver</span>
                            </DropdownMenuItem>
                        ) : (
                            <DropdownMenuItem
                                onClick={handleUnarchiveAssignment}
                                className="flex items-center gap-2 cursor-pointer text-green-600 focus:text-green-600 focus:bg-green-50"
                            >
                                <IconEdit className="h-4 w-4" />
                                <span>Désarchiver</span>
                            </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            onClick={handleDownloadDisposition}
                            className="flex items-center gap-2 cursor-pointer text-blue-600 focus:text-blue-600 focus:bg-blue-50"
                        >
                            <IconFileDownload className="h-4 w-4" />
                            <span>Télécharger Disposition</span>
                        </DropdownMenuItem>
                        {isAdmin && (
                            <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    onClick={handleDeleteClick}
                                    className="flex items-center gap-2 cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50"
                                >
                                    <IconTrash className="h-4 w-4" />
                                    <span>Supprimer</span>
                                </DropdownMenuItem>
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            )
        },
    },
]

export function AssignmentsDataTable({ 
  data: initialData, 
  initialCategoryId,
  userRole 
}: { 
  data: StockAssignment[]
  initialCategoryId?: string
  userRole?: string | null
}) {
    const isAdmin = userRole === 'admin'
    const [data, setData] = React.useState(() => initialData)
    const [rowSelection, setRowSelection] = React.useState({})
    const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
    const [sorting, setSorting] = React.useState<SortingState>([
        { id: 'full_name', desc: false }
    ])
    const [pagination, setPagination] = React.useState({
        pageIndex: 0,
        pageSize: 10,
    })
    const [selectedCategory, setSelectedCategory] = React.useState<{ id: string | null, name: string | null } | null>(null)
    const [globalFilter, setGlobalFilter] = React.useState("")
    const [categories, setCategories] = React.useState<Array<{ id: string; name: string; icon?: string | null }>>([])
    const [statusFilter, setStatusFilter] = React.useState("all")
    const [modifyDialogOpen, setModifyDialogOpen] = React.useState(false)
    const [detailsDialogOpen, setDetailsDialogOpen] = React.useState(false)
    const [selectedAssignment, setSelectedAssignment] = React.useState<StockAssignment | null>(null)
    const [selectedAssignmentForDetails, setSelectedAssignmentForDetails] = React.useState<StockAssignment | null>(null)
    const [showDeleteDialog, setShowDeleteDialog] = React.useState(false)
    const [selectedAssignmentForDelete, setSelectedAssignmentForDelete] = React.useState<StockAssignment | null>(null)
    const [isDeleting, setIsDeleting] = React.useState(false)
    const router = useRouter()
    const searchParams = useSearchParams()

    // Handle category change with URL update
    const handleCategoryChange = React.useCallback((category: { id: string | null, name: string | null } | null) => {
        setSelectedCategory(category)
        
        // Update URL params
        const params = new URLSearchParams(searchParams.toString())
        if (category?.id) {
            params.set('category', category.id)
        } else {
            params.delete('category')
        }
        
        const newUrl = params.toString() ? `?${params.toString()}` : ''
        router.replace(`/dashboard/stock/assignments${newUrl}`, { scroll: false })
    }, [router, searchParams])

    // Initialize category from URL param
    React.useEffect(() => {
        if (initialCategoryId && categories.length > 0) {
            const category = categories.find(cat => cat.id === initialCategoryId)
            if (category) {
                setSelectedCategory({ id: category.id, name: category.name })
            }
        }
    }, [initialCategoryId, categories])

    // Load categories for filter
    React.useEffect(() => {
        async function loadCategories() {
            try {
                const { getStockCategories } = await import('../../_actions')
                const cats = await getStockCategories()
                setCategories(cats)
            } catch (error) {
                console.error("Failed to load categories:", error)
            }
        }
        loadCategories()
    }, [])

    // Data already enriched with category fields by the server/page

    // Filter data based on selected category, global filter, and status filter
    const filteredData = React.useMemo(() => {
        let filtered = data

        // Always exclude archived items (they have their own page)
        filtered = filtered.filter(item => item.status !== 'archived')

        // Apply category filter
        if (selectedCategory?.id || selectedCategory?.name) {
            filtered = filtered.filter(item => {
                if (selectedCategory?.id && item.category_id) {
                    return String(item.category_id) === String(selectedCategory.id)
                }
                if (selectedCategory?.name && item.category_name) {
                    return String(item.category_name) === String(selectedCategory.name)
                }
                return false
            })
        }

        // Apply status filter
        if (statusFilter !== "all") {
            filtered = filtered.filter(item => item.status === statusFilter)
        }

        // Apply global filter
        if (globalFilter) {
            const searchTerm = globalFilter.toLowerCase()
            filtered = filtered.filter(item => {
                return (
                    item.model?.toLowerCase().includes(searchTerm) ||
                    item.brand?.toLowerCase().includes(searchTerm) ||
                    item.model_number?.toLowerCase().includes(searchTerm) ||
                    item.full_name?.toLowerCase().includes(searchTerm) ||
                    item.email?.toLowerCase().includes(searchTerm) ||
                    item.serial_number?.toLowerCase().includes(searchTerm) ||
                    item.imei_1?.toLowerCase().includes(searchTerm) ||
                    item.ip_address?.toLowerCase().includes(searchTerm) ||
                    item.department?.toLowerCase().includes(searchTerm) ||
                    item.subsidiary?.toLowerCase().includes(searchTerm) ||
                    item.assignment_number?.toLowerCase().includes(searchTerm)
                )
            })
        }

        return filtered
    }, [data, selectedCategory, globalFilter, statusFilter])

    const handleDeleteAssignment = async () => {
        if (!selectedAssignmentForDelete) return

        setIsDeleting(true)
        try {
            const result = await deleteStockAssignment(selectedAssignmentForDelete.id)
            
            if (result?.success) {
                toast.success('Attribution supprimée avec succès!')
                // Remove from local data
                setData(prevData => prevData.filter(item => item.id !== selectedAssignmentForDelete.id))
                setShowDeleteDialog(false)
                setSelectedAssignmentForDelete(null)
            } else {
                toast.error(result?.error || 'Erreur lors de la suppression')
            }
        } catch (error) {
            console.error('Error deleting assignment:', error)
            toast.error('Erreur lors de la suppression de l\'attribution')
        } finally {
            setIsDeleting(false)
        }
    }

    const tableColumns = React.useMemo(() => {
        const cols = createColumns(setSelectedAssignment, setModifyDialogOpen, setSelectedAssignmentForDetails, setDetailsDialogOpen, setData, isAdmin, setSelectedAssignmentForDelete, setShowDeleteDialog)
        return isAdmin ? cols : cols.filter(col => col.id !== 'actions')
    }, [isAdmin])

    const table = useReactTable({
        data: filteredData,
        columns: tableColumns,
        state: {
            sorting,
            columnVisibility,
            rowSelection,
            columnFilters,
            pagination,
            globalFilter,
        },
        getRowId: (row) => row.id,
        enableRowSelection: true,
        onRowSelectionChange: setRowSelection,
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        onColumnVisibilityChange: setColumnVisibility,
        onPaginationChange: setPagination,
        onGlobalFilterChange: setGlobalFilter,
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
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:flex-row lg:items-center">
                <div className="flex items-center space-x-2">
                    <Input
                        placeholder="Rechercher équipements, utilisateurs, numéros de série..."
                        value={globalFilter}
                        onChange={(event) => setGlobalFilter(event.target.value)}
                        className="max-w-sm h-9"
                    />
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-40 h-9">
                            <SelectValue placeholder="Tous les Statuts" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Tous les Statuts</SelectItem>
                            <SelectItem value="assigned">Attribué</SelectItem>
                            <SelectItem value="maintenance">Maintenance</SelectItem>
                            <SelectItem value="returned">Retourné</SelectItem>
                            <SelectItem value="lost">Perdu</SelectItem>
                            <SelectItem value="stolen">Volé</SelectItem>
                        </SelectContent>
                    </Select>
                    <CategoryFilterDemo 
                        selectedCategoryId={selectedCategory?.id || undefined}
                        onCategoryChange={handleCategoryChange}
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
                    {isAdmin && <EquipmentReportForm />}
                    {isAdmin && <AssignmentCreateDialog />}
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
                                    colSpan={tableColumns.length}
                                    className={STOCK_TABLE_EMPTY}
                                >
                                    Aucune attribution trouvée.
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
                    {table.getFilteredRowModel().rows.length} attribution(s) sélectionnée(s).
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
            
            {/* Modify Assignment Dialog */}
            <AssignmentModifyDialog
                assignment={selectedAssignment}
                isOpen={modifyDialogOpen}
                onClose={() => {
                    setModifyDialogOpen(false)
                    setSelectedAssignment(null)
                }}
                onSuccess={(updatedAssignment) => {
                    // Optimistically update the local data
                    setData(prevData => 
                        prevData.map(item => 
                            item.id === updatedAssignment.id 
                                ? { ...item, ...updatedAssignment }
                                : item
                        )
                    )
                }}
            />
            
            {/* Assignment Details Dialog */}
            <AssignmentDetailsDialog
                assignment={selectedAssignmentForDetails}
                isOpen={detailsDialogOpen}
                onClose={() => {
                    setDetailsDialogOpen(false)
                    setSelectedAssignmentForDetails(null)
                }}
            />

            {/* Delete Confirmation Dialog */}
            {isAdmin && selectedAssignmentForDelete && (
                <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                    <DialogContent showCloseButton={false} className="max-w-md">
                        <DialogHeader>
                            <DialogTitle className="text-red-600 flex items-center gap-2">
                                <Trash2 className="h-5 w-5" />
                                Supprimer l&apos;attribution
                            </DialogTitle>
                            <DialogDescription asChild>
                                <div className="space-y-3 pt-2">
                                    <p className="text-gray-700">Cette action est <span className="font-semibold text-red-600">irréversible</span>. L&apos;attribution sera définitivement supprimée.</p>
                                    <div className="bg-gray-50 p-3 rounded-md border">
                                        <div className="text-sm text-gray-600 space-y-1">
                                            <div className="block"><strong>Équipement :</strong> <span className="font-mono text-red-600">{selectedAssignmentForDelete.model} {selectedAssignmentForDelete.brand}</span></div>
                                            <div className="block"><strong>Utilisateur :</strong> {selectedAssignmentForDelete.full_name}</div>
                                            <div className="block"><strong>Numéro de série :</strong> {selectedAssignmentForDelete.serial_number || 'N/A'}</div>
                                            <div className="block"><strong>Statut :</strong> <span className="font-semibold">{selectedAssignmentForDelete.status}</span></div>
                                            <div className="block"><strong>Date d&apos;attribution :</strong> {selectedAssignmentForDelete.assigned_date ? new Date(selectedAssignmentForDelete.assigned_date).toLocaleDateString('fr-FR') : 'N/A'}</div>
                                        </div>
                                    </div>
                                </div>
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="gap-2">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setShowDeleteDialog(false)
                                    setSelectedAssignmentForDelete(null)
                                }}
                                disabled={isDeleting}
                                className="bg-white"
                            >
                                Annuler
                            </Button>
                            <Button
                                onClick={handleDeleteAssignment}
                                disabled={isDeleting}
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

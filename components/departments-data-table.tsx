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
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { DepartmentCreateDialog } from "@/components/department-create-dialog"
import { updateDepartment, deleteDepartment, getUsersForDepartment } from "@/app/dashboard/departments/_actions"
import { Trash2, Loader } from "lucide-react"

// Department type definition
export interface Department {
  id: string
  name: string
  created_at: string
  updated_at: string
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
      className="text-muted-foreground size-7 hover:bg-transparent"
    >
      <IconGripVertical className="text-muted-foreground size-3" />
      <span className="sr-only">Drag to reorder</span>
    </Button>
  )
}

// Department Edit Modal Component
function DepartmentEditModal({ department, onSave }: { department: Department; onSave: (dept: Department) => void }) {
  const [open, setOpen] = React.useState(false)
  const [formData, setFormData] = React.useState(department)
  const [isLoading, setIsLoading] = React.useState(false)
  const router = useRouter()

  const handleSave = async () => {
    if (isLoading) return
    
    setIsLoading(true)
    const loadingToast = toast.loading("Mise à jour du département...")
    
    try {
      const formDataToSubmit = new FormData()
      formDataToSubmit.append("name", formData.name)
      
      const result = await updateDepartment(department.id, formDataToSubmit)
      
      if (result?.error) {
        toast.error(result.error, { id: loadingToast })
      } else {
        toast.success("Département mis à jour avec succès", { id: loadingToast })
        setOpen(false)
        onSave({ ...department, ...formData })
        router.refresh()
      }
    } catch (error) {
      console.error('Error updating department:', error)
      toast.error("Échec de la mise à jour du département", { id: loadingToast })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs w-full flex items-center justify-start">
          <IconEdit className="h-3 w-3 mr-1" />
          Modifier
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Modifier le Département</DialogTitle>
          <DialogDescription>
            Mettre à jour les informations du département.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="space-y-2">
            <Label htmlFor="name">Nom du Département *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              className="border-gray-400 rounded-sm"
            />
          </div>
        </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isLoading} className="rounded-sm">
              Annuler
            </Button>
            <Button type="button" onClick={handleSave} disabled={isLoading} className="bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-36 rounded-sm disabled:opacity-50">
              {isLoading ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const createColumns = (
  setData: React.Dispatch<React.SetStateAction<Department[]>>,
  router: ReturnType<typeof useRouter>,
  setSelectedDepartmentForDelete: (dept: Department | null) => void,
  setShowDeleteDialog: (open: boolean) => void,
  readOnly: boolean = false
): ColumnDef<Department>[] => [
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
      const department = row.original
      return (
        <div className="flex items-center gap-3 py-2">
          <div className="h-8 w-8 rounded-full bg-blue-500/10 flex items-center justify-center">
            <span className="text-xs font-medium text-blue-400">
              {department.name.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-medium text-foreground truncate">{department.name}</span>
            <span className="text-xs text-muted-foreground truncate">
              Créé le {new Date(department.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>
      )
    },
    enableHiding: false,
  },
  {
    accessorKey: "created_at",
    header: "Créé le",
    cell: ({ row }) => {
      const date = new Date(row.original.created_at)
      return (
        <span className="text-sm text-muted-foreground">
          {date.toLocaleDateString()}
        </span>
      )
    },
  },
  {
    accessorKey: "updated_at", 
    header: "Dernière Mise à Jour",
    cell: ({ row }) => {
      const date = new Date(row.original.updated_at)
      return (
        <span className="text-xs text-muted-foreground">
          {date.toLocaleDateString()}
        </span>
      )
    },
  },
  ...(readOnly ? [] : [{
    id: "actions",
    header: "Actions",
    cell: ({ row }: { row: Row<Department> }) => {
      const department = row.original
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
            <DropdownMenuItem asChild>
              <DepartmentEditModal
                department={department}
                onSave={(updatedDept) => {
                  setData(prevData =>
                    prevData.map(item =>
                      item.id === updatedDept.id ? updatedDept : item
                    )
                  )
                }}
              />
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-red-600 focus:text-red-600"
              onClick={() => {
                setSelectedDepartmentForDelete(department)
                setShowDeleteDialog(true)
              }}
            >
              <IconTrash className="h-4 w-4 mr-2" />
              Supprimer
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  }] as ColumnDef<Department>[]),
]

function DraggableRow({ row }: { row: Row<Department> }) {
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

export function DepartmentsDataTable({
  data: initialData,
  readOnly = false,
}: {
  data: Department[]
  readOnly?: boolean
}) {
  const [data, setData] = React.useState(() => initialData)
  const [rowSelection, setRowSelection] = React.useState({})
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  })
  const [showDeleteDialog, setShowDeleteDialog] = React.useState(false)
  const [selectedDepartmentForDelete, setSelectedDepartmentForDelete] = React.useState<Department | null>(null)
  const [usersForDelete, setUsersForDelete] = React.useState<Array<{
    id: string
    full_name: string
    email: string
    role: string
    is_active: boolean
  }>>([])
  const [isLoadingUsers, setIsLoadingUsers] = React.useState(false)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const router = useRouter()

  // Load users when delete dialog opens
  React.useEffect(() => {
    if (showDeleteDialog && selectedDepartmentForDelete) {
      setIsLoadingUsers(true)
      getUsersForDepartment(selectedDepartmentForDelete.name)
        .then(users => {
          setUsersForDelete(users)
        })
        .catch(error => {
          console.error('Error loading users:', error)
          setUsersForDelete([])
        })
        .finally(() => {
          setIsLoadingUsers(false)
        })
    }
  }, [showDeleteDialog, selectedDepartmentForDelete])

  const handleDeleteDepartment = React.useCallback(async () => {
    if (!selectedDepartmentForDelete) return

    setIsDeleting(true)
    const loadingToast = toast.loading('Suppression du département...')
    
    try {
      const result = await deleteDepartment(selectedDepartmentForDelete.id)
      
      if (result?.error) {
        toast.error(result.error, { id: loadingToast })
      } else {
        toast.success("Département supprimé avec succès", { id: loadingToast })
        // Optimistically update local data
        setData(prevData => prevData.filter(item => item.id !== selectedDepartmentForDelete.id))
        setShowDeleteDialog(false)
        setSelectedDepartmentForDelete(null)
        setUsersForDelete([])
        router.refresh()
      }
    } catch (error) {
      console.error('Error deleting department:', error)
      toast.error("Échec de la suppression du département", { id: loadingToast })
    } finally {
      setIsDeleting(false)
    }
  }, [selectedDepartmentForDelete, router])
  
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

  const table = useReactTable({
    data,
    columns: createColumns(setData, router, setSelectedDepartmentForDelete, setShowDeleteDialog, readOnly),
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
    <div className="w-full space-y-4">
      {/* Header Controls */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Filtrer les départements..."
            value={(table.getColumn("name")?.getFilterValue() as string) ?? ""}
            onChange={(event) =>
              table.getColumn("name")?.setFilterValue(event.target.value)
            }
            className="max-w-sm h-9"
          />
          <Select defaultValue="all">
            <SelectTrigger className="w-40 h-9">
              <SelectValue placeholder="Tous les Départements" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les Départements</SelectItem>
              <SelectItem value="active">Actifs</SelectItem>
              <SelectItem value="inactive">Inactifs</SelectItem>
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
          {!readOnly && (
            <DepartmentCreateDialog
              onSuccess={(newDepartment) => {
                // Optimistically add new department to local data
                setData(prevData => [...prevData, newDepartment])
              }}
            />
          )}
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
                    colSpan={table.getAllColumns().length}
                    className="h-24 text-center text-muted-foreground"
                  >
                    Aucun département trouvé.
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
          {table.getFilteredRowModel().rows.length} département(s) sélectionné(s).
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
                {[5, 10, 20, 30, 40, 50].map((pageSize) => (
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
      {selectedDepartmentForDelete && (
        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent showCloseButton={false} className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-red-600 flex items-center gap-2">
                <Trash2 className="h-5 w-5" />
                Supprimer le département
              </DialogTitle>
              <DialogDescription asChild>
                <div className="space-y-3 pt-2">
                  <p className="text-gray-700">
                    Cette action est <span className="font-semibold text-red-600">irréversible</span>. 
                    Le département sera définitivement supprimé.
                  </p>
                  <div className="bg-gray-50 p-3 rounded-md border">
                    <div className="text-sm text-gray-600 space-y-1">
                      <div className="block"><strong>Nom :</strong> <span className="font-mono text-red-600">{selectedDepartmentForDelete.name}</span></div>
                      <div className="block"><strong>Créé le :</strong> {new Date(selectedDepartmentForDelete.created_at).toLocaleDateString('fr-FR')}</div>
                    </div>
                  </div>
                  
                  {isLoadingUsers ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader className="h-4 w-4 animate-spin mr-2" />
                      <span className="text-sm text-gray-600">Chargement des utilisateurs...</span>
                    </div>
                  ) : usersForDelete.length > 0 ? (
                    <div className="bg-red-50 border border-red-200 p-3 rounded-md">
                      <p className="text-sm font-semibold text-red-800 mb-2">
                        ⚠️ Ce département contient {usersForDelete.length} utilisateur(s) :
                      </p>
                      <div className="max-h-48 overflow-y-auto space-y-2">
                        {usersForDelete.map((user) => (
                          <div key={user.id} className="bg-white p-2 rounded border border-red-200 text-xs">
                            <div className="font-medium text-gray-900">{user.full_name}</div>
                            <div className="text-gray-600">
                              {user.email} • <span className="font-semibold">{user.role}</span>
                              {!user.is_active && <span className="text-red-600"> • Inactif</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="text-sm text-red-700 mt-2 font-medium">
                        Vous ne pouvez pas supprimer ce département tant qu'il contient des utilisateurs.
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-600">
                      Ce département n'a aucun utilisateur. La suppression peut être effectuée.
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
                  setSelectedDepartmentForDelete(null)
                  setUsersForDelete([])
                }}
                disabled={isDeleting || isLoadingUsers}
                className="bg-white"
              >
                Annuler
              </Button>
              <Button
                onClick={handleDeleteDepartment}
                disabled={isDeleting || isLoadingUsers || usersForDelete.length > 0}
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
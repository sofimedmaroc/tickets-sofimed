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
  IconKey,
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
import { UserCreateDialog } from "@/components/user-create-dialog"
import { UserArchiveDialog } from "@/components/user-archive-dialog"
import { sendPasswordResetForUser, updateUser, setUserActiveState, decideRegistration } from "@/app/dashboard/users/_actions"

// User type definition
export interface User {
  id: string
  full_name: string
  email: string
  department: string
  subsidiary: string
  job_title?: string
  phone_number?: string
  role: 'user' | 'agent' | 'admin' | 'manager'
  is_active: boolean
  account_status: 'pending' | 'approved' | 'rejected'
  created_at: string
  updated_at: string
  avatar_url: string
  archived_at?: string | null
  archive_reason?: string | null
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
function UserEditModal({ user, onSave, subsidiaries, departments }: { 
  user: User; 
  onSave: (user: User) => void;
  subsidiaries: any[];
  departments: any[];
}) {
  const [open, setOpen] = React.useState(false)
  const [formData, setFormData] = React.useState(user)
  const [isLoading, setIsLoading] = React.useState(false)

  const handleSave = async () => {
    if (isLoading) return
    
    setIsLoading(true)
    
    // Give React time to render the loading state
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Use toast.promise for automatic loading/success/error states
    await toast.promise(
      (async () => {
        // Create FormData from state
        const formDataObj = new FormData()
        formDataObj.append("full_name", formData.full_name)
        formDataObj.append("department", formData.department)
        formDataObj.append("subsidiary", formData.subsidiary)
        formDataObj.append("job_title", formData.job_title || '')
        formDataObj.append("phone_number", formData.phone_number || '')
        formDataObj.append("role", formData.role)
        formDataObj.append("is_active", formData.is_active.toString())
        
        const result = await updateUser(user.id, formDataObj)
        
        // Check if the action returned an error
        if (result && result.error) {
          throw new Error(result.error)
        }
        
        // Success! Close dialog and trigger success callback
        setOpen(false)
        onSave(formData)
        
        return result
      })(),
      {
        loading: 'Mise à jour de l\'utilisateur...',
        success: 'Utilisateur mis à jour avec succès! ✅',
        error: (err) => `Échec de la mise à jour: ${err.message}`
      }
    )
    
    setIsLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs w-full flex items-center justify-start">
          <IconEdit className="h-3 w-3 mr-1" />
          Modifier
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Modifier l'Utilisateur</DialogTitle>
          <DialogDescription>
            Mettre à jour les informations et permissions de l'utilisateur.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          {/* Basic Information */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="full_name">Nom Complet *</Label>
              <Input
                id="full_name"
                value={formData.full_name}
                onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
                className="border-gray-400 rounded-sm"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                value={formData.email}
                disabled
                className="border-gray-400 rounded-sm bg-muted"
              />
            </div>
          </div>

          {/* Department and Subsidiary */}
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="department">Département *</Label>
              <Select value={formData.department} onValueChange={(value) => setFormData(prev => ({ ...prev, department: value }))} disabled={isLoading}>
                <SelectTrigger className="w-full border-gray-400 rounded-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((department) => (
                    <SelectItem key={department.id} value={department.name}>{department.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subsidiary">Filiale *</Label>
              <Select value={formData.subsidiary} onValueChange={(value) => setFormData(prev => ({ ...prev, subsidiary: value }))} disabled={isLoading}>
                <SelectTrigger className="w-full border-gray-400 rounded-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {subsidiaries.map((subsidiary) => (
                    <SelectItem key={subsidiary.id} value={subsidiary.name}>{subsidiary.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Job Title */}
          <div className="space-y-2 pt-4">
            <Label htmlFor="job_title">Poste</Label>
            <Input
              id="job_title"
              value={formData.job_title || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, job_title: e.target.value }))}
              className="border-gray-400 rounded-sm"
              disabled={isLoading}
            />
          </div>

          {/* Phone and Role */}
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="phone_number">Numéro de Téléphone</Label>
              <Input
                id="phone_number"
                value={formData.phone_number || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, phone_number: e.target.value }))}
                className="border-gray-400 rounded-sm"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">Rôle *</Label>
              <Select value={formData.role} onValueChange={(value) => setFormData(prev => ({ ...prev, role: value as User['role'] }))} disabled={isLoading}>
                <SelectTrigger className="w-full border-gray-400 rounded-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">Utilisateur</SelectItem>
                  <SelectItem value="agent">Agent</SelectItem>
                  <SelectItem value="admin">Administrateur</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Status */}
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="is_active">Statut *</Label>
              <Select value={formData.is_active.toString()} onValueChange={(value) => setFormData(prev => ({ ...prev, is_active: value === 'true' }))} disabled={isLoading}>
                <SelectTrigger className="w-full border-gray-400 rounded-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Actif</SelectItem>
                  <SelectItem value="false">Inactif</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              {/* Empty space for alignment */}
            </div>
          </div>
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)} className="rounded-sm" disabled={isLoading}>
            Annuler
          </Button>
          <Button type="button" onClick={handleSave} className="bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer rounded-sm" disabled={isLoading}>
            {isLoading ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const getRoleColor = (role: string) => {
  switch (role) {
    case "admin":
      return "bg-red-500/10 text-red-400 border-red-500/20"
    case "agent":
      return "bg-blue-500/10 text-blue-400 border-blue-500/20"
    case "manager":
      return "bg-purple-500/10 text-purple-400 border-purple-500/20"
    default:
      return "bg-gray-500/10 text-gray-400 border-gray-500/20"
  }
}

const getInitials = (name: string) => {
  return name.split(" ").map(n => n[0]).join("").toUpperCase()
}

const createColumns = (
  subsidiaries: any[],
  departments: any[],
  onUserUpdate: (userId: string, updatedData: Partial<User>) => void,
  onArchiveRequest: (user: User) => void,
  readOnly: boolean = false,
): ColumnDef<User>[] => [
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
    accessorKey: "full_name",
    header: "Nom",
    cell: ({ row }) => {
      const user = row.original
      return (
        <div className="flex items-center gap-3 py-2">
          <Avatar>
            <AvatarImage src={user.avatar_url} alt="@shadcn" />
            <AvatarFallback>CN</AvatarFallback>
          </Avatar>
          <div className="flex flex-col min-w-0">
            <span className="font-medium text-foreground truncate">{user.full_name}</span>
            <span className="text-xs text-muted-foreground truncate">{user.email}</span>
          </div>
        </div>
      )
    },
    enableHiding: false,
  },
  {
    accessorKey: "department",
    header: "Département",
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">{row.original.department}</span>
    ),
  },
  {
    accessorKey: "subsidiary",
    header: "Filiale",
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">{row.original.subsidiary}</span>
    ),
  },
  {
    accessorKey: "job_title",
    header: "Poste",
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">{row.original.job_title || "—"}</span>
    ),
  },
  {
    accessorKey: "role",
    header: "Rôle",
    cell: ({ row }) => (
      <Badge variant="outline" className={`text-xs ${getRoleColor(row.original.role)}`}>
        {row.original.role === 'admin' ? 'Administrateur' : row.original.role === 'agent' ? 'Agent' : row.original.role === 'manager' ? 'Manager' : 'Utilisateur'}
      </Badge>
    ),
    sortingFn: (rowA, rowB) => {
      const roleOrder = { 'admin': 0, 'agent': 1, 'user': 2 }
      return roleOrder[rowA.original.role as keyof typeof roleOrder] - roleOrder[rowB.original.role as keyof typeof roleOrder]
    },
  },
  {
    accessorKey: "is_active",
    header: "Statut",
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <div className={`h-2 w-2 rounded-full ${row.original.is_active ? 'bg-green-500' : 'bg-gray-500'}`} />
        <span className={`text-xs ${row.original.is_active ? 'text-green-500' : 'text-gray-500'}`}>
          {row.original.account_status === 'pending' ? "En attente de validation" : row.original.account_status === 'rejected' ? "Refusé" : row.original.archived_at ? "Archivé" : row.original.is_active ? "Actif" : "Inactif"}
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
          {date.toLocaleDateString()}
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
          {date.toLocaleDateString()}
        </span>
      )
    },
  },
  ...(readOnly ? [] : [{
    id: "actions",
    header: "Actions",
    cell: ({ row }: { row: Row<User> }) => {
      const user = row.original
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
            {user.account_status === 'pending' ? (
              <>
                {(['approved', 'rejected'] as const).map((decision) => (
                  <DropdownMenuItem key={decision} onClick={async () => {
                    try {
                      const result = await decideRegistration(user.id, decision)
                      if (result?.error) { toast.error(result.error); return }
                      if (!result?.success) { toast.error('Impossible de traiter la demande.'); return }
                      onUserUpdate(user.id, { account_status: decision, is_active: decision === 'approved' })
                      if (result.warning) toast.warning(result.warning)
                      else toast.success(decision === 'approved' ? 'Inscription validée.' : 'Inscription refusée.')
                    } catch (error) {
                      console.error('Registration decision failed:', error)
                      toast.error('Impossible de traiter la demande.')
                    }
                  }}>
                    {decision === 'approved' ? 'Valider' : 'Refuser'}
                  </DropdownMenuItem>
                ))}
              </>
            ) : user.account_status === 'rejected' ? (
              <DropdownMenuItem disabled>Inscription refusée</DropdownMenuItem>
            ) : (
            <>
            <DropdownMenuItem asChild>
              <UserEditModal
                user={user}
                subsidiaries={subsidiaries}
                departments={departments}
                onSave={(updatedUser) => {
                  onUserUpdate(user.id, updatedUser)
                }}
              />
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={async () => {
                const result = await sendPasswordResetForUser(user.id)
                if (result?.success) {
                  toast.success(`Email de réinitialisation envoyé à ${user.email}`)
                } else {
                  toast.error(result?.error || "Erreur lors de l'envoi de l'email")
                }
              }}
            >
              <IconKey className="h-4 w-4 mr-2" />
              Réinitialiser le mot de passe
            </DropdownMenuItem>
            {user.archived_at ? (
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  onArchiveRequest(user)
                }}
              >
                <IconUserOff className="h-4 w-4 mr-2" />
                Consulter les restitutions
              </DropdownMenuItem>
            ) : user.account_status === "approved" ? (
              <DropdownMenuItem
                className="text-orange-600 focus:text-orange-600"
                onSelect={(event) => {
                  event.preventDefault()
                  onArchiveRequest(user)
                }}
              >
                <IconUserOff className="h-4 w-4 mr-2" />
                Archiver et gérer les restitutions
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            {user.is_active ? (
              <DropdownMenuItem
                className="text-orange-600 focus:text-orange-600"
                onClick={(event) => {
                  event.preventDefault()
                  toast.promise(
                    (async () => {
                      const result = await setUserActiveState(user.id, false)
                      if (result?.error) {
                        throw new Error(result.error)
                      }
                      onUserUpdate(user.id, {
                        is_active: false,
                        updated_at: new Date().toISOString(),
                      })
                      return result
                    })(),
                    {
                      loading: `Désactivation de ${user.full_name}...`,
                      success: `${user.full_name} a été désactivé`,
                      error: (err) => `Échec de la désactivation : ${err.message}`,
                    }
                  )
                }}
              >
                <IconUserOff className="h-4 w-4 mr-2" />
                Désactiver sans archivage
              </DropdownMenuItem>
            ) : user.archived_at ? (
              <DropdownMenuItem disabled>
                <IconUserOff className="h-4 w-4 mr-2" />
                Réactivation interdite après archivage
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                className="text-green-600 focus:text-green-600"
                onClick={(event) => {
                  event.preventDefault()
                  toast.promise(
                    (async () => {
                      const result = await setUserActiveState(user.id, true)
                      if (result?.error) {
                        throw new Error(result.error)
                      }
                      onUserUpdate(user.id, {
                        is_active: true,
                        updated_at: new Date().toISOString(),
                      })
                      return result
                    })(),
                    {
                      loading: `Réactivation de ${user.full_name}...`,
                      success: `${user.full_name} a été réactivé`,
                      error: (err) => `Échec de la réactivation : ${err.message}`,
                    }
                  )
                }}
              >
                <IconUserCheck className="h-4 w-4 mr-2" />
                Réactiver
              </DropdownMenuItem>
            )}
            </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  }] as ColumnDef<User>[]),
]

function DraggableRow({ row }: { row: Row<User> }) {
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

export function UsersDataTable({
  data: initialData,
  subsidiaries,
  departments,
  readOnly = false,
}: {
  data: User[]
  subsidiaries: any[]
  departments: any[]
  readOnly?: boolean
}) {
  const [users, setUsers] = React.useState(() => initialData)
  const [archiveTarget, setArchiveTarget] = React.useState<User | null>(null)
  const [rowSelection, setRowSelection] = React.useState({})
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: 'role', desc: false },
    { id: 'full_name', desc: false }
  ])
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  })
  const [statusFilter, setStatusFilter] = React.useState("default")

  const sortableId = React.useId()
  const sensors = useSensors(
    useSensor(MouseSensor, {}),
    useSensor(TouchSensor, {}),
    useSensor(KeyboardSensor, {})
  )

  const visibleUsers = React.useMemo(
    () => users.filter(user => {
      switch (statusFilter) {
        case "active":
          return user.account_status === 'approved' && user.is_active
        case "inactive":
          return user.account_status === 'approved' && !user.is_active
        case "all":
          return true
        default:
          return user.is_active || user.account_status === 'pending'
      }
    }),
    [users, statusFilter]
  )

  const dataIds = React.useMemo<UniqueIdentifier[]>(
    () => visibleUsers?.map(({ id }) => id) || [],
    [visibleUsers]
  )

  // Optimistic update handler
  const handleUserUpdate = React.useCallback((userId: string, updatedData: Partial<User>) => {
    setUsers(prevData => 
      prevData.map(user => 
        user.id === userId ? { ...user, ...updatedData } : user
      )
    )
  }, [])

  const columns = React.useMemo(
    () => createColumns(subsidiaries, departments, handleUserUpdate, setArchiveTarget, readOnly),
    [subsidiaries, departments, handleUserUpdate, readOnly],
  )

  const handleUserArchived = React.useCallback((userId: string, archivedAt: string, archiveReason: string) => {
    setUsers((currentUsers) => currentUsers.map((user) =>
      user.id === userId
        ? {
            ...user,
            is_active: false,
            archived_at: archivedAt,
            archive_reason: archiveReason,
            updated_at: archivedAt,
          }
        : user,
    ))
  }, [])

  const table = useReactTable({
    data: visibleUsers,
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
      setUsers((currentUsers) => {
        const currentIds = currentUsers.map(({ id }) => id)
        const oldIndex = currentIds.indexOf(active.id as string)
        const newIndex = currentIds.indexOf(over.id as string)
        if (oldIndex === -1 || newIndex === -1) {
          return currentUsers
        }
        return arrayMove(currentUsers, oldIndex, newIndex)
      })
    }
  }

  return (
    <div className="w-full space-y-4 ">
      {/* Header Controls */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            placeholder="Filtrer les utilisateurs..."
            value={(table.getColumn("full_name")?.getFilterValue() as string) ?? ""}
            onChange={(event) =>
              table.getColumn("full_name")?.setFilterValue(event.target.value)
            }
            className="max-w-sm h-9"
          />
          <Select value={statusFilter} onValueChange={(value) => {
            setStatusFilter(value)
            setPagination(prev => ({ ...prev, pageIndex: 0 }))
          }}>
            <SelectTrigger aria-label="Filtrer par statut" className="h-9 w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Actifs et en attente</SelectItem>
              <SelectItem value="active">Actifs</SelectItem>
              <SelectItem value="inactive">Désactivés</SelectItem>
              <SelectItem value="all">Tous les utilisateurs</SelectItem>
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
          {!readOnly && <UserCreateDialog subsidiaries={subsidiaries} departments={departments} />}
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
                    Aucun utilisateur trouvé.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </DndContext>
      </div>
      <UserArchiveDialog
        user={archiveTarget}
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null)
        }}
        onArchived={handleUserArchived}
      />

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          {table.getFilteredSelectedRowModel().rows.length} sur{" "}
          {table.getFilteredRowModel().rows.length} utilisateur(s) sélectionné(s).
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
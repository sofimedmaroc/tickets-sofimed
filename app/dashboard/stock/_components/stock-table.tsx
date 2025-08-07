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
import { StockCreateDialog } from "./stock-create-dialog"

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

const columns: ColumnDef<StockModel>[] = [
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
        accessorKey: "full_name",
        header: "Name",
        cell: ({ row }) => {
            const user = row.original
            return (
                <div className={`flex items-center gap-3 py-2 ${user.is_active ? '' : 'grayscale-100'}`}>
                    {/* <Avatar>
            <AvatarImage src={user.avatar_url} alt="@shadcn" />
            <AvatarFallback>CN</AvatarFallback>
          </Avatar> */}
                    <span className="text-lg text-muted-foreground">{user.category_icon}</span>

                    <div className="flex flex-col min-w-0">
                        <span className="font-medium text-foreground truncate">{user.model}</span>
                        <span className="text-xs text-muted-foreground truncate">{user.brand}</span>
                    </div>
                </div>
            )
        },
        enableHiding: false,
    },
    {
        accessorKey: "brand",
        header: "Brand",
        cell: ({ row }) => (
            <span className="text-sm text-muted-foreground">{row.original.brand}</span>
        ),
    },
    {
        accessorKey: "model",
        header: "Model",
        cell: ({ row }) => (
            <span className="text-sm text-muted-foreground">{row.original.model}</span>
        ),
    },
    {
        accessorKey: "model_number",
        header: "Model Number",
        cell: ({ row }) => (
            <span className="text-sm text-muted-foreground">{row.original.model_number || "—"}</span>
        ),
    },
    {
        accessorKey: "purchase_price",
        header: "Purchase Price",
        cell: ({ row }) => (
            <span className={`text-sm text-primary font-semibold ${row.original.is_active ? '' : 'grayscale-100'}`}>
                {
                    new Intl.NumberFormat("en-US", { style: "currency", currency: "MAD" }).format(
                        row.original.purchase_price,
                    )
            }
            </span>
        ),
    },
    {
        accessorKey: "is_active",
        header: "Status",
        cell: ({ row }) => (
            <div className="flex items-center gap-2">
                {/* <div className={`h-2 w-2 rounded-full ${row.original.sell_price ? 'bg-green-500' : 'bg-gray-500'}`} />
                <span className={`text-xs ${row.original.sell_price ? 'text-green-500' : 'text-gray-500'}`}>
                    {row.original.sell_price ? "Active" : "Inactive"}
                </span> */}
                {/* <span className={`text-sm text-primary font-semibold`}>
                    {
                        new Intl.NumberFormat("en-US", { style: "currency", currency: "MAD" }).format(
                            row.original.sell_price,
                        )
                    }
                </span> */}
                <Badge variant="outline" className={`text-xs ${row.original.is_active ? 'text-green-500' : 'text-red-500 grayscale-100'}`}>
                    {row.original.is_active ? "Active" : "Inactive"}
                </Badge>
            </div>
        ),
    },
    {
        accessorKey: "updated_at",
        header: "Last Updated",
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
        header: "Created At",
        cell: ({ row }) => {
            const date = new Date(row.original.created_at)
            return (
                <span className="text-xs text-muted-foreground">
                    {date.toLocaleDateString()}
                </span>
            )
        },
    },
    //   {
    //     accessorKey: "category_name",
    //     header: "Category",
    //     cell: ({ row }) => (
    //       <span className="text-sm text-muted-foreground">{row.original.category_name}</span>
    //     ),
    //   },
    {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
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
                            <span className="sr-only">Open menu</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem asChild>
                            {/* <UserEditModal
                user={user}
                onSave={(updatedUser) => {
                  console.log("Updated user:", updatedUser)
                }}
              /> */}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={() => {
                                toast.promise(
                                    new Promise((resolve) => setTimeout(resolve, 1000)),
                                    {
                                        loading: `Deleting ${user.brand}...`,
                                        success: "User deleted successfully",
                                        error: "Failed to delete user",
                                    }
                                )
                            }}
                        >
                            <IconTrash className="h-4 w-4 mr-2" />
                            Delete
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
    const [data, setData] = React.useState(() => initialData)
    const [rowSelection, setRowSelection] = React.useState({})
    const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
    const [sorting, setSorting] = React.useState<SortingState>([])
    const [pagination, setPagination] = React.useState({
        pageIndex: 0,
        pageSize: 10,
    })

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
            setData((data) => {
                const oldIndex = dataIds.indexOf(active.id)
                const newIndex = dataIds.indexOf(over.id)
                return arrayMove(data, oldIndex, newIndex)
            })
        }
    }

    return (
        <div className="w-full space-y-4 ">
            {/* Header Controls */}
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center space-x-2">
                    <Input
                        placeholder="Filter users..."
                        value={(table.getColumn("model")?.getFilterValue() as string) ?? ""}
                        onChange={(event) =>
                            table.getColumn("model")?.setFilterValue(event.target.value)
                        }
                        className="max-w-sm h-9"
                    />
                    <Select defaultValue="all">
                        <SelectTrigger className="w-40 h-9">
                            <SelectValue placeholder="All Categories" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Categories</SelectItem>
                            <SelectItem value="phones">Phones</SelectItem>
                            <SelectItem value="computers">Computers</SelectItem>
                            {/* <SelectItem value="inactive">Tablets</SelectItem>
                            <SelectItem value="inactive">Other</SelectItem> */}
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
                                        No users found.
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
                    {table.getFilteredSelectedRowModel().rows.length} of{" "}
                    {table.getFilteredRowModel().rows.length} user(s) selected.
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
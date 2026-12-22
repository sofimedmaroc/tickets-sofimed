"use client"

import React, { useState, useEffect } from "react"
import toast from "react-hot-toast"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from "@/components/ui/dialog"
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { 
  Hash, 
  Shield, 
  Smartphone, 
  Wifi, 
  Package, 
  Loader, 
  User, 
  Building,
  Calendar,
  AlertCircle
} from "lucide-react"
import { updateStockAssignment, searchUsersForAssignment } from "../_actions"

interface StockAssignment {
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
  category_icon: string
  full_name: string
  email: string
  user_avatar: string
  user_role: string
}

interface User {
  id: string
  full_name: string
  email: string
  avatar_url: string
  role: string
  department: string
  subsidiary: string
}

interface AssignmentModifyDialogProps {
  assignment: StockAssignment | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: (updatedAssignment: StockAssignment) => void
}

export function AssignmentModifyDialog({ 
  assignment, 
  isOpen, 
  onClose, 
  onSuccess 
}: AssignmentModifyDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [selectedUser, setSelectedUser] = useState<string>("")
  const [userDepartment, setUserDepartment] = useState<string>("")
  const [userSubsidiary, setUserSubsidiary] = useState<string>("")
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [formData, setFormData] = useState({
    serial_number: '',
    imei_1: '',
    imei_2: '',
    ip_address: '',
    condition: 'good',
    status: 'assigned',
    assigned_date: '',
    notes: ''
  })

  // Initialize form data when assignment changes
  useEffect(() => {
    if (assignment) {
      setFormData({
        serial_number: assignment.serial_number || '',
        imei_1: assignment.imei_1 || '',
        imei_2: assignment.imei_2 || '',
        ip_address: assignment.ip_address || '',
        condition: assignment.condition || 'good',
        status: assignment.status || 'assigned',
        assigned_date: assignment.assigned_date || '',
        notes: assignment.notes || ''
      })
      setSelectedUser(assignment.user_id)
      setUserDepartment(assignment.department)
      setUserSubsidiary(assignment.subsidiary)
      setSearchQuery(assignment.full_name)
    }
  }, [assignment])

  // Search users when query changes
  useEffect(() => {
    if (searchQuery.length >= 2 && searchQuery !== assignment?.full_name) {
      const timeoutId = setTimeout(() => {
        searchUsers()
      }, 300)
      return () => clearTimeout(timeoutId)
    } else {
      setSearchResults([])
    }
  }, [searchQuery, assignment?.full_name])

  const searchUsers = async () => {
    if (searchQuery.length < 2) return
    
    setIsSearching(true)
    try {
      const users = await searchUsersForAssignment(searchQuery, 10)
      setSearchResults(users)
    } catch (error) {
      console.error('Error searching users:', error)
    } finally {
      setIsSearching(false)
    }
  }

  const handleUserSelect = (user: User) => {
    setSelectedUser(user.id)
    setUserDepartment(user.department)
    setUserSubsidiary(user.subsidiary)
    setSearchQuery(user.full_name)
    setSearchResults([])
  }

  const handleSubmit = async () => {
    if (isLoading || !assignment) return
    
    console.log('🔄 Starting stock assignment update')
    setIsLoading(true)
    
    // Show loading toast
    const loadingToast = toast.loading('Mise à jour de l\'attribution de stock...')
    
    try {
      // Create FormData from state
      const formDataObj = new FormData()
      formDataObj.append('serial_number', formData.serial_number)
      formDataObj.append('imei_1', formData.imei_1)
      formDataObj.append('imei_2', formData.imei_2)
      formDataObj.append('ip_address', formData.ip_address)
      formDataObj.append('condition', formData.condition)
      formDataObj.append('status', formData.status)
      formDataObj.append('assigned_date', formData.assigned_date)
      formDataObj.append('notes', formData.notes)
      
      console.log('📤 Calling updateStockAssignment...')
      const result = await updateStockAssignment(assignment.id, formDataObj)
      console.log('📥 Result received:', result)
      
      // Check if the action returned an error
      if (result && result.error) {
        toast.error(result.error, { id: loadingToast })
        setIsLoading(false)
        return
      }
      
      // Success!
      toast.success('Attribution de stock mise à jour avec succès! 🎉', { id: loadingToast })
      
      // Close dialog and trigger success callback with updated data
      onClose()
      if (onSuccess && result.data) {
        onSuccess(result.data as StockAssignment)
      }
      
    } catch (error) {
      console.error('Error updating stock assignment:', error)
      toast.error('Échec de la mise à jour de l\'attribution de stock. Veuillez réessayer.', { id: loadingToast })
    } finally {
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setSelectedUser("")
    setUserDepartment("")
    setUserSubsidiary("")
    setSearchQuery("")
    setSearchResults([])
    setFormData({
      serial_number: '',
      imei_1: '',
      imei_2: '',
      ip_address: '',
      condition: 'good',
      status: 'assigned',
      assigned_date: '',
      notes: ''
    })
  }

  const updateFormData = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  if (!assignment) return null

  const categoryNameLower = assignment.category_name.toLowerCase()
  const isPhoneCategory = categoryNameLower.includes('phone') || 
                          categoryNameLower.includes('portable') || 
                          categoryNameLower.includes('téléphone')
  const isComputerCategory = categoryNameLower.includes('computer') || 
                             categoryNameLower.includes('ordinateur')

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[900px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">Modifier l&apos;Attribution de Stock</DialogTitle>
          <DialogDescription className="text-sm">
            Modifier les détails de l&apos;attribution de stock pour {assignment.full_name}.
          </DialogDescription>
        </DialogHeader>
        
        <DialogBody className="space-y-4">
          {/* Assignment Info */}
          <div className="p-4 border rounded-lg bg-blue-50">
            <div className="flex items-center gap-2 text-blue-800">
              <Package className="h-5 w-5" />
              <div>
                <div className="font-medium">Attribution #{assignment.assignment_number}</div>
                <div className="text-sm text-blue-700">
                  {assignment.model} • {assignment.brand} • Créée le {new Date(assignment.created_at).toLocaleDateString('fr-FR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric'
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Equipment and User Selection */}
          <div className="grid grid-cols-2 gap-6">
            {/* Equipment Info (Read-only) */}
            <div className="space-y-3">
              <div className="text-center">
                <h3 className="text-base font-semibold">Équipement</h3>
                <p className="text-xs text-muted-foreground">Informations de l&apos;équipement</p>
              </div>
              
              <div className="p-3 border rounded-lg bg-gray-50">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{assignment.category_icon}</span>
                  <div>
                    <div className="font-semibold text-sm">{assignment.model}</div>
                    <div className="text-xs text-muted-foreground">
                      {assignment.brand} {assignment.model_number}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Catégorie: {assignment.category_name}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* User Selection */}
            <div className="space-y-3">
              <div className="text-center">
                <h3 className="text-base font-semibold">Utilisateur</h3>
                <p className="text-xs text-muted-foreground">Modifier l&apos;utilisateur assigné</p>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="user_search" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Rechercher Utilisateur
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Rechercher par nom ou email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 border-gray-400 rounded-sm"
                  />
                  {isSearching && (
                    <div className="absolute right-3 top-3">
                      <Loader className="h-4 w-4 animate-spin" />
                    </div>
                  )}
                </div>
                
                {/* Search Results */}
                {searchResults.length > 0 && (
                  <div className="border rounded-lg max-h-36 overflow-y-auto">
                    {searchResults.map((user) => (
                      <div
                        key={user.id}
                        onClick={() => handleUserSelect(user)}
                        className="flex items-center space-x-2 p-2 hover:bg-gray-50 cursor-pointer border-b last:border-b-0"
                      >
                        <Avatar className="h-6 w-6">
                          <AvatarImage src={user.avatar_url} alt={user.full_name} />
                          <AvatarFallback className="text-xs">
                            {user.full_name.split(' ').map(n => n[0]).join('').toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="font-medium text-sm">{user.full_name}</div>
                          <div className="text-xs text-muted-foreground">{user.email}</div>
                          <div className="text-xs text-muted-foreground">
                            {user.department} • {user.subsidiary} • {user.role}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Current User Info */}
              <div className="p-3 border rounded-lg bg-green-50">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-green-600" />
                  <div>
                    <div className="font-semibold text-green-900 text-sm">Utilisateur Actuel</div>
                    <div className="text-xs text-green-700">
                      {assignment.full_name} • {assignment.department} • {assignment.subsidiary}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Assignment Details */}
          <div className="space-y-3">
            <div className="text-center">
              <h3 className="text-base font-semibold">Détails de l&apos;Attribution</h3>
              <p className="text-xs text-muted-foreground">Modifier les détails spécifiques</p>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="serial_number" className="flex items-center gap-1 text-sm">
                  <Hash className="h-3 w-3" />
                  Numéro de Série
                </Label>
                <Input
                  id="serial_number"
                  value={formData.serial_number}
                  onChange={(e) => updateFormData('serial_number', e.target.value)}
                  placeholder="ex: 3942991443"
                  className="border-gray-400 rounded-sm h-8 text-sm"
                />
              </div>
              
              <div className="space-y-1">
                <Label htmlFor="condition" className="flex items-center gap-1 text-sm">
                  <Shield className="h-3 w-3" />
                  État
                </Label>
                <Select 
                  value={formData.condition}
                  onValueChange={(value) => updateFormData('condition', value)}
                >
                  <SelectTrigger className="w-full border-gray-400 rounded-sm h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">Neuf</SelectItem>
                    <SelectItem value="excellent">Excellent</SelectItem>
                    <SelectItem value="good">Bon</SelectItem>
                    <SelectItem value="fair">Correct</SelectItem>
                    <SelectItem value="poor">Mauvais</SelectItem>
                    <SelectItem value="broken">Cassé</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="status" className="flex items-center gap-1 text-sm">
                  <AlertCircle className="h-3 w-3" />
                  Statut
                </Label>
                <Select 
                  value={formData.status}
                  onValueChange={(value) => updateFormData('status', value)}
                >
                  <SelectTrigger className="w-full border-gray-400 rounded-sm h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="assigned">Attribué</SelectItem>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                    <SelectItem value="returned">Retourné</SelectItem>
                    <SelectItem value="lost">Perdu</SelectItem>
                    <SelectItem value="stolen">Volé</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="assigned_date" className="flex items-center gap-1 text-sm">
                  <Calendar className="h-3 w-3" />
                  Date d&apos;Attribution
                </Label>
                <Input
                  id="assigned_date"
                  type="date"
                  value={formData.assigned_date}
                  onChange={(e) => updateFormData('assigned_date', e.target.value)}
                  className="border-gray-400 rounded-sm h-8 text-sm"
                />
              </div>
            </div>

            {/* Phone-specific fields */}
            {isPhoneCategory && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="imei_1" className="flex items-center gap-1 text-sm">
                    <Smartphone className="h-3 w-3" />
                    IMEI 1
                  </Label>
                  <Input
                    id="imei_1"
                    value={formData.imei_1}
                    onChange={(e) => updateFormData('imei_1', e.target.value)}
                    placeholder="Numéro IMEI principal"
                    className="border-gray-400 rounded-sm h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="imei_2" className="flex items-center gap-1 text-sm">
                    <Smartphone className="h-3 w-3" />
                    IMEI 2
                  </Label>
                  <Input
                    id="imei_2"
                    value={formData.imei_2}
                    onChange={(e) => updateFormData('imei_2', e.target.value)}
                    placeholder="Numéro IMEI secondaire"
                    className="border-gray-400 rounded-sm h-8 text-sm"
                  />
                </div>
              </div>
            )}

            {/* Computer-specific fields */}
            {isComputerCategory && (
              <div className="space-y-1">
                <Label htmlFor="ip_address" className="flex items-center gap-1 text-sm">
                  <Wifi className="h-3 w-3" />
                  Adresse IP
                </Label>
                <Input
                  id="ip_address"
                  value={formData.ip_address}
                  onChange={(e) => updateFormData('ip_address', e.target.value)}
                  placeholder="ex: 192.168.1.50"
                  className="border-gray-400 rounded-sm h-8 text-sm"
                />
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="notes" className="flex items-center gap-1 text-sm">
                <Package className="h-3 w-3" />
                Notes
              </Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => updateFormData('notes', e.target.value)}
                placeholder="Notes supplémentaires sur cette attribution..."
                rows={2}
                className="border-gray-400 rounded-sm resize-none text-sm"
              />
            </div>
          </div>
        </DialogBody>

        <DialogFooter>
          <div className="flex items-center justify-between w-full">
            <Button 
              type="button" 
              variant="outline" 
              onClick={onClose} 
              className="rounded-sm"
            >
              Annuler
            </Button>
            
            <Button 
              type="button" 
              onClick={handleSubmit}
              disabled={isLoading}
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading && <Loader className="h-4 w-4 animate-spin" />}
              {isLoading ? 'Mise à jour...' : 'Mettre à jour'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

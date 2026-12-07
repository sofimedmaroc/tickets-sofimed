"use client"

import { useState, useEffect, useMemo } from "react"
import toast from "react-hot-toast"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DialogBody } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Check, Plus, Search, Users, Building, Globe, Loader } from "lucide-react"
import { 
  addTicketParticipant, 
  searchUsersForParticipants, 
  getDepartmentsAndSubsidiaries 
} from "@/app/dashboard/tickets/_actions"

interface User {
  id: string
  full_name: string
  email: string
  avatar_url?: string
  role: string
  department: string
  subsidiary: string
}

interface ParticipantSelectorProps {
  ticketId: string
  isOpen: boolean
  onClose: () => void
  onParticipantAdded?: () => void
  existingParticipants: { type: 'user' | 'department' | 'subsidiary'; value: string; label: string }[]
}

export function ParticipantSelector({ 
  ticketId, 
  isOpen, 
  onClose, 
  onParticipantAdded,
  existingParticipants,
}: ParticipantSelectorProps) {
  const [participantType, setParticipantType] = useState<'user' | 'department' | 'subsidiary'>('user')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [departments, setDepartments] = useState<string[]>([])
  const [subsidiaries, setSubsidiaries] = useState<string[]>([])
  const [selectedDepartment, setSelectedDepartment] = useState('')
  const [selectedSubsidiary, setSelectedSubsidiary] = useState('')
  const [selectedUsers, setSelectedUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const existingUserIds = useMemo(
    () => new Set(
      existingParticipants
        .filter((participant) => participant.type === 'user')
        .map((participant) => participant.value),
    ),
    [existingParticipants],
  )

  // Load departments and subsidiaries on mount
  useEffect(() => {
    const loadOptions = async () => {
      const { departments, subsidiaries } = await getDepartmentsAndSubsidiaries()
      setDepartments(departments)
      setSubsidiaries(subsidiaries)
    }
    loadOptions()
  }, [])

  // Search users when query changes
  useEffect(() => {
    const searchUsers = async () => {
      if (isOpen && participantType === 'user' && searchQuery.length > 2) {
        const results = await searchUsersForParticipants(searchQuery)
        setSearchResults(results.filter((user) => !existingUserIds.has(user.id)))
      } else {
        setSearchResults([])
      }
    }

    const debounceTimer = setTimeout(searchUsers, 300)
    return () => clearTimeout(debounceTimer)
  }, [searchQuery, participantType, isOpen, existingUserIds])

  const handleAddParticipant = async (type: 'user' | 'department' | 'subsidiary', value: string) => {
    // Show loading toast
    const loadingToast = toast.loading('Adding participant...')
    
    setIsLoading(true)
    try {
      console.log('🔄 Adding participant:', { ticketId, type, value })
      const result = await addTicketParticipant(ticketId, type, value)
      console.log('📄 Add participant result:', result)
      
      if (result?.success) {
        console.log('✅ Participant added successfully, closing dialog')
        toast.success('Participant added successfully! 👥', { id: loadingToast })
        onParticipantAdded?.()
        onClose()
        // Reset form
        setSearchQuery('')
        setSelectedDepartment('')
        setSelectedSubsidiary('')
        setSearchResults([])
      } else {
        console.error('❌ Failed to add participant:', result?.error)
        toast.error(result?.error || 'Failed to add participant', { id: loadingToast })
      }
    } catch (error) {
      console.error('💥 Exception adding participant:', error)
      toast.error(`Error adding participant: ${error instanceof Error ? error.message : 'Unknown error'}`, { id: loadingToast })
    } finally {
      setIsLoading(false)
    }
  }

  const handleAddUser = (user: User) => {
    setSelectedUsers((selected) => selected.some((item) => item.id === user.id)
      ? selected.filter((item) => item.id !== user.id)
      : [...selected, user])
  }

  const handleAddSelectedUsers = async () => {
    if (isLoading || selectedUsers.length === 0) return
    setIsLoading(true)
    const loadingToast = toast.loading('Ajout des participants...')
    try {
      const results = await Promise.all(
        selectedUsers.map((user) => addTicketParticipant(ticketId, 'user', user.id)),
      )
      const failedIds = new Set(
        results.flatMap((result, index) => result.success ? [] : [selectedUsers[index].id]),
      )
      if (failedIds.size > 0) {
        const successfulCount = selectedUsers.length - failedIds.size
        if (successfulCount > 0) onParticipantAdded?.()
        setSelectedUsers((selected) => selected.filter((user) => failedIds.has(user.id)))
        toast.error(`${failedIds.size} participant(s) n’ont pas pu être ajoutés.`, { id: loadingToast })
        return
      }

      toast.success(`${selectedUsers.length} participant(s) ajouté(s).`, { id: loadingToast })
      onParticipantAdded?.()
      setSelectedUsers([])
      setSearchQuery('')
      setSearchResults([])
      onClose()
    } catch (error) {
      console.error('Error adding selected ticket participants:', error)
      toast.error('L’ajout des participants a échoué.', { id: loadingToast })
    } finally {
      setIsLoading(false)
    }
  }

  const handleAddDepartment = () => {
    if (selectedDepartment) {
      handleAddParticipant('department', selectedDepartment)
    }
  }

  const handleAddSubsidiary = () => {
    if (selectedSubsidiary) {
      handleAddParticipant('subsidiary', selectedSubsidiary)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Gérer les participants</DialogTitle>
        </DialogHeader>

        <DialogBody>
          <div className="space-y-4">
            <section aria-label="Participants actifs" className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <h3 className="text-sm font-semibold text-slate-800">
                Participants actifs ({existingParticipants.length})
              </h3>
              {existingParticipants.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {existingParticipants.map((participant) => (
                    <li key={`${participant.type}:${participant.value}`} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700">
                      {participant.label}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-slate-500">Aucun participant supplémentaire.</p>
              )}
            </section>

            {/* Participant Type Selector */}
            <div className="space-y-3">
              <Label>Ajouter des participants</Label>
              <div className="grid grid-cols-3 gap-2">
                {/* User Option */}
                <div 
                  className={`relative border rounded-lg p-3 cursor-pointer transition-all ${
                    participantType === 'user' 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setParticipantType('user')}
                >
                  <div className="flex flex-col items-center text-center gap-2">
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      participantType === 'user' 
                        ? 'border-blue-500 bg-blue-500' 
                        : 'border-gray-300'
                    }`}>
                      {participantType === 'user' && (
                        <div className="w-2 h-2 bg-white rounded-full"></div>
                      )}
                    </div>
                    <Users className="h-5 w-5 text-blue-600" />
                    <div>
                      <div className="font-medium text-gray-900 text-sm">Utilisateurs</div>
                      <div className="text-xs text-gray-500">Sélection multiple</div>
                    </div>
                  </div>
                </div>

                {/* Department Option */}
                <div 
                  className={`relative border rounded-lg p-3 cursor-pointer transition-all ${
                    participantType === 'department' 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setParticipantType('department')}
                >
                  <div className="flex flex-col items-center text-center gap-2">
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      participantType === 'department' 
                        ? 'border-blue-500 bg-blue-500' 
                        : 'border-gray-300'
                    }`}>
                      {participantType === 'department' && (
                        <div className="w-2 h-2 bg-white rounded-full"></div>
                      )}
                    </div>
                    <Building className="h-5 w-5 text-green-600" />
                    <div>
                      <div className="font-medium text-gray-900 text-sm">Département</div>
                      <div className="text-xs text-gray-500">Accès du département</div>
                    </div>
                  </div>
                </div>

                {/* Subsidiary Option */}
                <div 
                  className={`relative border rounded-lg p-3 cursor-pointer transition-all ${
                    participantType === 'subsidiary' 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setParticipantType('subsidiary')}
                >
                  <div className="flex flex-col items-center text-center gap-2">
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      participantType === 'subsidiary' 
                        ? 'border-blue-500 bg-blue-500' 
                        : 'border-gray-300'
                    }`}>
                      {participantType === 'subsidiary' && (
                        <div className="w-2 h-2 bg-white rounded-full"></div>
                      )}
                    </div>
                    <Globe className="h-5 w-5 text-purple-600" />
                    <div>
                      <div className="font-medium text-gray-900 text-sm">Filiale</div>
                      <div className="text-xs text-gray-500">Accès de la filiale</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* User Search */}
            {participantType === 'user' && (
              <div className="space-y-2">
                <Label>Rechercher des utilisateurs</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Nom ou adresse courriel..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 border-gray-400 rounded-sm"
                  />
                </div>
                
                {/* Search Results or Empty State */}
                {searchQuery.length > 0 && (
                  <div className="border rounded-sm border-gray-300">
                    {searchResults.length > 0 ? (
                      <div className="max-h-48 overflow-y-auto">
                        {searchResults.map((user) => (
                          <button
                            type="button"
                            key={user.id}
                            className="flex w-full items-center gap-3 border-b p-3 text-left last:border-b-0 hover:bg-gray-50"
                            onClick={() => handleAddUser(user)}
                            aria-pressed={selectedUsers.some((selected) => selected.id === user.id)}
                          >
                            <Avatar className="h-8 w-8">
                              {user.avatar_url && <AvatarImage src={user.avatar_url} />}
                              <AvatarFallback>
                                {user.full_name.split(' ').map(n => n[0]).join('').toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {user.full_name}
                              </p>
                              <p className="text-xs text-gray-500 truncate">{user.email}</p>
                            </div>
                            <div className="flex gap-1">
                              <Badge variant="outline" className="text-xs">
                                {user.role}
                              </Badge>
                            </div>
                            {selectedUsers.some((selected) => selected.id === user.id)
                              ? <Check className="h-4 w-4 text-blue-600" aria-hidden="true" />
                              : <Plus className="h-4 w-4 text-blue-500" aria-hidden="true" />}
                          </button>
                        ))}
                      </div>
                    ) : searchQuery.length > 2 ? (
                      <div className="p-4 text-center text-gray-500">
                        <Users className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                        <p className="text-sm font-medium">Aucun utilisateur trouvé</p>
                        <p className="text-xs">Essayez avec un nom ou une adresse courriel</p>
                      </div>
                    ) : (
                      <div className="p-4 text-center text-gray-500">
                        <Search className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                        <p className="text-sm font-medium">Commencez votre recherche</p>
                        <p className="text-xs">Saisissez au moins 3 caractères</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Empty State when no search */}
                {searchQuery.length === 0 && (
                  <div className="border rounded-sm border-gray-300 p-4 text-center text-gray-500">
                    <Search className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                    <p className="text-sm font-medium">Rechercher des utilisateurs à ajouter</p>
                    <p className="text-xs">Les utilisateurs déjà actifs sont exclus des résultats</p>
                  </div>
                )}
                {selectedUsers.length > 0 && (
                  <Button
                    type="button"
                    className="w-full"
                    onClick={handleAddSelectedUsers}
                    disabled={isLoading}
                  >
                    {isLoading ? <Loader className="mr-2 h-4 w-4 animate-spin" /> : <Users className="mr-2 h-4 w-4" />}
                    Ajouter {selectedUsers.length} participant{selectedUsers.length > 1 ? 's' : ''}
                  </Button>
                )}
              </div>
            )}

            {/* Department Selector */}
            {participantType === 'department' && (
              <div className="space-y-2">
                <Label>Sélectionner un département</Label>
                <div className="flex gap-2">
                  <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                    <SelectTrigger className="flex-1 border-gray-400 rounded-sm">
                      <SelectValue placeholder="Choisir un département..." />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept} value={dept}>
                          {dept}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button 
                    onClick={handleAddDepartment}
                    disabled={!selectedDepartment || isLoading}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isLoading ? <Loader className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            )}

            {/* Subsidiary Selector */}
            {participantType === 'subsidiary' && (
              <div className="space-y-2">
                <Label>Sélectionner une filiale</Label>
                <div className="flex gap-2">
                  <Select value={selectedSubsidiary} onValueChange={setSelectedSubsidiary}>
                    <SelectTrigger className="flex-1 border-gray-400 rounded-sm">
                      <SelectValue placeholder="Choisir une filiale..." />
                    </SelectTrigger>
                    <SelectContent>
                      {subsidiaries.map((sub) => (
                        <SelectItem key={sub} value={sub}>
                          {sub}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button 
                    onClick={handleAddSubsidiary}
                    disabled={!selectedSubsidiary || isLoading}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isLoading ? <Loader className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
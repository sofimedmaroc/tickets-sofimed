"use client"

import { useState, useEffect } from "react"
import toast from "react-hot-toast"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DialogBody } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Plus, Search, Users, Building, Globe, Loader } from "lucide-react"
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
}

export function ParticipantSelector({ 
  ticketId, 
  isOpen, 
  onClose, 
  onParticipantAdded 
}: ParticipantSelectorProps) {
  const [participantType, setParticipantType] = useState<'user' | 'department' | 'subsidiary'>('user')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [departments, setDepartments] = useState<string[]>([])
  const [subsidiaries, setSubsidiaries] = useState<string[]>([])
  const [selectedDepartment, setSelectedDepartment] = useState('')
  const [selectedSubsidiary, setSelectedSubsidiary] = useState('')
  const [isLoading, setIsLoading] = useState(false)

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
      if (participantType === 'user' && searchQuery.length > 2) {
        const results = await searchUsersForParticipants(searchQuery)
        setSearchResults(results)
      } else {
        setSearchResults([])
      }
    }

    const debounceTimer = setTimeout(searchUsers, 300)
    return () => clearTimeout(debounceTimer)
  }, [searchQuery, participantType])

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
    handleAddParticipant('user', user.id)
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
          <DialogTitle>Add Participants</DialogTitle>
        </DialogHeader>

        <DialogBody>
          <div className="space-y-4">
            {/* Participant Type Selector */}
            <div className="space-y-3">
              <Label>Participant Type</Label>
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
                      <div className="font-medium text-gray-900 text-sm">Individual User</div>
                      <div className="text-xs text-gray-500">Specific person</div>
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
                      <div className="font-medium text-gray-900 text-sm">Department</div>
                      <div className="text-xs text-gray-500">All department users</div>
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
                      <div className="font-medium text-gray-900 text-sm">Subsidiary</div>
                      <div className="text-xs text-gray-500">All subsidiary users</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* User Search */}
            {participantType === 'user' && (
              <div className="space-y-2">
                <Label>Search Users</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search by name or email..."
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
                          <div
                            key={user.id}
                            className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer border-b last:border-b-0"
                            onClick={() => handleAddUser(user)}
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
                            <Plus className="h-4 w-4 text-blue-500" />
                          </div>
                        ))}
                      </div>
                    ) : searchQuery.length > 2 ? (
                      <div className="p-4 text-center text-gray-500">
                        <Users className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                        <p className="text-sm font-medium">No users found</p>
                        <p className="text-xs">Try searching by name or email address</p>
                      </div>
                    ) : (
                      <div className="p-4 text-center text-gray-500">
                        <Search className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                        <p className="text-sm font-medium">Start typing to search</p>
                        <p className="text-xs">Type at least 3 characters to find users</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Empty State when no search */}
                {searchQuery.length === 0 && (
                  <div className="border rounded-sm border-gray-300 p-4 text-center text-gray-500">
                    <Search className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                    <p className="text-sm font-medium">Search for users to add</p>
                    <p className="text-xs">Type the name or email of the user you want to add to this ticket</p>
                  </div>
                )}
              </div>
            )}

            {/* Department Selector */}
            {participantType === 'department' && (
              <div className="space-y-2">
                <Label>Select Department</Label>
                <div className="flex gap-2">
                  <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                    <SelectTrigger className="flex-1 border-gray-400 rounded-sm">
                      <SelectValue placeholder="Choose department..." />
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
                <Label>Select Subsidiary</Label>
                <div className="flex gap-2">
                  <Select value={selectedSubsidiary} onValueChange={setSelectedSubsidiary}>
                    <SelectTrigger className="flex-1 border-gray-400 rounded-sm">
                      <SelectValue placeholder="Choose subsidiary..." />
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
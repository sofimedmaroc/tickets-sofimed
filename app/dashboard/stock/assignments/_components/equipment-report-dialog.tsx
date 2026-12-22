"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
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
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { 
  FileText, 
  Download, 
  Loader, 
  User, 
  Package, 
  AlertTriangle,
  Calendar,
  Hash,
  Building
} from "lucide-react"
import toast from "react-hot-toast"
import { getStockAssignments, getStockModels, searchUsersForAssignment } from "../_actions"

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
  model_number: string
  brand: string
  model: string
  category_name: string
  category_icon: string
  full_name: string
  email: string
  user_avatar: string
  user_role: string
}

interface StockModel {
  id: string
  name: string
  model_number: string
  brand: string
  model: string
  category_name: string
  category_icon: string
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

export function EquipmentReportDialog() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false)
  const [assignments, setAssignments] = useState<StockAssignment[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [selectedUserId, setSelectedUserId] = useState<string>("")
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>("")
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [isSearching, setIsSearching] = useState(false)
  
  // Report form data
  const [reportData, setReportData] = useState({
    screen_problem: '',
    keyboard_problem: '',
    mouse_problem: '',
    loss_problem: '',
    theft_problem: '',
    motherboard_problem: '',
    other_problem: '',
    comments: ''
  })

  // Load data on dialog open
  useEffect(() => {
    if (isDialogOpen) {
      loadAssignments()
      loadUsers()
    }
  }, [isDialogOpen])

  // Search users when query changes
  useEffect(() => {
    if (searchQuery.length >= 2) {
      const timeoutId = setTimeout(() => {
        searchUsers()
      }, 300)
      return () => clearTimeout(timeoutId)
    } else {
      setSearchResults([])
    }
  }, [searchQuery])

  const loadAssignments = async () => {
    try {
      const data = await getStockAssignments()
      setAssignments(data)
    } catch (error) {
      console.error('Error loading assignments:', error)
    }
  }

  const loadUsers = async () => {
    try {
      // This would need to be implemented in _actions.ts
      // For now, we'll extract unique users from assignments
      const uniqueUsers = assignments.reduce((acc, assignment) => {
        const user = {
          id: assignment.user_id,
          full_name: assignment.full_name,
          email: assignment.email,
          avatar_url: assignment.user_avatar,
          role: assignment.user_role,
          department: assignment.department,
          subsidiary: assignment.subsidiary
        }
        
        if (!acc.find(u => u.id === user.id)) {
          acc.push(user)
        }
        return acc
      }, [] as User[])
      
      setUsers(uniqueUsers)
    } catch (error) {
      console.error('Error loading users:', error)
    }
  }

  const searchUsers = async () => {
    if (searchQuery.length < 2) return
    
    setIsSearching(true)
    try {
      const results = await searchUsersForAssignment(searchQuery, 10)
      setSearchResults(results)
    } catch (error) {
      console.error('Error searching users:', error)
    } finally {
      setIsSearching(false)
    }
  }

  const handleUserSelect = (user: User) => {
    setSelectedUserId(user.id)
    setSearchQuery(user.full_name)
    setSearchResults([])
  }

  const selectedUser = users.find(user => user.id === selectedUserId)
  const userAssignments = assignments.filter(assignment => assignment.user_id === selectedUserId)
  const selectedAssignment = userAssignments.find(assignment => assignment.id === selectedAssignmentId)

  const updateReportData = (field: string, value: string) => {
    setReportData(prev => ({ ...prev, [field]: value }))
  }

  const generatePDF = async () => {
    if (!selectedAssignment || !selectedUser) {
      toast.error("Veuillez sélectionner un utilisateur et un équipement")
      return
    }

    setIsGeneratingPDF(true)
    
    try {
      // Create the report data
      const reportPayload = {
        user: selectedUser,
        assignment: selectedAssignment,
        problems: reportData,
        report_date: new Date().toISOString(),
        report_type: 'equipment_condition'
      }

      // Call the API to generate PDF and log
      const response = await fetch('/api/generate-equipment-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(reportPayload),
      })

      if (!response.ok) {
        throw new Error('Failed to generate PDF')
      }

      const blob = await response.blob()
      
      // Create download link
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `rapport_equipement_${selectedUser.full_name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      toast.success('Rapport généré avec succès!')
      resetDialog()
      
    } catch (error) {
      console.error('Error generating PDF:', error)
      toast.error('Erreur lors de la génération du rapport')
    } finally {
      setIsGeneratingPDF(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setSelectedUserId("")
    setSelectedAssignmentId("")
    setSearchQuery("")
    setSearchResults([])
    setReportData({
      screen_problem: '',
      keyboard_problem: '',
      mouse_problem: '',
      loss_problem: '',
      theft_problem: '',
      motherboard_problem: '',
      other_problem: '',
      comments: ''
    })
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <FileText className="h-4 w-4" />
          Générer Rapport
        </Button>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-[900px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">Rapport d&apos;État du Matériel</DialogTitle>
          <DialogDescription className="text-sm">
            Générer un rapport détaillé sur l&apos;état du matériel de travail
          </DialogDescription>
        </DialogHeader>
        
        <DialogBody className="space-y-6">
          {/* User Selection */}
          <div className="space-y-3">
            <div className="text-center">
              <h3 className="text-base font-semibold">Sélectionner l&apos;Utilisateur</h3>
              <p className="text-xs text-muted-foreground">Choisir l&apos;utilisateur pour générer le rapport</p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="user_search" className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Rechercher Utilisateur *
              </Label>
              <div className="relative">
                <Input
                  placeholder="Rechercher par nom ou email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 border-gray-400 rounded-sm"
                />
                <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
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

            {/* Selected User Info */}
            {selectedUser && (
              <div className="p-3 border rounded-lg bg-blue-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-blue-600" />
                    <div>
                      <div className="font-semibold text-blue-900 text-sm">Utilisateur Sélectionné</div>
                      <div className="text-xs text-blue-700">
                        {selectedUser.full_name} • {selectedUser.department} • {selectedUser.subsidiary}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedUserId("")
                      setSelectedAssignmentId("")
                      setSearchQuery("")
                    }}
                  >
                    <span className="text-xs">Changer</span>
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Equipment Selection */}
          {selectedUser && (
            <div className="space-y-3">
              <div className="text-center">
                <h3 className="text-base font-semibold">Sélectionner l&apos;Équipement</h3>
                <p className="text-xs text-muted-foreground">Choisir l&apos;équipement à évaluer</p>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="assignment" className="flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  Équipement Assigné *
                </Label>
                <Select 
                  value={selectedAssignmentId}
                  onValueChange={setSelectedAssignmentId}
                >
                  <SelectTrigger className="w-full border-gray-400 rounded-sm">
                    <SelectValue placeholder="Sélectionner un équipement">
                      {selectedAssignment && (
                        <span className="flex items-center gap-2">
                          <span>{selectedAssignment.category_icon}</span>
                          <span>{selectedAssignment.model}</span>
                          <span className="text-muted-foreground">({selectedAssignment.brand})</span>
                        </span>
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {userAssignments.map((assignment) => (
                      <SelectItem key={assignment.id} value={assignment.id}>
                        <span className="flex items-center gap-2">
                          <span>{assignment.category_icon}</span>
                          <span>{assignment.model}</span>
                          <span className="text-muted-foreground">({assignment.brand})</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Selected Equipment Info */}
              {selectedAssignment && (
                <div className="p-3 border rounded-lg bg-gray-50">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{selectedAssignment.category_icon}</span>
                    <div>
                      <div className="font-semibold text-sm">{selectedAssignment.model}</div>
                      <div className="text-xs text-muted-foreground">
                        {selectedAssignment.brand} {selectedAssignment.model} • {selectedAssignment.model_number}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        S/N: {selectedAssignment.serial_number || 'N/A'} • 
                        Assigné le: {new Date(selectedAssignment.assigned_date).toLocaleDateString('fr-FR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric'
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Problem Report Form */}
          {selectedAssignment && (
            <div className="space-y-4">
              <div className="text-center">
                <h3 className="text-base font-semibold">Problèmes Détectés</h3>
                <p className="text-xs text-muted-foreground">Décrire les problèmes observés sur l&apos;équipement</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="screen_problem" className="flex items-center gap-1 text-sm">
                    <AlertTriangle className="h-3 w-3" />
                    Écran
                  </Label>
                  <Input
                    id="screen_problem"
                    value={reportData.screen_problem}
                    onChange={(e) => updateReportData('screen_problem', e.target.value)}
                    placeholder="ex: Problème tactile et d'écran"
                    className="border-gray-400 rounded-sm h-8 text-sm"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="keyboard_problem" className="flex items-center gap-1 text-sm">
                    <AlertTriangle className="h-3 w-3" />
                    Clavier
                  </Label>
                  <Input
                    id="keyboard_problem"
                    value={reportData.keyboard_problem}
                    onChange={(e) => updateReportData('keyboard_problem', e.target.value)}
                    placeholder="ex: Touches défectueuses"
                    className="border-gray-400 rounded-sm h-8 text-sm"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="mouse_problem" className="flex items-center gap-1 text-sm">
                    <AlertTriangle className="h-3 w-3" />
                    Souris
                  </Label>
                  <Input
                    id="mouse_problem"
                    value={reportData.mouse_problem}
                    onChange={(e) => updateReportData('mouse_problem', e.target.value)}
                    placeholder="ex: Clic droit défectueux"
                    className="border-gray-400 rounded-sm h-8 text-sm"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="motherboard_problem" className="flex items-center gap-1 text-sm">
                    <AlertTriangle className="h-3 w-3" />
                    Carte Mère
                  </Label>
                  <Input
                    id="motherboard_problem"
                    value={reportData.motherboard_problem}
                    onChange={(e) => updateReportData('motherboard_problem', e.target.value)}
                    placeholder="ex: Problème de démarrage"
                    className="border-gray-400 rounded-sm h-8 text-sm"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="loss_problem" className="flex items-center gap-1 text-sm">
                    <AlertTriangle className="h-3 w-3" />
                    Perte
                  </Label>
                  <Input
                    id="loss_problem"
                    value={reportData.loss_problem}
                    onChange={(e) => updateReportData('loss_problem', e.target.value)}
                    placeholder="ex: Équipement perdu"
                    className="border-gray-400 rounded-sm h-8 text-sm"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="theft_problem" className="flex items-center gap-1 text-sm">
                    <AlertTriangle className="h-3 w-3" />
                    Vol
                  </Label>
                  <Input
                    id="theft_problem"
                    value={reportData.theft_problem}
                    onChange={(e) => updateReportData('theft_problem', e.target.value)}
                    placeholder="ex: Équipement volé"
                    className="border-gray-400 rounded-sm h-8 text-sm"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="other_problem" className="flex items-center gap-1 text-sm">
                  <AlertTriangle className="h-3 w-3" />
                  Autre Problème
                </Label>
                <Input
                  id="other_problem"
                  value={reportData.other_problem}
                  onChange={(e) => updateReportData('other_problem', e.target.value)}
                  placeholder="ex: Défaut de charge, problème de batterie"
                  className="border-gray-400 rounded-sm h-8 text-sm"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="comments" className="flex items-center gap-1 text-sm">
                  <FileText className="h-3 w-3" />
                  Commentaires Additionnels
                </Label>
                <Textarea
                  id="comments"
                  value={reportData.comments}
                  onChange={(e) => updateReportData('comments', e.target.value)}
                  placeholder="Commentaires détaillés sur l'état du matériel..."
                  rows={3}
                  className="border-gray-400 rounded-sm resize-none text-sm"
                />
              </div>
            </div>
          )}
        </DialogBody>
        
        <DialogFooter>
          <div className="flex items-center justify-between w-full">
            <Button 
              type="button" 
              variant="outline" 
              onClick={resetDialog} 
              className="rounded-sm"
            >
              Annuler
            </Button>
            
            <Button 
              type="button" 
              onClick={generatePDF}
              disabled={isGeneratingPDF || !selectedAssignment || !selectedUser}
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGeneratingPDF && <Loader className="h-4 w-4 animate-spin" />}
              {isGeneratingPDF ? 'Génération...' : (
                <>
                  <Download className="h-4 w-4" />
                  Générer PDF
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
} 
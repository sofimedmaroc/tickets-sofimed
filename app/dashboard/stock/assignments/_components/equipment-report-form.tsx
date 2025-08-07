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
import { 
  FileText, 
  Download, 
  Loader, 
  User, 
  Package, 
  Search,
  X
} from "lucide-react"
import toast from "react-hot-toast"
import { getStockAssignments, searchUsersForAssignment } from "../_actions"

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
  model_name: string
  model_number: string
  brand: string
  model: string
  category_name: string
  category_icon: string
  user_name: string
  user_email: string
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

export function EquipmentReportForm() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false)
  const [assignments, setAssignments] = useState<StockAssignment[]>([])
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [selectedAssignment, setSelectedAssignment] = useState<StockAssignment | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [showUserSearch, setShowUserSearch] = useState(false)
  const [showMaterialSearch, setShowMaterialSearch] = useState(false)
  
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
    setSelectedUser(user)
    setSelectedAssignment(null) // Reset material selection
    setSearchQuery(user.full_name)
    setSearchResults([])
    setShowUserSearch(false)
  }

  const handleMaterialSelect = (assignment: StockAssignment) => {
    setSelectedAssignment(assignment)
    setShowMaterialSearch(false)
  }

  const userAssignments = selectedUser 
    ? assignments.filter(assignment => assignment.user_id === selectedUser.id)
    : []

  const updateReportData = (field: string, value: string) => {
    setReportData(prev => ({ ...prev, [field]: value }))
  }

  const generateReport = async (format: 'pdf' | 'docx' | 'docx-template') => {
    if (!selectedAssignment || !selectedUser) {
      toast.error("Veuillez sélectionner un utilisateur et un équipement")
      return
    }

    setIsGeneratingPDF(true)
    
    try {
      const reportPayload = {
        user: selectedUser,
        assignment: selectedAssignment,
        problems: reportData,
        report_date: new Date().toISOString(),
        report_type: 'equipment_condition'
      }

      let endpoint: string
      let formatName: string
      
      switch (format) {
        case 'pdf':
          endpoint = '/api/generate-equipment-report-pdf'
          formatName = 'PDF'
          break
        case 'docx':
          endpoint = '/api/generate-equipment-report-docx'
          formatName = 'DOCX'
          break
        case 'docx-template':
          endpoint = '/api/generate-equipment-report-docx-template'
          formatName = 'DOCX Template'
          break
        default:
          throw new Error('Invalid format')
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(reportPayload),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || `Failed to generate ${formatName}`)
      }

      const result = await response.json()
      
      if (result.success) {
        // Download the file immediately
        const fileData = atob(format === 'pdf' ? result.pdfBuffer : result.docxBuffer)
        const fileArray = new Uint8Array(fileData.length)
        for (let i = 0; i < fileData.length; i++) {
          fileArray[i] = fileData.charCodeAt(i)
        }
        
        const mimeType = format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        const blob = new Blob([fileArray], { type: mimeType })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = result.filename
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
        
        // Also show the Supabase storage URL
        console.log(`${formatName} uploaded to Supabase:`, result.downloadUrl)
      } else {
        throw new Error(result.error || `Failed to generate ${formatName}`)
      }

      toast.success(`Rapport ${formatName} généré avec succès!`)
      resetDialog()
      
    } catch (error) {
      console.error(`Error generating ${format}:`, error)
      toast.error(`Erreur lors de la génération du rapport`)
    } finally {
      setIsGeneratingPDF(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setSelectedUser(null)
    setSelectedAssignment(null)
    setSearchQuery("")
    setSearchResults([])
    setShowUserSearch(false)
    setShowMaterialSearch(false)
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
      
      <DialogContent className="sm:max-w-[800px] max-h-[95vh] overflow-y-auto p-0">
        <div className="bg-white p-6 font-sans text-sm leading-tight">
          {/* Header Section */}
          <div className="grid grid-cols-[1fr_2fr_1fr] border border-black">
            <div className="flex items-center justify-center p-2 border-r border-black">
              <div className="w-20 h-8 bg-gray-800 rounded flex items-center justify-center text-white text-xs">
                LOGO
              </div>
            </div>
            <div className="flex flex-col items-center justify-center p-2 border-r border-black">
              <h2 className="text-base font-bold text-center">CONVENTION RELATIVE À L&apos;ETAT DES LIEU DU MATÉRIEL DE TRAVAIL</h2>
              <p className="text-xs italic mt-1">Fiche d&apos;observation</p>
            </div>
            <div className="flex flex-col justify-center p-2 text-xs space-y-1">
              <p>Code: RH05</p>
              <p>Version: A</p>
              <div className="flex items-center justify-end gap-2">
                <Label htmlFor="report-date" className="font-normal">
                  Date :
                </Label>
                <Input 
                  id="report-date" 
                  type="date" 
                  className="w-fit text-sm border-none bg-transparent p-0 h-auto" 
                  defaultValue={new Date().toISOString().split('T')[0]} 
                />
              </div>
            </div>
          </div>

          {/* Personal Information */}
          <div className="border-b border-black py-2 px-1 font-bold bg-gray-100">Information personnelle</div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="user-name" className="font-normal">Non & Prénom :</Label>
            </div>
            <div className="flex items-center p-1 h-8 relative">
              <div 
                className="w-full cursor-pointer text-left"
                onClick={() => setShowUserSearch(true)}
              >
                {selectedUser ? selectedUser.full_name : "Cliquez pour sélectionner..."}
              </div>
              {showUserSearch && (
                <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded shadow-lg z-50 max-h-48 overflow-y-auto">
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Rechercher un utilisateur..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-8"
                      />
                    </div>
                  </div>
                  <div className="max-h-36 overflow-y-auto">
                    {searchResults.map((user) => (
                      <div
                        key={user.id}
                        onClick={() => handleUserSelect(user)}
                        className="p-2 hover:bg-gray-100 cursor-pointer border-b last:border-b-0"
                      >
                        <div className="font-medium text-sm">{user.full_name}</div>
                        <div className="text-xs text-gray-600">{user.email}</div>
                        <div className="text-xs text-gray-600">{user.department} • {user.subsidiary}</div>
                      </div>
                    ))}
                  </div>
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowUserSearch(false)}
                      className="w-full"
                    >
                      <X className="h-4 w-4 mr-1" />
                      Fermer
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="department" className="font-normal">Département :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="department" 
                value={selectedUser?.department || ""} 
                readOnly 
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="function" className="font-normal">Fonction :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="function" 
                value={selectedUser?.role || ""} 
                readOnly 
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="phone" className="font-normal">Numero tél :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="phone" 
                value={selectedUser?.email || ""} 
                readOnly 
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>

          {/* Material Information */}
          <div className="border-b border-black py-2 px-1 font-bold bg-gray-100 mt-4">Information sur le matériel:</div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="material" className="font-normal">Matériel :</Label>
            </div>
            <div className="flex items-center p-1 h-8 relative">
              <div 
                className="w-full cursor-pointer text-left"
                onClick={() => selectedUser && setShowMaterialSearch(true)}
              >
                {selectedAssignment ? selectedAssignment.model_name : "Sélectionnez d'abord un utilisateur..."}
              </div>
              {showMaterialSearch && selectedUser && (
                <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded shadow-lg z-50 max-h-48 overflow-y-auto">
                  <div className="p-2 border-b">
                    <div className="text-sm font-medium">Équipements assignés à {selectedUser.full_name}</div>
                  </div>
                  <div className="max-h-36 overflow-y-auto">
                    {userAssignments.map((assignment) => (
                      <div
                        key={assignment.id}
                        onClick={() => handleMaterialSelect(assignment)}
                        className="p-2 hover:bg-gray-100 cursor-pointer border-b last:border-b-0"
                      >
                        <div className="font-medium text-sm">{assignment.model_name}</div>
                        <div className="text-xs text-gray-600">{assignment.brand} {assignment.model}</div>
                        <div className="text-xs text-gray-600">S/N: {assignment.serial_number || 'N/A'}</div>
                      </div>
                    ))}
                  </div>
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowMaterialSearch(false)}
                      className="w-full"
                    >
                      <X className="h-4 w-4 mr-1" />
                      Fermer
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="serial-imei" className="font-normal">N° serie / IMEI :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="serial-imei" 
                value={selectedAssignment?.serial_number || ""} 
                readOnly 
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="function-date" className="font-normal">Date de mise en fonction :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="function-date" 
                value={selectedAssignment ? new Date(selectedAssignment.assigned_date).toLocaleDateString('fr-FR') : ""} 
                readOnly 
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="internet-ref" className="font-normal">Référence internet :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="internet-ref" 
                value={selectedAssignment?.model_number || ""} 
                readOnly 
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>

          {/* Problem Detected */}
          <div className="border-b border-black py-2 px-1 font-bold bg-gray-100 mt-4">Problème détecté sur le matériel</div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="screen-problem" className="font-normal">Ecran :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="screen-problem" 
                value={reportData.screen_problem}
                onChange={(e) => updateReportData('screen_problem', e.target.value)}
                placeholder="e.g., PROBLEME DE LA TACTILE ET D'ECRAN" 
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="keyboard-problem" className="font-normal">Clavier :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="keyboard-problem" 
                value={reportData.keyboard_problem}
                onChange={(e) => updateReportData('keyboard_problem', e.target.value)}
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="mouse-problem" className="font-normal">Souris :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="mouse-problem" 
                value={reportData.mouse_problem}
                onChange={(e) => updateReportData('mouse_problem', e.target.value)}
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="loss-problem" className="font-normal">Perte :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="loss-problem" 
                value={reportData.loss_problem}
                onChange={(e) => updateReportData('loss_problem', e.target.value)}
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="theft-problem" className="font-normal">Vole :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="theft-problem" 
                value={reportData.theft_problem}
                onChange={(e) => updateReportData('theft_problem', e.target.value)}
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="motherboard-problem" className="font-normal">Carte mère :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="motherboard-problem" 
                value={reportData.motherboard_problem}
                onChange={(e) => updateReportData('motherboard_problem', e.target.value)}
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_2fr] border-b border-black">
            <div className="flex items-center p-1 border-r border-black h-8">
              <Label htmlFor="other-problem" className="font-normal">Autre :</Label>
            </div>
            <div className="flex items-center p-1 h-8">
              <Input 
                id="other-problem" 
                value={reportData.other_problem}
                onChange={(e) => updateReportData('other_problem', e.target.value)}
                placeholder="e.g., DEFAUT DE CHARGE" 
                className="border-none bg-transparent p-0 h-auto" 
              />
            </div>
          </div>

          {/* Comments */}
          <div className="border-b border-black py-2 px-1 font-bold bg-gray-100 mt-4">Commentaires</div>
          <div className="border border-blue-500 p-1 min-h-[120px]">
            <Textarea 
              id="comments" 
              value={reportData.comments}
              onChange={(e) => updateReportData('comments', e.target.value)}
              placeholder="" 
              className="border-none bg-transparent p-0 h-full resize-none focus-visible:ring-0 focus-visible:ring-offset-0" 
            />
          </div>

          {/* Footer Signatures */}
          <div className="grid grid-cols-2 gap-8 pt-12 text-sm">
            <div className="space-y-4">
              <p>L&apos;employer,</p>
              <p className="text-muted-foreground text-xs">(précédé de la mention manuscrite &quot;lu et approuvé&quot;).</p>
              <div className="border-b border-black w-48 h-6" />
            </div>
            <div className="space-y-4 text-right">
              <p>Fait à Casablanca, le {new Date().toLocaleDateString('fr-FR')}</p>
              <p>Le responsable.</p>
              <div className="border-b border-black w-48 h-6 ml-auto" />
            </div>
          </div>
        </div>

                 {/* Action Buttons */}
         <div className="p-4 border-t flex justify-end gap-2">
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
             onClick={() => generateReport('pdf')}
             disabled={isGeneratingPDF || !selectedAssignment || !selectedUser}
             className="bg-blue-600 text-white hover:bg-blue-700 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
           >
             {isGeneratingPDF && <Loader className="h-4 w-4 animate-spin" />}
             {isGeneratingPDF ? 'Génération...' : (
               <>
                 <Download className="h-4 w-4" />
                 Générer PDF
               </>
             )}
           </Button>
           
                       <Button 
              type="button" 
              onClick={() => generateReport('docx')}
              disabled={isGeneratingPDF || !selectedAssignment || !selectedUser}
              className="bg-green-600 text-white hover:bg-green-700 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGeneratingPDF && <Loader className="h-4 w-4 animate-spin" />}
              {isGeneratingPDF ? 'Génération...' : (
                <>
                  <Download className="h-4 w-4" />
                  Générer DOCX
                </>
              )}
            </Button>
            
            <Button 
              type="button" 
              onClick={() => generateReport('docx-template')}
              disabled={isGeneratingPDF || !selectedAssignment || !selectedUser}
              className="bg-purple-600 text-white hover:bg-purple-700 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGeneratingPDF && <Loader className="h-4 w-4 animate-spin" />}
              {isGeneratingPDF ? 'Génération...' : (
                <>
                  <Download className="h-4 w-4" />
                  Template DOCX
                </>
              )}
            </Button>
         </div>
      </DialogContent>
    </Dialog>
  )
} 
"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { 
  FileText, 
  Loader, 
  Search,
  X,
  FileDown
} from "lucide-react"
import toast from "react-hot-toast"
import { getEquipmentReportFormEquipmentData } from "@/lib/equipment-report-assignment"
import { withTimeout } from "@/lib/with-timeout"
import {
  createEquipmentReport,
  getEquipmentReportAssignments,
  getSubsidiaryLogo,
  searchEquipmentReportUsers,
} from "../_actions"

interface StockAssignment {
  assignment_id: string
  user_id: string
  assigned_at: string | null
  assigned_date: string
  is_historical: boolean
  equipment_number: string | null
  serial_number: string | null
  imei_1: string | null
  imei_2: string | null
  equipment_name: string
  brand: string
  model: string
  model_number: string
}

interface User {
  id: string
  full_name: string
  department: string | null
  job_title: string | null
  phone_number: string | null
  subsidiary: string
}

interface FormData {
  userName?: string
  userDepartment?: string
  userJobTitle?: string
  userPhoneNumber?: string
  equipmentName?: string
  equipmentSerial?: string
  equipmentModel?: string
  screenProblem?: string
  keyboardProblem?: string
  mouseProblem?: string
  lossProblem?: string
  theftProblem?: string
  motherboardProblem?: string
  otherProblem?: string
  comments?: string
  currentDate?: string
}

export default function EquipmentReportForm() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false)
  const [assignments, setAssignments] = useState<StockAssignment[]>([])
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [selectedAssignment, setSelectedAssignment] = useState<StockAssignment | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [hasCompletedUserSearch, setHasCompletedUserSearch] = useState(false)
  const [showUserSearch, setShowUserSearch] = useState(false)
  const [showMaterialSearch, setShowMaterialSearch] = useState(false)
  
  // Logo state
  const [subsidiaryLogo, setSubsidiaryLogo] = useState<string | null>(null)
  const [isLoadingLogo, setIsLoadingLogo] = useState(false)
  
  // Report form data
  const [reportData, setReportData] = useState<FormData>({
    userName: '',
    userDepartment: '',
    userJobTitle: '',
    userPhoneNumber: '',
    equipmentName: '',
    equipmentSerial: '',
    equipmentModel: '',
    screenProblem: '',
    keyboardProblem: '',
    mouseProblem: '',
    lossProblem: '',
    theftProblem: '',
    motherboardProblem: '',
    otherProblem: '',
    comments: '',
    currentDate: new Date().toISOString().split('T')[0]
  })

  // Search users when query changes
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([])
      setIsSearching(false)
      setHasCompletedUserSearch(false)
      return
    }

    let active = true
    const timeoutId = setTimeout(async () => {
      const requestStartedAt = Date.now()
      console.info('[equipment-report-search]', {
        event: 'client_dispatched',
        queryLength: searchQuery.trim().length,
      })
      try {
        const results = await withTimeout(
          searchEquipmentReportUsers(searchQuery),
          10_000,
          'Equipment report user search timed out',
        )
        console.info('[equipment-report-search]', {
          event: 'client_received',
          resultCount: results.length,
          durationMs: Date.now() - requestStartedAt,
        })
        if (active) {
          setSearchResults(results)
          setHasCompletedUserSearch(true)
        }
      } catch (error) {
        console.warn('[equipment-report-search]', {
          event: 'client_failed',
          errorName: error instanceof Error ? error.name : 'UnknownError',
          durationMs: Date.now() - requestStartedAt,
        })
        if (active) {
          setSearchResults([])
          setHasCompletedUserSearch(true)
          toast.error('Impossible de rechercher les collaborateurs')
        }
      } finally {
        if (active) setIsSearching(false)
      }
    }, 300)

    return () => {
      active = false
      clearTimeout(timeoutId)
    }
  }, [searchQuery])

  const updateUserSearchQuery = (query: string) => {
    setSearchQuery(query)
    setSearchResults([])
    setHasCompletedUserSearch(false)
    setIsSearching(query.trim().length >= 2)
  }

  const loadAssignments = async (userId: string) => {
    setIsLoadingAssignments(true)
    try {
      const data = await getEquipmentReportAssignments(userId)
      setAssignments(data)
    } catch (error) {
      console.error('Error loading assignments:', error)
      setAssignments([])
      toast.error('Impossible de charger les matériels affectés')
    } finally {
      setIsLoadingAssignments(false)
    }
  }

  const fetchSubsidiaryLogo = async (subsidiaryName: string) => {
    if (!subsidiaryName) {
      setSubsidiaryLogo(null)
      return
    }

    setIsLoadingLogo(true)
    try {
      const logoUrl = await getSubsidiaryLogo(subsidiaryName)
      setSubsidiaryLogo(logoUrl)
    } catch (error) {
      console.error('Error fetching subsidiary logo:', error)
      setSubsidiaryLogo(null)
    } finally {
      setIsLoadingLogo(false)
    }
  }

  const handleUserSelect = (user: User) => {
    setSelectedUser(user)
    setSelectedAssignment(null) // Reset material selection
    setAssignments([])
    setSearchQuery('')
    setSearchResults([])
    setShowUserSearch(false)
    
    // Populate report data with user information
    setReportData(prev => ({
      ...prev,
      userName: user.full_name || '',
      userDepartment: user.department || '',
      userJobTitle: user.job_title || '',
      userPhoneNumber: user.phone_number || '',
      // Reset equipment data when user changes
      equipmentName: '',
      equipmentSerial: '',
      equipmentModel: ''
    }))

    void loadAssignments(user.id)

    // Fetch subsidiary logo
    fetchSubsidiaryLogo(user.subsidiary)
  }

  const handleMaterialSelect = (assignment: StockAssignment) => {
    setSelectedAssignment(assignment)
    setShowMaterialSearch(false)
    const equipmentData = getEquipmentReportFormEquipmentData(assignment)

    setReportData(prev => ({
      ...prev,
      ...equipmentData,
    }))
  }

  const userAssignments = selectedUser 
    ? assignments.filter(assignment => assignment.user_id === selectedUser.id)
    : []

  const updateReportData = (field: keyof FormData, value: string) => {
    setReportData(prev => ({ ...prev, [field]: value }))
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setSelectedUser(null)
    setSelectedAssignment(null)
    setSearchQuery("")
    setSearchResults([])
    setShowUserSearch(false)
    setShowMaterialSearch(false)
    setSubsidiaryLogo(null)
    setIsLoadingLogo(false)
    setReportData({
      userName: '',
      userDepartment: '',
      userJobTitle: '',
      userPhoneNumber: '',
      equipmentName: '',
      equipmentSerial: '',
      equipmentModel: '',
      screenProblem: '',
      keyboardProblem: '',
      mouseProblem: '',
      lossProblem: '',
      theftProblem: '',
      motherboardProblem: '',
      otherProblem: '',
      comments: '',
      currentDate: new Date().toISOString().split('T')[0]
    })
  }

  const generatePDF = async () => {
    if (!selectedAssignment || !selectedUser) {
      toast.error("Veuillez sélectionner un utilisateur et un équipement")
      return
    }

    setIsGeneratingPDF(true)
    
    try {
      const transformedData = {
        username: selectedUser.full_name,
        subsidiary_name: selectedUser.subsidiary || '',
        societe: selectedUser.subsidiary || '',
        user_dept: selectedUser.department || '',
        user_job_title: selectedUser.job_title || '',
        user_phone_number: selectedUser.phone_number || '',
        equipment_name: selectedAssignment.equipment_name,
        equipment_serial: reportData.equipmentSerial || '',
        // The schema has no commissioning date; do not substitute the assignment date.
        assignment_date: '',
        // The official template's reference field maps to the linked physical asset number.
        equipment_model: selectedAssignment.equipment_number || selectedAssignment.model_number || '',
        screen_problem: reportData.screenProblem || '',
        keyboard_problem: reportData.keyboardProblem || '',
        mouse_problem: reportData.mouseProblem || '',
        loss_problem: reportData.lossProblem || '',
        theft_problem: reportData.theftProblem || '',
        motherboard_problem: reportData.motherboardProblem || '',
        other_problem: reportData.otherProblem || '',
        comment: reportData.comments || '',
        date: reportData.currentDate || '',
      }

      const response = await fetch('/api/templates/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          templateName: 'equipment-state-official-dynamic.docx',
          data: transformedData,
          outputFormat: 'pdf',
          uploadToSupabase: true,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Échec de la génération du PDF officiel')
      }

      const result = await response.json()
      if (!result.files?.pdf || !result.supabaseUpload?.filePath) {
        throw new Error('Le PDF officiel ou son stockage privé est indisponible')
      }

      const formData = new FormData()

      formData.append('user_id', selectedUser.id)
      formData.append('user_name', selectedUser.full_name)
      formData.append('user_department', selectedUser.department || '')
      formData.append('user_subsidiary', selectedUser.subsidiary)

      formData.append('assignment_id', selectedAssignment.assignment_id)
      formData.append('equipment_name', selectedAssignment.equipment_name)
      formData.append('equipment_serial', reportData.equipmentSerial || '')
      formData.append('equipment_model', selectedAssignment.equipment_number || selectedAssignment.model_number || '')
      formData.append('assignment_date', selectedAssignment.assigned_date)

      formData.append('screen_problem', reportData.screenProblem || '')
      formData.append('keyboard_problem', reportData.keyboardProblem || '')
      formData.append('mouse_problem', reportData.mouseProblem || '')
      formData.append('loss_problem', reportData.lossProblem || '')
      formData.append('theft_problem', reportData.theftProblem || '')
      formData.append('motherboard_problem', reportData.motherboardProblem || '')
      formData.append('other_problem', reportData.otherProblem || '')

      formData.append('comments', reportData.comments || '')
      formData.append('report_current_date', reportData.currentDate || '')

      formData.append('pdf_file_path', result.supabaseUpload.filePath)
      formData.append('pdf_file_name', result.supabaseUpload.fileName)

      try {
        const dbResult = await createEquipmentReport(formData)
        if (!dbResult.success) {
          console.error('Failed to save report to database:', dbResult.error)
          toast.error('PDF généré, mais l’enregistrement du rapport a échoué')
        }
      } catch (dbError) {
        console.error('Database save error:', dbError)
        toast.error('PDF généré, mais l’enregistrement du rapport a échoué')
      }

      window.open(`/api/templates/download/${result.files.pdf.filename}`)
      toast.success('PDF officiel généré et sauvegardé')
      resetDialog()
    } catch (error) {
      console.error('Error generating PDF:', error)
      toast.error(error instanceof Error ? error.message : 'Erreur lors de la génération du PDF officiel')
    } finally {
      setIsGeneratingPDF(false)
    }
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <FileText className="h-4 w-4" />
          Générer Rapport
        </Button>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-[900px] max-h-[95vh] overflow-y-auto p-0">
        <div className="p-4 border-b">
          <DialogHeader>
            <DialogTitle>Générer un rapport d&apos;équipement</DialogTitle>
            <DialogDescription>
              Remplissez le formulaire ci-dessous pour générer un rapport
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Form Preview */}
        <div className="p-4">
          <div className="max-h-[70vh] overflow-y-auto border rounded-md">
            <EquipmentConditionForm 
              data={reportData}
              onChange={(field, value) => updateReportData(field, value)}
              readOnly={false}
              selectedUser={selectedUser}
              selectedAssignment={selectedAssignment}
              onUserSelect={handleUserSelect}
              onAssignmentSelect={handleMaterialSelect}
              showUserSearch={showUserSearch}
              setShowUserSearch={setShowUserSearch}
              showMaterialSearch={showMaterialSearch}
              setShowMaterialSearch={setShowMaterialSearch}
              searchQuery={searchQuery}
              onUserSearchQueryChange={updateUserSearchQuery}
              searchResults={searchResults}
              isSearching={isSearching}
              hasCompletedUserSearch={hasCompletedUserSearch}
              userAssignments={userAssignments}
              isLoadingAssignments={isLoadingAssignments}
              subsidiaryLogo={subsidiaryLogo}
              isLoadingLogo={isLoadingLogo}
            />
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
            onClick={generatePDF}
            disabled={isGeneratingPDF || !selectedAssignment || !selectedUser}
            className="bg-green-600 text-white hover:bg-green-700 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isGeneratingPDF ? (
              <>
                <Loader className="h-4 w-4 animate-spin" />
                Génération...
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" />
                Télécharger PDF
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// EquipmentConditionForm Component
interface EquipmentConditionFormProps {
  data?: FormData
  onChange?: (field: keyof FormData, value: string) => void
  readOnly?: boolean
  selectedUser?: User | null
  selectedAssignment?: StockAssignment | null
  onUserSelect?: (user: User) => void
  onAssignmentSelect?: (assignment: StockAssignment) => void
  showUserSearch?: boolean
  setShowUserSearch?: (show: boolean) => void
  showMaterialSearch?: boolean
  setShowMaterialSearch?: (show: boolean) => void
  searchQuery?: string
  onUserSearchQueryChange?: (query: string) => void
  searchResults?: User[]
  isSearching?: boolean
  hasCompletedUserSearch?: boolean
  userAssignments?: StockAssignment[]
  isLoadingAssignments?: boolean
  subsidiaryLogo?: string | null
  isLoadingLogo?: boolean
}

function EquipmentConditionForm({ 
  data = {}, 
  onChange,
  readOnly = false,
  selectedUser,
  selectedAssignment,
  onUserSelect,
  onAssignmentSelect,
  showUserSearch = false,
  setShowUserSearch,
  showMaterialSearch = false,
  setShowMaterialSearch,
  searchQuery = "",
  onUserSearchQueryChange,
  searchResults = [],
  isSearching = false,
  hasCompletedUserSearch = false,
  userAssignments = [],
  isLoadingAssignments = false,
  subsidiaryLogo = null,
  isLoadingLogo = false
}: EquipmentConditionFormProps) {
  const updateField = (field: keyof FormData, value: string) => {
    if (onChange && !readOnly) {
      onChange(field, value)
    }
  }

  return (
    <div className="max-w-4xl mx-auto p-4 bg-white font-sans text-sm">
      {/* Header */}
      <div className="border border-black mb-4">
        <div className="flex">
          <div className="border-r border-black p-3 w-56 flex items-center justify-center">
            {isLoadingLogo ? (
              <div className="flex items-center justify-center">
                <Loader className="h-6 w-6 animate-spin text-blue-600" />
                <span className="ml-2 text-blue-600 font-medium text-sm">Loading logo...</span>
              </div>
            ) : subsidiaryLogo ? (
              <img 
                src={subsidiaryLogo} 
                alt="Company Logo" 
                className="max-h-16 max-w-48 object-contain"
                onError={(e) => {
                  console.error('Error loading logo:', e)
                  e.currentTarget.style.display = 'none'
                }}
              />
            ) : (
              <div className="text-blue-600 font-medium text-sm">
                [LOGO PLACEHOLDER]
              </div>
            )}
          </div>
          <div className="flex-1 p-3 flex items-center justify-center">
            <h1 className="font-bold text-base text-center leading-tight">
              CONVENTION RELATIVE À L&apos;ÉTAT DES LIEU<br />
              DU MATÉRIEL DE TRAVAIL
            </h1>
          </div>
          <div className="border-l border-black p-3 w-40">
            <div className="text-xs leading-tight">
              <div>Code : RH05</div>
              <div>Version : A</div>
              <div>Date :</div>
              <div className="text-xs opacity-70">(EXPORT_DATE)</div>
            </div>
          </div>
        </div>
      </div>

      {/* Personal Information Section */}
      <div className="mb-4">
        <div className="bg-blue-50 px-2 py-1 mb-1 flex items-center gap-1">
          <h2 className="font-bold text-sm">
            Information <span className="underline">personnelle</span>
          </h2>
        </div>
        <table className="w-full border-collapse border border-black border">
          <tbody>
            <tr>
              <td className="border-r border-black p-2 w-40 font-bold">
                <span className="underline">Nom & Prénom</span> :
              </td>
              <td className="p-2">
                {readOnly ? (
                  <span>{data.userName || '{USER_NAME}'}</span>
                ) : (
                  <div className="relative">
                    <div 
                      className="w-full cursor-pointer text-left p-1  rounded hover:bg-gray-100"
                      onClick={() => setShowUserSearch?.(!showUserSearch)}
                    >
                      {selectedUser ? (
                        <div>
                          <div className="font-medium">{selectedUser.full_name}</div>
                          {/* <div className="text-xs text-gray-600">{selectedUser.email}</div> */}
                        </div>
                      ) : (
                        <div className="text-gray-500">Sélectionner un utilisateur...</div>
                      )}
                    </div>
                    {showUserSearch && (
                      <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded shadow-lg z-50 max-h-48 overflow-y-auto">
                        <div className="p-2 border-b">
                          <div className="relative">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                            <Input
                              placeholder="Rechercher un utilisateur..."
                              value={searchQuery}
                              onChange={(e) => onUserSearchQueryChange?.(e.target.value)}
                              className="pl-8"
                            />
                          </div>
                        </div>
                        <div className="max-h-36 overflow-y-auto">
                          {isSearching ? (
                            <div className="p-3 text-sm text-gray-500">Recherche…</div>
                          ) : searchQuery.trim().length < 2 ? (
                            <div className="p-3 text-sm text-gray-500">Saisissez au moins 2 caractères.</div>
                          ) : !hasCompletedUserSearch ? (
                            <div className="p-3 text-sm text-gray-500">Recherche…</div>
                          ) : searchResults.length === 0 ? (
                            <div className="p-3 text-sm text-gray-500">Aucun collaborateur trouvé.</div>
                          ) : searchResults.map((user) => (
                            <div
                              key={user.id}
                              onClick={() => onUserSelect?.(user)}
                              className="p-2 hover:bg-gray-100 cursor-pointer border-b last:border-b-0"
                            >
                              <div className="font-medium text-sm">{user.full_name}</div>
                              <div className="text-xs text-gray-600">
                                {[user.job_title, user.department, user.phone_number, user.subsidiary]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="p-2 border-t">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowUserSearch?.(false)}
                            className="w-full"
                          >
                            <X className="h-4 w-4 mr-1" />
                            Fermer
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </td>
            </tr>
            <tr className="border-t border-black">
              <td className="border-r border-black p-2 font-bold">
                Département :
              </td>
              <td className="p-2">
                <span>{data.userDepartment}</span>
              </td>
            </tr>
            <tr className="border-t border-black">
              <td className="border-r border-black p-2 font-bold">
                <span className="underline">Fonction</span> :
              </td>
              <td className="p-2">
                <span>{data.userJobTitle}</span>
              </td>
            </tr>
            <tr className="border-t border-black">
              <td className="border-r border-black p-2 font-bold">
                Numéro tél :
              </td>
              <td className="p-2">
                <span>{data.userPhoneNumber}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Equipment Information Section */}
      <div className="mb-4">
        <div className="bg-blue-50 px-2 py-1 mb-1">
          <h2 className="font-bold text-sm">Information sur le matériel:</h2>
        </div>
        <table className="w-full border-collapse border border-black ">
          <tbody>
            <tr>
              <td className="border-r border-black p-2 w-40 font-bold">
                Matériel :
              </td>
              <td className="p-2">
                {readOnly ? (
                  <span>{data.equipmentName || '{EQUIPMENT_NAME}'}</span>
                ) : (
                  <div className="relative">
                    <div 
                      className="w-full cursor-pointer text-left p-1   rounded hover:bg-gray-100"
                      onClick={() => selectedUser && setShowMaterialSearch?.(!showMaterialSearch)}
                    >
                      {selectedAssignment ? (
                        <div>
                          <div className="font-medium">{selectedAssignment.equipment_name}</div>
                          {selectedAssignment.is_historical && (
                            <span className="mt-1 inline-block rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
                              Historique à rapprocher
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="text-gray-500">
                          {selectedUser ? "Sélectionner un équipement..." : "Sélectionnez d'abord un utilisateur..."}
                        </div>
                      )}
                    </div>
                    {showMaterialSearch && selectedUser && (
                      <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded shadow-lg z-50 max-h-48 overflow-y-auto">
                        <div className="p-2 border-b">
                          <div className="text-sm font-medium">Équipements assignés à {selectedUser.full_name}</div>
                        </div>
                        <div className="max-h-36 overflow-y-auto">
                          {isLoadingAssignments ? (
                            <div className="p-3 text-sm text-gray-500">Chargement des matériels affectés…</div>
                          ) : userAssignments.length === 0 ? (
                            <div className="p-3 text-sm text-gray-500">Aucun matériel affecté disponible.</div>
                          ) : userAssignments.map((assignment) => (
                            <div
                              key={assignment.assignment_id}
                              onClick={() => onAssignmentSelect?.(assignment)}
                              className="p-2 hover:bg-gray-100 cursor-pointer border-b last:border-b-0"
                            >
                              <div className="font-medium text-sm">{assignment.equipment_name}</div>
                              {assignment.is_historical && (
                                <span className="mt-1 inline-block rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
                                  Historique à rapprocher
                                </span>
                              )}
                              <div className="text-xs text-gray-600">
                                {[assignment.brand, assignment.model].filter(Boolean).join(' ')}
                              </div>
                              <div className="text-xs text-gray-600">
                                {[assignment.equipment_number, assignment.serial_number, assignment.imei_1, assignment.imei_2]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="p-2 border-t">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowMaterialSearch?.(false)}
                            className="w-full"
                          >
                            <X className="h-4 w-4 mr-1" />
                            Fermer
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </td>
            </tr>
            <tr className="border-t border-black">
              <td className="border-r border-black p-2 font-bold">
                N° <span className="underline">série</span> / <span className="underline">IMEI</span> :
              </td>
              <td className="p-2">
                <span>{data.equipmentSerial}</span>
              </td>
            </tr>
            <tr className="border-t border-black">
              <td className="border-r border-black p-2 font-bold">
                Date de mise en <span className="underline">fonction</span> :
              </td>
              <td className="p-2">
                <span className="text-gray-500">Non renseignée</span>
              </td>
            </tr>
            <tr className="border-t border-black">
              <td className="border-r border-black p-2 font-bold">
                Référence <span className="underline">internet</span> :
              </td>
              <td className="p-2">
                <span>{data.equipmentModel}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Problems Section */}
      <div className="mb-4">
        <div className="bg-blue-50 px-2 py-1 mb-1">
          <h2 className="font-bold text-sm">
            <span className="underline">Problème</span> <span className="underline">détecté</span> sur le matériel
          </h2>
        </div>
        <table className="w-full border-collapse border border-black border">
          <tbody>
            {[
              { key: 'screenProblem', label: 'Écran :', placeholder: 'e.g., PROBLEME DE LA TACTILE ET D\'ECRAN' },
              { key: 'keyboardProblem', label: 'Clavier :', placeholder: '' },
              { key: 'mouseProblem', label: 'Souris :', placeholder: '', underline: true },
              { key: 'lossProblem', label: 'Perte :', placeholder: '', underline: true },
              { key: 'theftProblem', label: 'Vole :', placeholder: '' },
              { key: 'motherboardProblem', label: 'Carte mère :', placeholder: '' },
              { key: 'otherProblem', label: 'Autre', placeholder: 'e.g., DEFAUT DE CHARGE' }
            ].map((item, index) => (
              <tr key={item.key} className={index > 0 ? 'border-t border-black' : ''}>
                <td className="border-r border-black p-2 w-40 font-bold">
                  {item.underline ? (
                    <span className="underline">{item.label.replace(':', '')}</span>
                  ) : (
                    item.label.replace(':', '')
                  )} :
                </td>
                <td className="p-2">
                  {readOnly ? (
                    <span>{data[item.key as keyof FormData] || item.placeholder}</span>
                  ) : (
                    <Input
                      value={data[item.key as keyof FormData] as string || ''}
                      onChange={(e) => updateField(item.key as keyof FormData, e.target.value)}
                      className="border-0 p-0 h-auto shadow-none focus-visible:ring-0"
                      placeholder={item.placeholder}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Comments Section */}
      <div className="mb-4">
        <div className="bg-blue-50 px-2 py-1 mb-1">
          <h2 className="font-bold text-sm">
            <span className="underline">Commentaires</span>
          </h2>
        </div>
        <div className="border border-black p-3 min-h-32">
          {readOnly ? (
            <div className="whitespace-pre-wrap">
              {data.comments || '{COMMENTS}'}
            </div>
          ) : (
            <Textarea
              value={data.comments || ''}
              onChange={(e) => updateField('comments', e.target.value)}
              className="border-0 p-0 resize-none min-h-24 shadow-none focus-visible:ring-0"
              placeholder=""
            />
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="text-right mb-4">
        <p className="text-sm">
          Fait à Casablanca, le {data.currentDate || '{CURRENT_DATE}'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-8">
        <div>
          <p className="font-bold text-sm">
            L&apos;<span className="underline">employeur</span>,
          </p>
          <p className="text-xs mt-1">
            {'(précédé de la mention manuscrite "lu et approuvé").'}
          </p>
          <div className="h-12 mt-2"></div>
        </div>
        <div>
          <p className="font-bold text-sm">
            Le <span className="underline">responsable</span>.
          </p>
          <div className="h-12 mt-4"></div>
        </div>
      </div>
    </div>
  )
}

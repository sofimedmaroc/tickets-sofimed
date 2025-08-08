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
  X,
  Eye,
  FileDown
} from "lucide-react"
import toast from "react-hot-toast"
import { getStockAssignments, searchUsersForAssignment, getSubsidiaryLogo, createEquipmentReport } from "../_actions"

interface StockAssignment {
  // From stock_model_users view
  stock_model_id: string
  model_number: string
  model_name: string
  brand: string
  model: string
  category_name: string
  
  assignment_id: string  // This is the actual assignment ID from sa.id
  assignment_number: string
  serial_number: string
  imei_1: string
  imei_2: string
  ip_address: string
  condition: string
  status: string
  assigned_date: string
  returned_date: string
  assignment_notes: string
  
  user_id: string
  user_name: string
  user_email: string
  user_avatar: string
  user_role: string
  department: string
  subsidiary: string
  
  assignment_created_at: string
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

interface FormData {
  userName?: string
  userDepartment?: string
  userRole?: string
  userEmail?: string
  equipmentName?: string
  equipmentSerial?: string
  assignmentDate?: string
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
  const [users, setUsers] = useState<User[]>([])
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [selectedAssignment, setSelectedAssignment] = useState<StockAssignment | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [showUserSearch, setShowUserSearch] = useState(false)
  const [showMaterialSearch, setShowMaterialSearch] = useState(false)
  
  // Logo state
  const [subsidiaryLogo, setSubsidiaryLogo] = useState<string | null>(null)
  const [isLoadingLogo, setIsLoadingLogo] = useState(false)
  
  // Report form data
  const [reportData, setReportData] = useState<FormData>({
    userName: '',
    userDepartment: '',
    userRole: '',
    userEmail: '',
    equipmentName: '',
    equipmentSerial: '',
    assignmentDate: '',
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

  // Update form data when user or assignment changes
  useEffect(() => {
    if (selectedUser) {
      setReportData(prev => ({
        ...prev,
        userName: selectedUser.full_name,
        userDepartment: selectedUser.department,
        userRole: selectedUser.role,
        userEmail: selectedUser.email
      }))
    }
  }, [selectedUser])

  useEffect(() => {
    if (selectedAssignment) {
      setReportData(prev => ({
        ...prev,
        equipmentName: selectedAssignment.model_name,
        equipmentSerial: selectedAssignment.serial_number || '',
        assignmentDate: selectedAssignment.assigned_date ? new Date(selectedAssignment.assigned_date).toISOString().split('T')[0] : '',
        equipmentModel: selectedAssignment.model_number || ''
      }))
    }
  }, [selectedAssignment])

  const loadAssignments = async () => {
    try {
      const data = await getStockAssignments()
      console.log('Debug - Assignments loaded:', data)
      console.log('Debug - First assignment sample:', data[0])
      setAssignments(data)
    } catch (error) {
      console.error('Error loading assignments:', error)
    }
  }

  const loadUsers = async () => {
    try {
      const results = await searchUsersForAssignment('', 100) // Get all users
      setUsers(results)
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
    setSearchQuery(user.full_name)
    setSearchResults([])
    setShowUserSearch(false)
    
    // Populate report data with user information
    setReportData(prev => ({
      ...prev,
      userName: user.full_name || '',
      userDepartment: user.department || '',
      userRole: user.role || '',
      userEmail: user.email || '',
      // Reset equipment data when user changes
      equipmentName: '',
      equipmentSerial: '',
      assignmentDate: '',
      equipmentModel: ''
    }))

    // Fetch subsidiary logo
    fetchSubsidiaryLogo(user.subsidiary)
  }

  const handleMaterialSelect = (assignment: StockAssignment) => {
    console.log('Debug - Selected assignment object:', assignment)
    console.log('Debug - Assignment ID:', assignment.assignment_id)
    setSelectedAssignment(assignment)
    setShowMaterialSearch(false)
    
    // Populate report data with assignment information
    setReportData(prev => ({
      ...prev,
      equipmentName: assignment.model_name || '',
      equipmentSerial: assignment.serial_number || assignment.imei_1 || '',
      assignmentDate: assignment.assigned_date ? new Date(assignment.assigned_date).toISOString().split('T')[0] : '',
      equipmentModel: assignment.model_number || assignment.model || ''
    }))
  }

  const userAssignments = selectedUser 
    ? assignments.filter(assignment => assignment.user_id === selectedUser.id)
    : []

  const updateReportData = (field: keyof FormData, value: any) => {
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
      userRole: '',
      userEmail: '',
      equipmentName: '',
      equipmentSerial: '',
      assignmentDate: '',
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

  const generateFileName = () => {
    const user = selectedUser?.full_name?.replace(/\s+/g, '_') || 'Unknown'
    const equipment = selectedAssignment?.model_name?.replace(/\s+/g, '_') || 'Unknown'
    const date = new Date().toISOString().split('T')[0]
    return `Rapport_${user}_${equipment}_${date}.pdf`
  }

  const generatePDF = async () => {
    if (!selectedAssignment || !selectedUser) {
      toast.error("Veuillez sélectionner un utilisateur et un équipement")
      return
    }

    setIsGeneratingPDF(true)
    
    try {
      // First, check if we have any templates available
      const templatesResponse = await fetch('/api/templates/list')
      const templatesData = await templatesResponse.json()
      
      if (!templatesData.templates || templatesData.templates.length === 0) {
        // Fallback to the old PDF generation method
        const response = await fetch('/api/generate-equipment-report-pdf', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(reportData),
        })

        if (!response.ok) {
          throw new Error('Failed to generate PDF')
        }

        // Get the PDF blob
        const blob = await response.blob()
        
        // Create download link
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = generateFileName()
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
        
        toast.success('PDF généré avec succès!')
        resetDialog()
        return
      }

             // Select the appropriate template based on user's subsidiary
       const getTemplateForSubsidiary = (subsidiaryName: string) => {
         const normalizedName = subsidiaryName.toLowerCase()
         
         if (normalizedName.includes('sofimed')) {
           return 'template_sofimed.docx'
         } else if (normalizedName.includes('petronaco')) {
           return 'template_petronaco.docx'
         } else if (normalizedName.includes('sonepam')) {
           return 'template_sonepam.docx'
         } else if (normalizedName.includes('jensen')) {
           return 'template_jensen.docx'
         } else {
           // Default to sofimed template if no match
           return 'template_sofimed.docx'
         }
       }
       
       const templateName = getTemplateForSubsidiary(selectedUser.subsidiary)
       console.log(`Selected template for ${selectedUser.subsidiary}: ${templateName}`)
      
      // Debug: Log the data being sent
      console.log('Sending data to template:', reportData)
      console.log('Selected user:', selectedUser)
      console.log('Selected assignment:', selectedAssignment)
      console.log('Subsidiary logo URL:', subsidiaryLogo)
      
      // Ensure the logo URL is properly formatted
      const logoUrl = subsidiaryLogo || ''
      console.log('Final logo URL being sent:', logoUrl)
      
             // Transform data to match template variable names
       const transformedData = {
         username: reportData.userName,
         user_dept: reportData.userDepartment,
         user_email: reportData.userEmail,
         equipment_name: reportData.equipmentName,
         equipment_serial: reportData.equipmentSerial,
         assignment_date: reportData.assignmentDate,
         equipment_model: reportData.equipmentModel,
         screen_problem: reportData.screenProblem,
         keyboard_problem: reportData.keyboardProblem,
         mouse_problem: reportData.mouseProblem,
         loss_problem: reportData.lossProblem,
         theft_problem: reportData.theftProblem,
         motherboard_problem: reportData.motherboardProblem,
         other_problem: reportData.otherProblem,
         comment: reportData.comments,
         date: reportData.currentDate,
         subsidiary_logo: logoUrl
       }

             const response = await fetch('/api/templates/process', {
         method: 'POST',
         headers: {
           'Content-Type': 'application/json',
         },
         body: JSON.stringify({
           templateName: templateName,
           data: transformedData,
           outputFormat: 'pdf',
           uploadToSupabase: true,
           username: selectedUser.full_name,
           equipmentName: selectedAssignment.model_name
         }),
       })

      if (!response.ok) {
        const errorData = await response.json()
        console.error('Template processing error:', errorData)
        throw new Error(`Failed to generate PDF: ${errorData.error || 'Unknown error'}`)
      }

      const result = await response.json()
      
      // Debug: Log the result
      console.log('Template processing result:', result)
      
      // Save report to database
      const formData = new FormData()
      
      // Debug: Log the IDs being sent
      console.log('Debug - selectedUser.id:', selectedUser.id)
      console.log('Debug - selectedAssignment.assignment_id:', selectedAssignment.assignment_id)
      console.log('Debug - selectedUser:', selectedUser)
      console.log('Debug - selectedAssignment:', selectedAssignment)
      
      formData.append('user_id', selectedUser.id)
      formData.append('user_name', selectedUser.full_name)
      formData.append('user_department', selectedUser.department)
      formData.append('user_role', selectedUser.role)
      formData.append('user_email', selectedUser.email)
      formData.append('user_subsidiary', selectedUser.subsidiary)
      
      formData.append('assignment_id', selectedAssignment.assignment_id)
      formData.append('equipment_name', selectedAssignment.model_name)
      formData.append('equipment_serial', selectedAssignment.serial_number)
      formData.append('equipment_model', selectedAssignment.model_name)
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
      
      formData.append('pdf_file_path', result.supabaseUpload?.filePath || '')
      formData.append('pdf_file_name', result.supabaseUpload?.fileName || '')
      
      try {
        const dbResult = await createEquipmentReport(formData)
        if (!dbResult.success) {
          console.error('Failed to save report to database:', dbResult.error)
          toast.error('Report saved but database entry failed')
        } else {
          console.log('Report saved to database:', dbResult.data)
        }
      } catch (dbError) {
        console.error('Database save error:', dbError)
        toast.error('Report generated but database save failed')
      }
      
      if (result.files?.pdf) {
        // Download the generated PDF using the same filename as saved to Supabase
        window.open(`/api/templates/download/${result.files.pdf.filename}`)
        toast.success('PDF généré avec succès et sauvegardé!')
        resetDialog()
      } else if (result.warning) {
        // PDF conversion failed but DOCX was generated
        console.warn('PDF conversion warning:', result.warning)
        if (result.files?.docx) {
          // Offer to download DOCX instead
          window.open(`/api/templates/download/${result.files.docx.filename}`)
          toast.success('DOCX généré avec succès! (PDF non disponible)')
          resetDialog()
        } else {
          throw new Error('PDF generation failed and no DOCX fallback available')
        }
      } else {
        throw new Error('PDF generation failed')
      }
      
    } catch (error) {
      console.error('Error generating PDF:', error)
      toast.error('Erreur lors de la génération du PDF')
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
            <DialogTitle>Générer un rapport d'équipement</DialogTitle>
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
              users={users}
              assignments={assignments}
              selectedUser={selectedUser}
              selectedAssignment={selectedAssignment}
              onUserSelect={handleUserSelect}
              onAssignmentSelect={handleMaterialSelect}
              showUserSearch={showUserSearch}
              setShowUserSearch={setShowUserSearch}
              showMaterialSearch={showMaterialSearch}
              setShowMaterialSearch={setShowMaterialSearch}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              searchResults={searchResults}
              userAssignments={userAssignments}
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
  onChange?: (field: keyof FormData, value: any) => void
  readOnly?: boolean
  users?: User[]
  assignments?: StockAssignment[]
  selectedUser?: User | null
  selectedAssignment?: StockAssignment | null
  onUserSelect?: (user: User) => void
  onAssignmentSelect?: (assignment: StockAssignment) => void
  showUserSearch?: boolean
  setShowUserSearch?: (show: boolean) => void
  showMaterialSearch?: boolean
  setShowMaterialSearch?: (show: boolean) => void
  searchQuery?: string
  setSearchQuery?: (query: string) => void
  searchResults?: User[]
  userAssignments?: StockAssignment[]
  subsidiaryLogo?: string | null
  isLoadingLogo?: boolean
}

function EquipmentConditionForm({ 
  data = {}, 
  onChange,
  readOnly = false,
  users = [],
  assignments = [],
  selectedUser,
  selectedAssignment,
  onUserSelect,
  onAssignmentSelect,
  showUserSearch = false,
  setShowUserSearch,
  showMaterialSearch = false,
  setShowMaterialSearch,
  searchQuery = "",
  setSearchQuery,
  searchResults = [],
  userAssignments = [],
  subsidiaryLogo = null,
  isLoadingLogo = false
}: EquipmentConditionFormProps) {
  const updateField = (field: keyof FormData, value: any) => {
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
              CONVENTION RELATIVE À L'ÉTAT DES LIEU<br />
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
                              onChange={(e) => setSearchQuery?.(e.target.value)}
                              className="pl-8"
                            />
                          </div>
                        </div>
                        <div className="max-h-36 overflow-y-auto">
                          {searchResults.map((user) => (
                            <div
                              key={user.id}
                              onClick={() => onUserSelect?.(user)}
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
                {readOnly ? (
                  <span>{data.userDepartment || '{USER_DEPARTMENT}'}</span>
                ) : (
                  <Input
                    value={data.userDepartment || ''}
                    onChange={(e) => updateField('userDepartment', e.target.value)}
                    className="border-0 p-0 h-auto shadow-none focus-visible:ring-0"
                    placeholder=""
                  />
                )}
              </td>
            </tr>
            <tr className="border-t border-black">
              <td className="border-r border-black p-2 font-bold">
                <span className="underline">Fonction</span> :
              </td>
              <td className="p-2">
                {readOnly ? (
                  <span>{data.userRole || '{USER_ROLE}'}</span>
                ) : (
                  <Input
                    value={data.userRole || ''}
                    onChange={(e) => updateField('userRole', e.target.value)}
                    className="border-0 p-0 h-auto shadow-none focus-visible:ring-0"
                    placeholder=""
                  />
                )}
              </td>
            </tr>
            <tr className="border-t border-black">
              <td className="border-r border-black p-2 font-bold">
                Numéro tél :
              </td>
              <td className="p-2">
                {readOnly ? (
                  <span>{data.userEmail || '{USER_EMAIL}'}</span>
                ) : (
                  <Input
                    value={data.userEmail || ''}
                    onChange={(e) => updateField('userEmail', e.target.value)}
                    className="border-0 p-0 h-auto shadow-none focus-visible:ring-0"
                    placeholder=""
                  />
                )}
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
        <table className="w-full border-collapse border border-black border">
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
                          <div className="font-medium">{selectedAssignment.model_name}</div>
                          {/* <div className="text-xs text-gray-600">{selectedAssignment.brand} {selectedAssignment.model}</div> */}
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
                          {userAssignments.map((assignment) => (
                            <div
                              key={assignment.assignment_id}
                              onClick={() => onAssignmentSelect?.(assignment)}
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
                {readOnly ? (
                  <span>{data.equipmentSerial || '{EQUIPMENT_SERIAL}'}</span>
                ) : (
                  <Input
                    value={data.equipmentSerial || ''}
                    onChange={(e) => updateField('equipmentSerial', e.target.value)}
                    className="border-0 p-0 h-auto shadow-none focus-visible:ring-0"
                    placeholder=""
                  />
                )}
              </td>
            </tr>
            <tr className="border-t border-black">
              <td className="border-r border-black p-2 font-bold">
                Date de mise en <span className="underline">fonction</span> :
              </td>
              <td className="p-2">
                {readOnly ? (
                  <span>{data.assignmentDate || '{ASSIGNMENT_DATE}'}</span>
                ) : (
                  <Input
                    type="date"
                    value={data.assignmentDate || ''}
                    onChange={(e) => updateField('assignmentDate', e.target.value)}
                    className="border-0 p-0 h-auto shadow-none focus-visible:ring-0"
                  />
                )}
              </td>
            </tr>
            <tr className="border-t border-black">
              <td className="border-r border-black p-2 font-bold">
                Référence <span className="underline">internet</span> :
              </td>
              <td className="p-2">
                {readOnly ? (
                  <span>{data.equipmentModel || '{EQUIPMENT_MODEL}'}</span>
                ) : (
                  <Input
                    value={data.equipmentModel || ''}
                    onChange={(e) => updateField('equipmentModel', e.target.value)}
                    className="border-0 p-0 h-auto shadow-none focus-visible:ring-0"
                    placeholder=""
                  />
                )}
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
            L'<span className="underline">employeur</span>,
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
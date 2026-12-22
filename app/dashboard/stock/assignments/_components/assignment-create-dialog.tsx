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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Plus, Package, Loader, Calendar, Hash, User, Building, Smartphone, Monitor, Wifi, Shield, Search, X, FileDown, Download } from "lucide-react"
import { createStockAssignment, getStockModels, searchUsersForAssignment, getSubsidiaryLogo } from "../_actions"
import { getDispositionTemplateForSubsidiary, prepareDispositionData } from "./disposition-utils"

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

export function AssignmentCreateDialog() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false)
  const [showDispositionPrompt, setShowDispositionPrompt] = useState(false)
  const [createdAssignment, setCreatedAssignment] = useState(false)
  const [stockModels, setStockModels] = useState<StockModel[]>([])
  const [selectedStockModel, setSelectedStockModel] = useState<string>("")
  const [stockModelQuery, setStockModelQuery] = useState("")
  const [isLoadingStockModels, setIsLoadingStockModels] = useState(false)
  const [isStockModelListOpen, setIsStockModelListOpen] = useState(false)
  const [activeStockModelIndex, setActiveStockModelIndex] = useState(0)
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
    notes: ''
  })

  // Load stock models on dialog open
  useEffect(() => {
    if (isDialogOpen) {
      loadStockModels()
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

  const loadStockModels = async () => {
    setIsLoadingStockModels(true)
    try {
      const models = await getStockModels()
      setStockModels(models)
    } catch (error) {
      console.error('Error loading stock models:', error)
      toast.error('Erreur lors du chargement des modèles de stock.')
    } finally {
      setIsLoadingStockModels(false)
    }
  }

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

  const generateDispositionPDF = async () => {
    if (!createdAssignment) return

    setIsGeneratingPDF(true)
    
    try {
      // Get the selected user and model details
      const selectedUserObj = searchResults.find(u => u.id === selectedUser) || 
                             { full_name: '', email: '', department: '', subsidiary: '', role: '' }
      const selectedModelObj = stockModels.find(m => m.id === selectedStockModel) || 
                              { name: '', brand: '', model: '', model_number: '' }

      // Fetch subsidiary logo
      let subsidiaryLogo = ''
      try {
        subsidiaryLogo = await getSubsidiaryLogo(selectedUserObj.subsidiary)
      } catch (error) {
        console.error('Error fetching subsidiary logo:', error)
      }

      const templateName = getDispositionTemplateForSubsidiary(selectedUserObj.subsidiary)
      console.log(`Selected disposition template for ${selectedUserObj.subsidiary}: ${templateName}`)
      
      // Prepare data for the disposition template
      const dispositionData = prepareDispositionData(
        selectedUserObj.full_name,
        selectedUserObj.department,
        selectedUserObj.subsidiary,
        selectedModelObj.name,
        selectedModelObj.brand,
        formData.serial_number || formData.imei_1 || '',
        new Date().toISOString().split('T')[0],
        subsidiaryLogo
      )

      console.log('Sending disposition data to template:', dispositionData)
      
      const response = await fetch('/api/templates/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          templateName: templateName,
          data: dispositionData,
          outputFormat: 'pdf',
          uploadToSupabase: true,
          username: selectedUserObj.full_name,
          equipmentName: selectedModelObj.name
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        console.error('Disposition template processing error:', errorData)
        throw new Error(`Failed to generate disposition PDF: ${errorData.error || 'Unknown error'}`)
      }

      const result = await response.json()
      console.log('Disposition template processing result:', result)
      
      if (result.files?.pdf) {
        // Download the generated PDF
        window.open(`/api/templates/download/${result.files.pdf.filename}`)
        toast.success('Disposition PDF généré avec succès!')
        resetDialog()
      } else {
        throw new Error('Disposition PDF generation failed')
      }
      
    } catch (error) {
      console.error('Error generating disposition PDF:', error)
      toast.error('Erreur lors de la génération du PDF de disposition')
    } finally {
      setIsGeneratingPDF(false)
    }
  }

  const handleSubmit = async () => {
    if (isLoading) return
    
    if (!selectedStockModel || !selectedUser) {
      toast.error("Veuillez sélectionner à la fois un modèle de stock et un utilisateur")
      return
    }
    
    console.log('🔄 Starting stock assignment creation')
    setIsLoading(true)
    
    // Give React time to render the loading state
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Show loading toast
    const loadingToast = toast.loading('Création de l\'attribution de stock...')
    
    try {
      // Create FormData from state
      const formDataObj = new FormData()
      formDataObj.append('stock_model_id', selectedStockModel)
      formDataObj.append('user_id', selectedUser)
      formDataObj.append('serial_number', formData.serial_number)
      formDataObj.append('imei_1', formData.imei_1)
      formDataObj.append('imei_2', formData.imei_2)
      formDataObj.append('ip_address', formData.ip_address)
      formDataObj.append('condition', formData.condition)
      formDataObj.append('notes', formData.notes)
      
      console.log('📤 Calling createStockAssignment...')
      const result = await createStockAssignment({}, formDataObj)
      console.log('📥 Result received:', result)
      
      // Check if the action returned an error
      if (result && result.error) {
        toast.error(result.error, { id: loadingToast })
        setIsLoading(false)
        return
      }
      
      // Success!
      toast.success('Attribution de stock créée avec succès! 🎉', { id: loadingToast })
      
      // Store the created assignment and show disposition prompt
      setCreatedAssignment(true)
      setShowDispositionPrompt(true)
      setIsLoading(false)
      
    } catch (error) {
      console.error('Error creating stock assignment:', error)
      toast.error('Échec de la création de l\'attribution de stock. Veuillez réessayer.', { id: loadingToast })
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setSelectedStockModel("")
    setStockModelQuery("")
    setIsStockModelListOpen(false)
    setSelectedUser("")
    setUserDepartment("")
    setUserSubsidiary("")
    setSearchQuery("")
    setSearchResults([])
    setShowDispositionPrompt(false)
    setCreatedAssignment(false)
    setFormData({
      serial_number: '',
      imei_1: '',
      imei_2: '',
      ip_address: '',
      condition: 'good',
      notes: ''
    })
  }

  const updateFormData = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const selectedModel = stockModels.find(model => model.id === selectedStockModel)
  const filteredStockModels = stockModels.filter((model) => {
    const selectedModelLabel = selectedModel?.name === stockModelQuery ? "" : stockModelQuery
    const query = selectedModelLabel.trim().toLocaleLowerCase()
    return !query || [
      model.name,
      model.brand,
      model.model,
      model.model_number,
      model.category_name,
    ].some((value) => value?.toLocaleLowerCase().includes(query))
  })
  const selectStockModel = (model: StockModel) => {
    setSelectedStockModel(model.id)
    setStockModelQuery(model.name)
    setIsStockModelListOpen(false)
  }
  const handleStockModelKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsStockModelListOpen(false)
    } else if (event.key === "ArrowDown" && filteredStockModels.length > 0) {
      event.preventDefault()
      setIsStockModelListOpen(true)
      setActiveStockModelIndex(index => Math.min(index + 1, filteredStockModels.length - 1))
    } else if (event.key === "ArrowUp" && filteredStockModels.length > 0) {
      event.preventDefault()
      setActiveStockModelIndex(index => Math.max(index - 1, 0))
    } else if (event.key === "Enter" && isStockModelListOpen && filteredStockModels[activeStockModelIndex]) {
      event.preventDefault()
      selectStockModel(filteredStockModels[activeStockModelIndex])
    }
  }
  const categoryNameLower = selectedModel?.category_name.toLowerCase() || ''
  const isPhoneCategory = categoryNameLower.includes('phone') || 
                          categoryNameLower.includes('portable') || 
                          categoryNameLower.includes('téléphone')
  const isComputerCategory = categoryNameLower.includes('computer') || 
                             categoryNameLower.includes('ordinateur')

  // If showing disposition prompt, render that instead of the form
  if (showDispositionPrompt) {
    return (
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="text-xl">Attribution Créée avec Succès! 🎉</DialogTitle>
            <DialogDescription className="text-sm">
              L&apos;attribution de stock a été créée avec succès. Voulez-vous télécharger le document de disposition?
            </DialogDescription>
          </DialogHeader>
          
          <DialogBody className="space-y-4">
            <div className="p-4 border rounded-lg bg-green-50">
              <div className="flex items-center gap-2 text-green-800">
                <Package className="h-5 w-5" />
                <div>
                  <div className="font-medium">Attribution Confirmée</div>
                  <div className="text-sm text-green-700">
                    L&apos;équipement a été assigné avec succès à l&apos;utilisateur.
                  </div>
                </div>
              </div>
            </div>
            
            <div className="text-sm text-muted-foreground">
              Le document de disposition est un accord formel entre l&apos;employeur et l&apos;employé concernant la mise à disposition du matériel de travail.
            </div>
          </DialogBody>

          <DialogFooter>
            <div className="flex items-center justify-between w-full">
              <Button 
                type="button" 
                variant="outline" 
                onClick={resetDialog} 
                className="rounded-sm"
              >
                Fermer
              </Button>
              
              <Button 
                type="button" 
                onClick={generateDispositionPDF}
                disabled={isGeneratingPDF}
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
                    Télécharger Disposition
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer rounded-sm">
          <Plus className="h-3 w-3" />
          Attribuer Article
        </Button>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-[900px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">Créer une Attribution de Stock</DialogTitle>
          <DialogDescription className="text-sm">
            Attribuer un article de stock à un utilisateur avec des détails spécifiques et des informations de suivi.
          </DialogDescription>
        </DialogHeader>
        
        <DialogBody className="space-y-4">
          {/* Equipment and User Selection */}
          <div className="grid grid-cols-2 gap-6">
            {/* Stock Model Selection */}
            <div className="space-y-3">
              <div className="text-center">
                <h3 className="text-base font-semibold">Sélectionner l&apos;Équipement</h3>
                <p className="text-xs text-muted-foreground">Choisir le modèle de stock à attribuer</p>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="stock_model" className="flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  Modèle de Stock *
                </Label>
                <div
                  className="relative space-y-1"
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      setIsStockModelListOpen(false)
                    }
                  }}
                >
                  <Input
                    id="stock_model"
                    role="combobox"
                    aria-expanded={isStockModelListOpen}
                    aria-controls={isStockModelListOpen ? "stock-model-options" : undefined}
                    aria-activedescendant={
                      isStockModelListOpen && filteredStockModels[activeStockModelIndex]
                        ? `stock-model-option-${filteredStockModels[activeStockModelIndex].id}`
                        : undefined
                    }
                    aria-autocomplete="list"
                    autoComplete="off"
                    value={stockModelQuery}
                    onFocus={() => setIsStockModelListOpen(true)}
                    onKeyDown={handleStockModelKeyDown}
                    onChange={(event) => {
                      setStockModelQuery(event.target.value)
                      setSelectedStockModel("")
                      setActiveStockModelIndex(0)
                      setIsStockModelListOpen(true)
                    }}
                    placeholder={isLoadingStockModels ? "Chargement des modèles..." : "Rechercher un modèle de stock"}
                    className="border-gray-400 rounded-sm"
                  />
                  {isStockModelListOpen && (
                    <div
                      id="stock-model-options"
                      role="listbox"
                      aria-label="Modèles de stock disponibles"
                      className="max-h-48 overflow-y-auto rounded-md border bg-popover p-1 shadow-md"
                    >
                      {isLoadingStockModels ? (
                        <p className="px-3 py-2 text-sm text-muted-foreground">Chargement des modèles...</p>
                      ) : filteredStockModels.length > 0 ? (
                        filteredStockModels.map((model) => (
                          <button
                            key={model.id}
                            id={`stock-model-option-${model.id}`}
                            type="button"
                            role="option"
                            aria-selected={selectedStockModel === model.id}
                            onMouseEnter={() => setActiveStockModelIndex(filteredStockModels.indexOf(model))}
                            onClick={() => selectStockModel(model)}
                            className={`flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground ${
                              activeStockModelIndex === filteredStockModels.indexOf(model) ? "bg-accent" : ""
                            }`}
                          >
                            <span>{model.category_icon}</span>
                            <span className="font-medium">{model.name}</span>
                            <span className="text-muted-foreground">({model.brand} {model.model})</span>
                          </button>
                        ))
                      ) : (
                        <p className="px-3 py-2 text-sm text-muted-foreground">
                          {stockModels.length === 0
                            ? "Aucun modèle de stock disponible."
                            : "Aucun modèle ne correspond à cette recherche."}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {selectedModel && (
                <div className="p-3 border rounded-lg bg-gray-50">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{selectedModel.category_icon}</span>
                    <div>
                      <div className="font-semibold text-sm">{selectedModel.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {selectedModel.brand} {selectedModel.model} • {selectedModel.model_number}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Catégorie: {selectedModel.category_name}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* User Selection */}
            <div className="space-y-3">
              <div className="text-center">
                <h3 className="text-base font-semibold">Sélectionner l&apos;Utilisateur</h3>
                <p className="text-xs text-muted-foreground">Choisir l&apos;utilisateur à qui attribuer l&apos;équipement</p>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="user_search" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Rechercher Utilisateur *
                </Label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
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

              {/* Selected User Info */}
              {selectedUser && (
                <div className="p-3 border rounded-lg bg-blue-50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-blue-600" />
                      <div>
                        <div className="font-semibold text-blue-900 text-sm">Utilisateur Sélectionné</div>
                        <div className="text-xs text-blue-700">
                          Département: {userDepartment} • Filiale: {userSubsidiary}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedUser("")
                        setUserDepartment("")
                        setUserSubsidiary("")
                        setSearchQuery("")
                      }}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Step 3: Assignment Details */}
          <div className="space-y-3">
            <div className="text-center">
              <h3 className="text-base font-semibold">Détails de l&apos;Attribution</h3>
              <p className="text-xs text-muted-foreground">Fournir des détails spécifiques pour cette attribution</p>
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
              onClick={resetDialog} 
              className="rounded-sm"
            >
              Annuler
            </Button>
            
            <Button 
              type="button" 
              onClick={handleSubmit}
              disabled={isLoading || !selectedStockModel || !selectedUser}
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading && <Loader className="h-4 w-4 animate-spin" />}
              {isLoading ? 'Création...' : 'Créer Attribution'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

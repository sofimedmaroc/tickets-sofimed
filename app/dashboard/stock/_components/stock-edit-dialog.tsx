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
import { 
  Edit, 
  Loader, 
  Calendar, 
  Hash, 
  Wifi, 
  Shield, 
  DollarSign, 
  Monitor, 
  Smartphone, 
  Tag, 
  Package, 
  MessageSquare, 
  Plus as PlusIcon, 
  X 
} from "lucide-react"
import { updateStockModel, getStockCategories } from "../_actions"
import { isPhoneCategoryName } from "./stock-category-utils"

interface StockCategory {
  id: string
  name: string
  icon: string
}

interface StockEditDialogProps {
  model: {
    id: string
    name: string
    category_id: string
    model: string
    brand: string
    characteristics?: string | null
    purchase_price: number | null
    sell_price: number | null
    description: string | null
    specifications?: Record<string, unknown> | null
  }
  onSuccess?: () => void
}

export function StockEditDialog({ model, onSuccess }: StockEditDialogProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [categories, setCategories] = useState<StockCategory[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>(model.category_id || "")
  const [customFields, setCustomFields] = useState<Array<{id: string, label: string, value: string}>>([])
  const [currentStep, setCurrentStep] = useState(1)
  const [formData, setFormData] = useState({
    name: model.name || '',
    category_id: model.category_id || '',
    model: model.model || '',
    brand: model.brand || '',
    characteristics: model.characteristics || '',
    serial_number: '',
    ip_address: '',
    internal_ref: '',
    purchase_date: '',
    service_date: '',
    warranty: '',
    condition: '',
    purchase_price: model.purchase_price?.toString() || '',
    sell_price: model.sell_price?.toString() || '',
    description: model.description || '',
    imei_1: '',
    imei_2: ''
  })

  // Load categories and populate form data on dialog open
  useEffect(() => {
    if (isDialogOpen) {
      loadCategories()
      populateFormData()
    }
  }, [isDialogOpen])

  const loadCategories = async () => {
    try {
      const cats = await getStockCategories()
      setCategories(cats)
    } catch (error) {
      console.error('Error loading categories:', error)
    }
  }

  const populateFormData = () => {
    // Extract data from specifications JSONB field
    const specs = (model.specifications && typeof model.specifications === "object"
      ? model.specifications
      : {}) as Record<string, unknown>
    
    setFormData(prev => ({
      ...prev,
      serial_number: String(specs.serial_number || ''),
      ip_address: String(specs.ip_address || ''),
      internal_ref: String(specs.internal_ref || ''),
      purchase_date: String(specs.purchase_date || ''),
      service_date: String(specs.service_date || ''),
      warranty: String(specs.warranty || ''),
      condition: String(specs.condition || ''),
      imei_1: String(specs.imei_1 || ''),
      imei_2: String(specs.imei_2 || '')
    }))
  }

  const handleSubmit = async () => {
    if (isLoading) return
    
    console.log('🔄 Starting stock model update, setting loading to true')
    setIsLoading(true)
    
    // Give React time to render the loading state
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Show loading toast
    const loadingToast = toast.loading('Mise à jour du modèle de stock...')
    
    try {
      // Create FormData from state
      const formDataObj = new FormData()
      Object.entries(formData).forEach(([key, value]) => {
        if (value) formDataObj.append(key, value)
      })
      
      // Add custom fields to form data
      customFields.forEach(field => {
        formDataObj.append(`spec_${field.label.toLowerCase().replace(/\s+/g, '_')}`, field.value)
      })
      
      console.log('📤 Calling updateStockModel...')
      const result = await updateStockModel(model.id, formDataObj)
      console.log('📥 Result received:', result)
      
      // Check if the action returned an error
      if (result && result.error) {
        toast.error(result.error, { id: loadingToast })
        setIsLoading(false)
        return
      }
      
      // Success!
      toast.success('Modèle de stock mis à jour avec succès! 🎉', { id: loadingToast })
      
      // Reset form and close dialog
      resetDialog()
      setIsLoading(false)
      
      // Call success callback to refresh parent
      if (onSuccess) {
        onSuccess()
      }
      
    } catch (error) {
      console.error('Error updating stock model:', error)
      toast.error('Échec de la mise à jour du modèle de stock. Veuillez réessayer.', { id: loadingToast })
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setSelectedCategory(model.category_id || "")
    setCustomFields([])
    setCurrentStep(1)
    populateFormData()
  }

  const updateFormData = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const nextStep = () => {
    if (isPhoneCategory && currentStep === 1) {
      setCurrentStep(3)
    } else if (currentStep < 4) {
      setCurrentStep(currentStep + 1)
    }
  }

  const prevStep = () => {
    if (isPhoneCategory && currentStep === 3) {
      setCurrentStep(1)
    } else if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const addCustomField = () => {
    const newField = {
      id: Date.now().toString(),
      label: '',
      value: ''
    }
    setCustomFields([...customFields, newField])
  }

  const removeCustomField = (id: string) => {
    setCustomFields(customFields.filter(field => field.id !== id))
  }

  const updateCustomField = (id: string, field: 'label' | 'value', value: string) => {
    setCustomFields(customFields.map(f => 
      f.id === id ? { ...f, [field]: value } : f
    ))
  }

  const isPhoneCategory = isPhoneCategoryName(
    categories.find(c => c.id === selectedCategory)?.name
  )
  const isComputerCategory = selectedCategory && categories.find(c => c.id === selectedCategory)?.name.toLowerCase().includes('computer')
  const lastStep = isPhoneCategory ? 3 : 4

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 shrink-0 gap-1.5 whitespace-nowrap px-2.5 text-xs"
        >
          <Edit className="size-3.5" />
          Modifier
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Modifier Modèle de Stock</DialogTitle>
          <DialogDescription>
            Modifier les informations du modèle &quot;{model.name}&quot;.
          </DialogDescription>
        </DialogHeader>
        
        <DialogBody>
          {/* Step Indicator */}
          <div className="flex items-center justify-center mb-6">
            <div className="flex items-center space-x-2">
              {(isPhoneCategory ? [1, 2] : [1, 2, 3, 4]).map((step, index, steps) => (
                <div key={step} className="flex items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    currentStep >= (isPhoneCategory && step === 2 ? 3 : step)
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-gray-200 text-gray-600'
                  }`}>
                    {step}
                  </div>
                  {index < steps.length - 1 && (
                    <div className={`w-12 h-0.5 mx-2 ${
                      currentStep > step ? 'bg-primary' : 'bg-gray-200'
                    }`} />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Step 1: Basic Information */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <h3 className="text-lg font-semibold">Informations de Base</h3>
                <p className="text-sm text-muted-foreground">Modifiez les informations principales du modèle</p>
              </div>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    Nom du Modèle *
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => updateFormData('name', e.target.value)}
                    placeholder="e.g., Compta B7030"
                    className="border-gray-400 rounded-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="category" className="flex items-center gap-2">
                    <Tag className="h-4 w-4" />
                    Catégorie *
                  </Label>
                  <Select 
                    value={formData.category_id}
                    onValueChange={(value) => {
                      updateFormData('category_id', value)
                      setSelectedCategory(value)
                    }}
                  >
                    <SelectTrigger className="w-full border-gray-400 rounded-sm">
                      <SelectValue placeholder="Sélectionner la catégorie" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          <span className="flex items-center gap-2">
                            <span>{category.icon}</span>
                            {category.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="model" className="flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      Modèle *
                    </Label>
                    <Input
                      id="model"
                      value={formData.model}
                      onChange={(e) => updateFormData('model', e.target.value)}
                      placeholder={isPhoneCategory ? "e.g., iPhone 15" : isComputerCategory ? "e.g., ThinkPad X1" : "Nom du modèle"}
                      className="border-gray-400 rounded-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="brand" className="flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      Marque *
                    </Label>
                    <Input
                      id="brand"
                      value={formData.brand}
                      onChange={(e) => updateFormData('brand', e.target.value)}
                      placeholder={isPhoneCategory ? "e.g., Apple" : isComputerCategory ? "e.g., Lenovo" : "Nom de la marque"}
                      className="border-gray-400 rounded-sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Technical Details */}
          {!isPhoneCategory && currentStep === 2 && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <h3 className="text-lg font-semibold">Détails Techniques</h3>
                <p className="text-sm text-muted-foreground">Modifiez les informations techniques et identifiants</p>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="characteristic" className="flex items-center gap-2">
                      <Hash className="h-4 w-4" />
                      Caractéristique
                    </Label>
                    <Input
                      id="characteristic"
                      value={formData.characteristics}
                      onChange={(e) => updateFormData('characteristics', e.target.value)}
                      placeholder="e.g., XC-09A7"
                      className="border-gray-400 rounded-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="serial_number" className="flex items-center gap-2">
                      <Hash className="h-4 w-4" />
                      N° Série
                    </Label>
                    <Input
                      id="serial_number"
                      value={formData.serial_number}
                      onChange={(e) => updateFormData('serial_number', e.target.value)}
                      placeholder="e.g., 3942991443"
                      className="border-gray-400 rounded-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="ip_address" className="flex items-center gap-2">
                      <Wifi className="h-4 w-4" />
                      Adresse IP
                    </Label>
                    <Input
                      id="ip_address"
                      value={formData.ip_address}
                      onChange={(e) => updateFormData('ip_address', e.target.value)}
                      placeholder="e.g., 192.168.1.50"
                      className="border-gray-400 rounded-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="internal_ref" className="flex items-center gap-2">
                      <Hash className="h-4 w-4" />
                      Réf Interne
                    </Label>
                    <Input
                      id="internal_ref"
                      value={formData.internal_ref}
                      onChange={(e) => updateFormData('internal_ref', e.target.value)}
                      placeholder="e.g., Compta B7030"
                      className="border-gray-400 rounded-sm"
                    />
                  </div>
                </div>

                {/* Computer-specific fields */}
                {isComputerCategory && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="processor" className="flex items-center gap-2">
                        <Monitor className="h-4 w-4" />
                        Processeur
                      </Label>
                      <Input
                        id="processor"
                        name="processor"
                        placeholder="e.g., Intel i7"
                        className="border-gray-400 rounded-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ram" className="flex items-center gap-2">
                        <Monitor className="h-4 w-4" />
                        RAM
                      </Label>
                      <Input
                        id="ram"
                        name="ram"
                        placeholder="e.g., 16GB"
                        className="border-gray-400 rounded-sm"
                      />
                    </div>
                  </div>
                )}

                {/* Phone-specific fields */}
                {isPhoneCategory && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="imei_1" className="flex items-center gap-2">
                        <Smartphone className="h-4 w-4" />
                        IMEI 1
                      </Label>
                      <Input
                        id="imei_1"
                        value={formData.imei_1}
                        onChange={(e) => updateFormData('imei_1', e.target.value)}
                        placeholder="e.g., 355859830826772"
                        className="border-gray-400 rounded-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="imei_2" className="flex items-center gap-2">
                        <Smartphone className="h-4 w-4" />
                        IMEI 2
                      </Label>
                      <Input
                        id="imei_2"
                        value={formData.imei_2}
                        onChange={(e) => updateFormData('imei_2', e.target.value)}
                        placeholder="e.g., 355859830826773"
                        className="border-gray-400 rounded-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Dates and Status */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <h3 className="text-lg font-semibold">Dates et Statut</h3>
                <p className="text-sm text-muted-foreground">Modifiez les dates importantes et l&apos;état du matériel</p>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="purchase_date" className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      Date d&apos;Achat
                    </Label>
                    <Input
                      id="purchase_date"
                      type="date"
                      value={formData.purchase_date}
                      onChange={(e) => updateFormData('purchase_date', e.target.value)}
                      className="border-gray-400 rounded-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="service_date" className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      Date Mise en Service
                    </Label>
                    <Input
                      id="service_date"
                      type="date"
                      value={formData.service_date}
                      onChange={(e) => updateFormData('service_date', e.target.value)}
                      className="border-gray-400 rounded-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="warranty" className="flex items-center gap-2">
                      <Shield className="h-4 w-4" />
                      Garantie
                    </Label>
                    <Select 
                      value={formData.warranty}
                      onValueChange={(value) => updateFormData('warranty', value)}
                    >
                      <SelectTrigger className="w-full border-gray-400 rounded-sm">
                        <SelectValue placeholder="Sélectionner la garantie" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">Oui</SelectItem>
                        <SelectItem value="no">Non</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="condition" className="flex items-center gap-2">
                      <Shield className="h-4 w-4" />
                      État
                    </Label>
                    <Select 
                      value={formData.condition}
                      onValueChange={(value) => updateFormData('condition', value)}
                    >
                      <SelectTrigger className="w-full border-gray-400 rounded-sm">
                        <SelectValue placeholder="Sélectionner l'état" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="neuf">Neuf</SelectItem>
                        <SelectItem value="bon">Bon</SelectItem>
                        <SelectItem value="occasion">Occasion</SelectItem>
                        <SelectItem value="stock">Stock</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="purchase_price" className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Prix d&apos;Achat
                    </Label>
                    <Input
                      id="purchase_price"
                      type="number"
                      step="0.01"
                      value={formData.purchase_price}
                      onChange={(e) => updateFormData('purchase_price', e.target.value)}
                      placeholder="0.00"
                      className="border-gray-400 rounded-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sell_price" className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Prix de Vente
                    </Label>
                    <Input
                      id="sell_price"
                      type="number"
                      step="0.01"
                      value={formData.sell_price}
                      onChange={(e) => updateFormData('sell_price', e.target.value)}
                      placeholder="0.00"
                      className="border-gray-400 rounded-sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Additional Information */}
          {(currentStep === 4 || (isPhoneCategory && currentStep === 3)) && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <h3 className="text-lg font-semibold">Informations Supplémentaires</h3>
                <p className="text-sm text-muted-foreground">Modifiez les commentaires et spécifications personnalisées</p>
              </div>
              
              <div className="space-y-4">
                {isPhoneCategory && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="imei_1" className="flex items-center gap-2">
                        <Smartphone className="h-4 w-4" />
                        IMEI 1
                      </Label>
                      <Input
                        id="imei_1"
                        value={formData.imei_1}
                        onChange={(e) => updateFormData('imei_1', e.target.value)}
                        placeholder="e.g., 355859830826772"
                        className="border-gray-400 rounded-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="imei_2" className="flex items-center gap-2">
                        <Smartphone className="h-4 w-4" />
                        IMEI 2
                      </Label>
                      <Input
                        id="imei_2"
                        value={formData.imei_2}
                        onChange={(e) => updateFormData('imei_2', e.target.value)}
                        placeholder="e.g., 355859830826773"
                        className="border-gray-400 rounded-sm"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="description" className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Commentaire
                  </Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => updateFormData('description', e.target.value)}
                    placeholder="Ajouter un commentaire ici..."
                    rows={3}
                    className="border-gray-400 rounded-sm resize-none"
                  />
                </div>

                {/* Custom Specifications for other categories */}
                {selectedCategory && !isPhoneCategory && !isComputerCategory && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label className="text-base font-medium">Spécifications</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addCustomField}
                        className="flex items-center gap-2"
                      >
                        <PlusIcon className="h-4 w-4" />
                        Ajouter un Champ
                      </Button>
                    </div>
                    
                    {customFields.map((field) => (
                      <div key={field.id} className="grid grid-cols-3 gap-4 items-end">
                        <div className="space-y-2">
                          <Label>Nom du Champ</Label>
                          <Input
                            value={field.label}
                            onChange={(e) => updateCustomField(field.id, 'label', e.target.value)}
                            placeholder="e.g., Taille d'écran"
                            className="border-gray-400 rounded-sm"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Valeur</Label>
                          <Input
                            value={field.value}
                            onChange={(e) => updateCustomField(field.id, 'value', e.target.value)}
                            placeholder="e.g., 15.6 pouces"
                            className="border-gray-400 rounded-sm"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => removeCustomField(field.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          <div className="flex items-center justify-between w-full">
            {currentStep === 1 ? (
              <Button 
                type="button" 
                variant="outline" 
                onClick={resetDialog} 
                className="rounded-sm"
              >
                Annuler
              </Button>
            ) : (
              <Button 
                type="button" 
                variant="outline" 
                onClick={prevStep}
                className="rounded-sm"
              >
                Précédent
              </Button>
            )}
            
            <div className="flex items-center gap-2">
              {currentStep < lastStep ? (
                <Button 
                  type="button" 
                  onClick={nextStep}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-sm"
                >
                  Suivant
                </Button>
              ) : (
                <Button 
                  type="button" 
                  onClick={handleSubmit}
                  disabled={isLoading}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading && <Loader className="h-4 w-4 animate-spin" />}
                  {isLoading ? 'Mise à jour...' : 'Mettre à jour'}
                </Button>
              )}
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

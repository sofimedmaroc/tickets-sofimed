"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"
import { Badge } from "@/components/ui/badge"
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
import { Plus, Package, Loader, Calendar, Tag, Monitor, Hash, Shield, DollarSign, MessageSquare, Plus as PlusIcon, X } from "lucide-react"
import { createStockModel, getStockCategories } from "../_actions"
import { isPhoneCategoryName } from "./stock-category-utils"
import { findStockIdentifierDuplicate } from "@/lib/stock-rules"
import {
  MAX_INITIAL_STOCK_QUANTITY,
  STOCK_CONDITIONS,
  type StockCondition,
} from "@/lib/stock-types"

interface StockCategory {
  id: string
  name: string
  icon: string
}

interface InitialEquipmentDraft {
  equipment_number: string
  serial_number: string
  imei_1: string
  imei_2: string
  ip_address: string
  asset_condition: StockCondition | ""
  presence_confirmed: boolean
  serial_verified: boolean
}

function createEmptyEquipmentDraft(): InitialEquipmentDraft {
  return {
    equipment_number: "",
    serial_number: "",
    imei_1: "",
    imei_2: "",
    ip_address: "",
    asset_condition: "",
    presence_confirmed: false,
    serial_verified: false,
  }
}

export function StockCreateDialog() {
  const router = useRouter()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [categories, setCategories] = useState<StockCategory[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>("")
  const [customFields, setCustomFields] = useState<Array<{id: string, label: string, value: string}>>([])
  const [currentStep, setCurrentStep] = useState(1)
  const [initialQuantity, setInitialQuantity] = useState("0")
  const [equipmentDrafts, setEquipmentDrafts] = useState<InitialEquipmentDraft[]>([])
  const [formData, setFormData] = useState({
    name: '',
    category_id: '',
    model: '',
    brand: '',
    characteristics: '',
    internal_ref: '',
    purchase_date: '',
    service_date: '',
    warranty: '',
    condition: '',
    purchase_price: '',
    sell_price: '',
    description: '',
  })

  // Load categories on dialog open
  useEffect(() => {
    if (isDialogOpen) {
      loadCategories()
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

  const handleSubmit = async () => {
    if (isLoading) return
    const quantity = Number(initialQuantity)
    if (
      initialQuantity.trim() === "" ||
      !Number.isSafeInteger(quantity) ||
      quantity < 0 ||
      quantity > MAX_INITIAL_STOCK_QUANTITY ||
      equipmentDrafts.length !== quantity
    ) {
      toast.error(`La quantité initiale doit être comprise entre 0 et ${MAX_INITIAL_STOCK_QUANTITY}.`)
      return
    }
    const enteredEquipment: Array<{
      id: string
      equipment_number: string | null
      serial_number: string | null
      imei_1: string | null
      imei_2: string | null
    }> = []
    for (const [index, equipment] of equipmentDrafts.entries()) {
      if (equipment.serial_verified && !equipment.serial_number.trim()) {
        toast.error(`Renseignez le numéro de série de l’équipement ${index + 1} avant de le déclarer vérifié.`)
        return
      }
      const duplicate = findStockIdentifierDuplicate(enteredEquipment, {
        equipmentNumber: equipment.equipment_number,
        serialNumber: equipment.serial_number,
        imei1: equipment.imei_1,
        imei2: equipment.imei_2,
      })
      if (duplicate) {
        toast.error(`Identifiant en doublon (${duplicate}) dans les équipements initiaux.`)
        return
      }
      enteredEquipment.push({
        id: String(index),
        equipment_number: equipment.equipment_number,
        serial_number: equipment.serial_number,
        imei_1: equipment.imei_1,
        imei_2: equipment.imei_2,
      })
    }
    
    console.log('🔄 Starting stock model creation, setting loading to true')
    setIsLoading(true)
    
    // Give React time to render the loading state
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Show loading toast
    const loadingToast = toast.loading('Création du modèle de stock...')
    
    try {
      // Create FormData from state
      const formDataObj = new FormData()
      Object.entries(formData).forEach(([key, value]) => {
        if (value) formDataObj.append(key, value)
      })
      formDataObj.append("initial_quantity", String(quantity))
      formDataObj.append("initial_equipment_items", JSON.stringify(equipmentDrafts))
      
      // Add custom fields to form data
      customFields.forEach(field => {
        formDataObj.append(`spec_${field.label.toLowerCase().replace(/\s+/g, '_')}`, field.value)
      })
      
      console.log('📤 Calling createStockModel...')
      const result = await createStockModel({}, formDataObj)
      console.log('📥 Result received:', result)
      
      // Check if the action returned an error
      if (result && result.error) {
        toast.error(result.error, { id: loadingToast })
        setIsLoading(false)
        return
      }
      
      // Success!
      toast.success(
        `Modèle créé avec ${quantity} équipement${quantity > 1 ? "s" : ""}.`,
        { id: loadingToast },
      )
      
      // Reset form and close dialog
      resetDialog()
      setIsLoading(false)
      router.refresh()
      
    } catch (error) {
      console.error('Error creating stock model:', error)
      toast.error('Échec de la création du modèle de stock. Veuillez réessayer.', { id: loadingToast })
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setSelectedCategory("")
    setCustomFields([])
    setCurrentStep(1)
    setInitialQuantity("0")
    setEquipmentDrafts([])
    setFormData({
      name: '',
      category_id: '',
      model: '',
      brand: '',
      characteristics: '',
      internal_ref: '',
      purchase_date: '',
      service_date: '',
      warranty: '',
      condition: '',
      purchase_price: '',
      sell_price: '',
      description: '',
    })
  }

  const updateFormData = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const updateInitialQuantity = (value: string) => {
    setInitialQuantity(value)
    if (value === "") {
      setEquipmentDrafts([])
      return
    }

    const quantity = Number(value)
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 0 ||
      quantity > MAX_INITIAL_STOCK_QUANTITY
    ) return

    setEquipmentDrafts((current) =>
      Array.from({ length: quantity }, (_, index) => current[index] || createEmptyEquipmentDraft()),
    )
  }

  const updateEquipmentDraft = (index: number, changes: Partial<InitialEquipmentDraft>) => {
    setEquipmentDrafts((current) =>
      current.map((item, itemIndex) => itemIndex === index ? { ...item, ...changes } : item),
    )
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
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer rounded-sm">
          <Plus className="h-4 w-4" />
          Ajouter Modèle
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Créer Modèle de Stock</DialogTitle>
          <DialogDescription>
            Ajouter un nouveau modèle de stock avec spécifications et détails.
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
                <p className="text-sm text-muted-foreground">Définissez les informations principales du modèle</p>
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
                <p className="text-sm text-muted-foreground">Ajoutez les informations techniques et identifiants</p>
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
                </div>

                <div className="grid grid-cols-2 gap-4">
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

              </div>
            </div>
          )}

          {/* Step 3: Dates and Status */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <h3 className="text-lg font-semibold">Dates et Statut</h3>
                <p className="text-sm text-muted-foreground">Définissez les dates importantes et l&apos;état du matériel</p>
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
                        <SelectItem value="occasion">Occasion</SelectItem>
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
                <p className="text-sm text-muted-foreground">Ajoutez des commentaires et spécifications personnalisées</p>
              </div>
              
              <div className="space-y-4">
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

              <section className="space-y-4 rounded-lg border border-slate-200 p-4">
                <div>
                  <h4 className="font-semibold text-slate-900">Stock initial</h4>
                  <p className="mt-1 text-sm text-slate-500">
                    Chaque unité physique est créée séparément. Elle n’est disponible qu’après confirmation de sa présence et de son état.
                  </p>
                </div>
                <div className="max-w-xs space-y-2">
                  <Label htmlFor="initial_quantity">Quantité initiale</Label>
                  <Input
                    id="initial_quantity"
                    type="number"
                    min="0"
                    max={MAX_INITIAL_STOCK_QUANTITY}
                    step="1"
                    value={initialQuantity}
                    onChange={(event) => updateInitialQuantity(event.target.value)}
                    className="border-gray-400 rounded-sm"
                  />
                </div>
                {equipmentDrafts.map((equipment, index) => {
                  const available = equipment.presence_confirmed &&
                    equipment.asset_condition !== "" &&
                    equipment.asset_condition !== "broken"
                  const knownBroken = equipment.presence_confirmed &&
                    equipment.asset_condition === "broken"

                  return (
                    <div key={index} className="space-y-3 rounded-lg bg-slate-50 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <h5 className="font-medium text-slate-900">Équipement {index + 1}</h5>
                        <Badge
                          variant="outline"
                          className={available
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : knownBroken
                              ? "border-orange-200 bg-orange-50 text-orange-700"
                              : "border-slate-200 bg-white text-slate-600"}
                        >
                          {available ? "Disponible" : knownBroken ? "Hors service" : "À confirmer"}
                        </Badge>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor={`equipment_number_${index}`}>N° d’inventaire</Label>
                          <Input
                            id={`equipment_number_${index}`}
                            value={equipment.equipment_number}
                            onChange={(event) => updateEquipmentDraft(index, { equipment_number: event.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`serial_number_${index}`}>N° de série</Label>
                          <Input
                            id={`serial_number_${index}`}
                            value={equipment.serial_number}
                            onChange={(event) => updateEquipmentDraft(index, { serial_number: event.target.value })}
                          />
                        </div>
                        {isPhoneCategory && (
                          <>
                            <div className="space-y-2">
                              <Label htmlFor={`imei_1_${index}`}>IMEI 1</Label>
                              <Input
                                id={`imei_1_${index}`}
                                value={equipment.imei_1}
                                onChange={(event) => updateEquipmentDraft(index, { imei_1: event.target.value })}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor={`imei_2_${index}`}>IMEI 2</Label>
                              <Input
                                id={`imei_2_${index}`}
                                value={equipment.imei_2}
                                onChange={(event) => updateEquipmentDraft(index, { imei_2: event.target.value })}
                              />
                            </div>
                          </>
                        )}
                        {Boolean(isComputerCategory) && (
                          <div className="space-y-2">
                            <Label htmlFor={`ip_address_${index}`}>Adresse IP</Label>
                            <Input
                              id={`ip_address_${index}`}
                              value={equipment.ip_address}
                              onChange={(event) => updateEquipmentDraft(index, { ip_address: event.target.value })}
                              placeholder="Ex. : 192.168.1.50"
                            />
                          </div>
                        )}
                        <div className="space-y-2">
                          <Label htmlFor={`asset_condition_${index}`}>État physique</Label>
                          <Select
                            value={equipment.asset_condition || "unassessed"}
                            onValueChange={(value) => updateEquipmentDraft(index, {
                              asset_condition: value === "unassessed"
                                ? ""
                                : STOCK_CONDITIONS.find((condition) => condition === value) || "",
                            })}
                          >
                            <SelectTrigger id={`asset_condition_${index}`} className="border-gray-400 rounded-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="unassessed">Non évalué</SelectItem>
                              <SelectItem value="new">Neuf</SelectItem>
                              <SelectItem value="excellent">Excellent</SelectItem>
                              <SelectItem value="good">Bon</SelectItem>
                              <SelectItem value="fair">Correct</SelectItem>
                              <SelectItem value="poor">Mauvais</SelectItem>
                              <SelectItem value="broken">Cassé</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`presence_confirmed_${index}`}>Présence physique confirmée</Label>
                          <Select
                            value={String(equipment.presence_confirmed)}
                            onValueChange={(value) => updateEquipmentDraft(index, { presence_confirmed: value === "true" })}
                          >
                            <SelectTrigger id={`presence_confirmed_${index}`} className="border-gray-400 rounded-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="false">Non — à confirmer</SelectItem>
                              <SelectItem value="true">Oui</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`serial_verified_${index}`}>Numéro de série vérifié</Label>
                          <Select
                            value={String(equipment.serial_verified)}
                            onValueChange={(value) => updateEquipmentDraft(index, { serial_verified: value === "true" })}
                          >
                            <SelectTrigger id={`serial_verified_${index}`} className="border-gray-400 rounded-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="false">Non</SelectItem>
                              <SelectItem value="true">Oui</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </section>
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
                  {isLoading ? 'Création...' : 'Créer Modèle'}
                </Button>
              )}
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
} 
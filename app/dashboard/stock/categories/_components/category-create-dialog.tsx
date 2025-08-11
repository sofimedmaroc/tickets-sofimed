"use client"

import React, { useState } from "react"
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
import { Plus, Package, Loader } from "lucide-react"
import { createStockCategory } from "../_actions"

export function CategoryCreateDialog() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [icon, setIcon] = useState<string>("📦")
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (formData: FormData) => {
    if (isLoading) return
    
    console.log('🔄 Starting category creation, setting loading to true')
    setIsLoading(true)
    
    // Give React time to render the loading state
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Show loading toast
    const loadingToast = toast.loading('Création de la catégorie...')
    
    try {
      // Append icon to form data
      formData.append('icon', icon)
      
      console.log('📤 Calling createStockCategory...')
      const result = await createStockCategory(null, formData)
      console.log('📥 Result received:', result)
      
      // Check if the action returned an error
      if (result && result.error) {
        toast.error(result.error, { id: loadingToast })
        setIsLoading(false)
        return
      }
      
      // Success!
      toast.success('Catégorie créée avec succès! 🎉', { id: loadingToast })
      
      // Reset form and close dialog
      setIsDialogOpen(false)
      setIcon("📦")
      setIsLoading(false)
      
    } catch (error) {
      console.error('Error creating category:', error)
      toast.error('Échec de la création de la catégorie. Veuillez réessayer.', { id: loadingToast })
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setIcon("📦")
  }

  const iconOptions = [
    { value: "📱", label: "Téléphone" },
    { value: "💻", label: "Ordinateur" },
    { value: "📦", label: "Emballage" },
    { value: "🖥️", label: "Écran" },
    { value: "⌨️", label: "Clavier" },
    { value: "🖱️", label: "Souris" },
    { value: "🎧", label: "Casque" },
    { value: "📷", label: "Caméra" },
    { value: "🔋", label: "Batterie" },
    { value: "💾", label: "Stockage" },
    { value: "🖨️", label: "Imprimante" },
    { value: "📠", label: "Scanner" },
    { value: "🔌", label: "Câbles" },
    { value: "🔧", label: "Outils" },
    { value: "📺", label: "TV" },
    { value: "📹", label: "Vidéo" },
    { value: "📶", label: "WiFi" },
    { value: "💿", label: "Média" },
  ]

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-36 rounded-sm">
          <Plus className="h-4 w-4" />
          Ajouter Catégorie
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Ajouter une Nouvelle Catégorie</DialogTitle>
          <DialogDescription>
            Créer une nouvelle catégorie pour organiser les articles de stock comme téléphones, ordinateurs et accessoires.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={(e) => {
          e.preventDefault()
          const formData = new FormData(e.currentTarget)
          handleSubmit(formData)
        }} className="space-y-0">
          <DialogBody>
            {/* Icon Selection */}
            <div className="w-full mb-6">
              <Label htmlFor="icon">Icône de Catégorie</Label>
              <div className="mt-2 p-4 border border-gray-400/50 rounded-sm bg-gray-100/50">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-2xl">{icon}</span>
                  <div>
                    <p className="text-sm font-medium">Icône Sélectionnée</p>
                    <p className="text-xs text-muted-foreground">
                      Choisissez une icône qui représente cette catégorie
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {iconOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setIcon(option.value)}
                      className={`p-2 rounded border text-lg hover:bg-gray-200 transition-colors ${
                        icon === option.value 
                          ? 'border-primary bg-primary/10' 
                          : 'border-gray-300'
                      }`}
                      title={option.label}
                    >
                      {option.value}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Basic Information */}
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nom de la Catégorie *</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder="ex: Téléphones, Ordinateurs, Accessoires"
                  required
                  className="border-gray-400 rounded-sm"
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2 pt-4">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                name="description"
                placeholder="Décrivez ce que contient cette catégorie..."
                rows={3}
                className="border-gray-400 rounded-sm resize-none"
              />
            </div>
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={resetDialog} className="rounded-sm">
              Annuler
            </Button>
            <Button 
              type="submit" 
              disabled={isLoading}
              className="bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-36 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading && <Loader className="h-4 w-4 animate-spin" />}
              {isLoading ? 'Création...' : 'Créer Catégorie'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
} 
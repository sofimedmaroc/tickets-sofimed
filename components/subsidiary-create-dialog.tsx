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
import {
  Dropzone,
  DropzoneContent,
  DropzoneEmptyState,
} from "@/components/ui/dropzone"
import { Plus, Building, Loader } from "lucide-react"
import { createSubsidiarySimple } from "@/app/dashboard/subsidiaries/_actions"

export function SubsidiaryCreateDialog() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[] | undefined>()
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  
  // Debug: Log state changes
  console.log('🔍 Component render - isLoading:', isLoading)

  const handleImageDrop = (files: File[]) => {
    console.log('Files dropped:', files)
    setSelectedFiles(files)

    // Create preview URL for the first file
    if (files[0]) {
      const reader = new FileReader()
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string)
      }
      reader.readAsDataURL(files[0])
    }
  }

  const handleSubmit = async (formData: FormData) => {
    if (isLoading) return

    console.log('🔄 Starting subsidiary creation, setting loading to true')
    console.log('🔍 Before setIsLoading - isLoading:', isLoading)
    setIsLoading(true)
    console.log('🔍 After setIsLoading - isLoading should be true')

    // Give React time to render the loading state
    console.log('⏳ Waiting for React to render loading state...')
    await new Promise(resolve => setTimeout(resolve, 300))
    console.log('✅ Loading state should now be visible')

    // Show loading toast
    const loadingToast = toast.loading('Création de la filiale...')

    try {
      if (selectedFiles && selectedFiles[0]) {
        formData.append('subsidiary_image', selectedFiles[0])
      }

      console.log('📤 Calling createSubsidiarySimple...')
      const result = await createSubsidiarySimple(formData)
      console.log('📥 Result received:', result)

      // Check if the action returned an error
      if (result && result.error) {
        toast.error(result.error, { id: loadingToast })
        setIsLoading(false)
        return
      }

      // Success!
      toast.success('Filiale créée avec succès! 🏢', { id: loadingToast })

      // Reset form and close dialog
      setIsDialogOpen(false)
      setSelectedFiles(undefined)
      setImagePreview(null)
      setIsLoading(false)

    } catch (error) {
      console.error('Error creating subsidiary:', error)
      toast.error('Échec de la création de la filiale. Veuillez réessayer.', { id: loadingToast })
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setSelectedFiles(undefined)
    setImagePreview(null)
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-36 rounded-sm">
          <Plus className="h-4 w-4" />
          Ajouter Filiale
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Ajouter une Nouvelle Filiale</DialogTitle>
          <DialogDescription>
            Créer une nouvelle filiale ou localisation pour votre organisation.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => {
          e.preventDefault()
          const formData = new FormData(e.currentTarget)
          handleSubmit(formData)
        }} className="space-y-0">
          <DialogBody>
            {/* Logo Image Upload */}
            <div className="w-full mb-6">
              <Dropzone
                maxSize={5 * 1024 * 1024} // 5MB
                maxFiles={1}
                accept={{ 'image/*': ['.jpeg', '.jpg', '.png', '.webp'] }}
                onDrop={handleImageDrop}
                src={selectedFiles}
                onError={console.error}
                className="w-full h-32 relative border-gray-400 rounded-sm bg-gray-100/50 cursor-pointer"
              >
                <DropzoneEmptyState>
                  <div className="flex flex-col items-center space-y-2">
                    <Building className="h-8 w-8 text-muted-foreground" />
                    <p className="text-sm font-medium">Télécharger le Logo</p>
                    <p className="text-xs text-muted-foreground">
                      Glisser-déposer ou cliquer pour télécharger
                    </p>
                    <p className="text-xs text-muted-foreground">
                      JPG, PNG, WebP jusqu'à 5MB
                    </p>
                  </div>
                </DropzoneEmptyState>
                <DropzoneContent>
                  {imagePreview ? (
                    <div className="flex flex-col items-center space-y-2 relative">
                      <img
                        src={imagePreview}
                        alt="Logo preview"
                        className="h-16 w-16 rounded-lg object-cover"
                      />
                      <div className="text-center">
                        <p className="text-sm font-medium">Logo Sélectionné</p>
                        <p className="text-xs text-muted-foreground">
                          Cliquer pour changer le logo
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center space-y-2">
                      <Building className="h-6 w-6 text-muted-foreground" />
                      <p className="text-sm font-medium">Logo Sélectionné</p>
                      <p className="text-xs text-muted-foreground">
                        Cliquer pour changer le logo
                      </p>
                    </div>
                  )}
                </DropzoneContent>
              </Dropzone>
            </div>

            {/* Subsidiary Name */}
            <div className="space-y-2">
              <Label htmlFor="name">Nom de la Filiale *</Label>
              <Input
                id="name"
                name="name"
                placeholder="Bureau Régional - Ville"
                required
                className="border-gray-400 rounded-sm"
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
              {isLoading ? 'Création...' : 'Créer Filiale'}
              {/* {isLoading && <span className="ml-1 text-xs">[LOADING]</span>} */}
            </Button>

          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
} 
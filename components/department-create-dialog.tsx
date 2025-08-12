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
import { Plus, Loader } from "lucide-react"

export function DepartmentCreateDialog() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const handleCreateDepartment = async (formData: FormData) => {
    if (isLoading) return
    
    console.log('🔄 Starting department creation, setting loading to true')
    setIsLoading(true)
    
    // Give React time to render the loading state
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Show loading toast
    const loadingToast = toast.loading('Création du département...')
    
    try {
      // TODO: Implement department creation backend
      const departmentName = formData.get("name") as string
      console.log("📤 Creating department:", departmentName)
      
      // Simulate API call with longer delay to see loading state
      await new Promise(resolve => setTimeout(resolve, 1500))
      
      // For now, show success (will be replaced with actual API call)
      toast.success('Département créé avec succès! 🏢', { id: loadingToast })
      
      setIsDialogOpen(false)
      setIsLoading(false)
    } catch (error) {
      console.error('Error creating department:', error)
      toast.error('Échec de la création du département. Veuillez réessayer.', { id: loadingToast })
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer px-6 rounded-sm">
          <Plus className="h-4 w-4" />
          Ajouter Département
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Ajouter un Nouveau Département</DialogTitle>
          <DialogDescription>
            Créer un nouveau département pour votre organisation.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={(e) => {
          e.preventDefault()
          const formData = new FormData(e.currentTarget)
          handleCreateDepartment(formData)
        }} className="space-y-0">
          <DialogBody>
            <div className="space-y-2">
              <Label htmlFor="name">Nom du Département *</Label>
              <Input
                id="name"
                name="name"
                placeholder="Service Client"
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
              {isLoading ? 'Création...' : 'Créer Département'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
} 
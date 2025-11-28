"use client"

import React, { useState } from "react"
import toast from "react-hot-toast"
import { useRouter } from "next/navigation"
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
import { createDepartment } from "@/app/dashboard/departments/_actions"

export function DepartmentCreateDialog({ 
  onSuccess 
}: { 
  onSuccess?: (newDepartment: { id: string; name: string; created_at: string; updated_at: string }) => void 
}) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleCreateDepartment = async (formData: FormData) => {
    if (isLoading) return
    
    setIsLoading(true)
    
    // Show loading toast
    const loadingToast = toast.loading('Création du département...')
    
    try {
      const result = await createDepartment(formData)
      
      if (result?.error) {
        toast.error(result.error, { id: loadingToast })
      } else {
        toast.success('Département créé avec succès! 🏢', { id: loadingToast })
        setIsDialogOpen(false)
        // Optimistically update if callback provided
        if (result.data && onSuccess) {
          onSuccess(result.data)
        }
        router.refresh()
      }
    } catch (error) {
      console.error('Error creating department:', error)
      toast.error('Échec de la création du département. Veuillez réessayer.', { id: loadingToast })
    } finally {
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
"use client"

import React, { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Plus, Loader } from "lucide-react"
import { createTicketSimple } from "@/app/dashboard/tickets/_actions"

type TicketCategory = { id: string; name: string }

export function TicketCreateDialog({
  categories,
  smicIcon = false,
  defaultOpen = false,
  buttonClassName,
}: {
  categories: TicketCategory[]
  smicIcon: boolean
  defaultOpen?: boolean
  buttonClassName?: string
}) {
  const [isDialogOpen, setIsDialogOpen] = useState(defaultOpen)
  const [category, setCategory] = useState<string>("")
  const [priority, setPriority] = useState<string>("medium")
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (defaultOpen) setIsDialogOpen(true)
  }, [defaultOpen])

  const handleSubmit = async (formData: FormData) => {
    if (isLoading) return
    
    console.log('🔄 Starting ticket creation, setting loading to true')
    setIsLoading(true)
    
    // Give React time to render the loading state
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Show loading toast
    const loadingToast = toast.loading('Création du ticket...')
    
    try {
      // Append select values to form data
      formData.append('category', category)
      formData.append('priority', priority)
      
      console.log('📤 Calling createTicketSimple...')
      const result = await createTicketSimple(formData)
      console.log('📥 Result received:', result)
      
      if (result?.error) {
        console.error("Error creating ticket:", result.error)
        toast.error(result.error, { id: loadingToast })
        setIsLoading(false)
        return
      }
      
      // Success! Navigate to the new ticket
      if (result?.success && result?.ticket?.id) {
        toast.success('Ticket créé avec succès! Redirection... 🎫', { id: loadingToast })
        
        // Reset form and close dialog
        setIsDialogOpen(false)
        setCategory("")
        setPriority("medium")
        setIsLoading(false)
        
        // Navigate to the new ticket page
        router.push(`/dashboard/tickets/${result.ticket.id}`)
      } else {
        toast.error('Ticket créé mais impossible de naviguer. Veuillez vérifier la liste des tickets.', { id: loadingToast })
        setIsLoading(false)
      }
      
    } catch (error) {
      console.error('Error creating ticket:', error)
      toast.error('Échec de la création du ticket. Veuillez réessayer.', { id: loadingToast })
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    if (defaultOpen) router.replace(pathname)
    setCategory("")
    setPriority("medium")
  }

  return (
    <Dialog
      open={isDialogOpen}
      onOpenChange={(open) => {
        setIsDialogOpen(open)
        if (!open && defaultOpen) router.replace(pathname)
      }}
    >
      <DialogTrigger asChild>
        <Button className={buttonClassName ?? "gap-2 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer max-w-48 rounded-sm"}>
          <Plus className="h-4 w-4" />
        {smicIcon ? "" : "Nouveau Ticket"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Créer un Nouveau Ticket</DialogTitle>
          <DialogDescription>
            Créer un nouveau ticket de support. Vous pouvez fournir des détails et joindre des fichiers dans la conversation.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={(e) => {
          e.preventDefault()
          const formData = new FormData(e.currentTarget)
          handleSubmit(formData)
        }} className="space-y-0">
          <DialogBody>
            {/* Ticket Title */}
            <div className="space-y-2">
              <Label htmlFor="title">Titre *</Label>
              <Input
                id="title"
                name="title"
                placeholder="Brève description de votre problème..."
                required
                className="border-gray-400 rounded-sm"
              />
            </div>

            {/* Category and Priority */}
            <div className="grid grid-cols-2 gap-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="category">Catégorie *</Label>
                <Select value={category} onValueChange={setCategory} required>
                  <SelectTrigger className="w-full border-gray-400 rounded-sm">
                    <SelectValue placeholder="Sélectionner une catégorie" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.name}>{category.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="priority">Priorité</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger className="w-full border-gray-400 rounded-sm">
                    <SelectValue placeholder="Sélectionner une priorité" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Faible</SelectItem>
                    <SelectItem value="medium">Moyenne</SelectItem>
                    <SelectItem value="high">Élevée</SelectItem>
                    <SelectItem value="urgent">Urgente</SelectItem>
                  </SelectContent>
                </Select>
              </div>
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
              {isLoading ? 'Création...' : 'Créer Ticket'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

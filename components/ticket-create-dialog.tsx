"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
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
import { Plus, Loader } from "lucide-react"
import { createTicketSimple } from "@/app/dashboard/tickets/_actions"

export function TicketCreateDialog() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [category, setCategory] = useState<string>("")
  const [priority, setPriority] = useState<string>("medium")
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (formData: FormData) => {
    if (isLoading) return
    
    console.log('🔄 Starting ticket creation, setting loading to true')
    setIsLoading(true)
    
    // Give React time to render the loading state
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Show loading toast
    const loadingToast = toast.loading('Creating ticket...')
    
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
        toast.success('Ticket created successfully! Redirecting... 🎫', { id: loadingToast })
        
        // Reset form and close dialog
        setIsDialogOpen(false)
        setCategory("")
        setPriority("medium")
        setIsLoading(false)
        
        // Navigate to the new ticket page
        router.push(`/dashboard/tickets/${result.ticket.id}`)
      } else {
        toast.error('Ticket created but unable to navigate. Please check the tickets list.', { id: loadingToast })
        setIsLoading(false)
      }
      
    } catch (error) {
      console.error('Error creating ticket:', error)
      toast.error('Failed to create ticket. Please try again.', { id: loadingToast })
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setCategory("")
    setPriority("medium")
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-36 rounded-sm">
          <Plus className="h-4 w-4" />
          New Ticket
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create New Ticket</DialogTitle>
          <DialogDescription>
            Create a new support ticket. You can provide details and attach files in the conversation.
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
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                name="title"
                placeholder="Brief description of your issue..."
                required
                className="border-gray-400 rounded-sm"
              />
            </div>

            {/* Category and Priority */}
            <div className="grid grid-cols-2 gap-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category *</Label>
                <Select value={category} onValueChange={setCategory} required>
                  <SelectTrigger className="w-full border-gray-400 rounded-sm">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="IT Support">IT Support</SelectItem>
                    <SelectItem value="HR">Human Resources</SelectItem>
                    <SelectItem value="Finance">Finance</SelectItem>
                    <SelectItem value="Facilities">Facilities</SelectItem>
                    <SelectItem value="Marketing">Marketing</SelectItem>
                    <SelectItem value="Operations">Operations</SelectItem>
                    <SelectItem value="General">General</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger className="w-full border-gray-400 rounded-sm">
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={resetDialog} className="rounded-sm">
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isLoading}
              className="bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-36 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading && <Loader className="h-4 w-4 animate-spin" />}
              {isLoading ? 'Creating...' : 'Create Ticket'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
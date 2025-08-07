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
    const loadingToast = toast.loading('Creating category...')
    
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
      toast.success('Category created successfully! 🎉', { id: loadingToast })
      
      // Reset form and close dialog
      setIsDialogOpen(false)
      setIcon("📦")
      setIsLoading(false)
      
    } catch (error) {
      console.error('Error creating category:', error)
      toast.error('Failed to create category. Please try again.', { id: loadingToast })
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setIcon("📦")
  }

  const iconOptions = [
    { value: "📱", label: "Phone" },
    { value: "💻", label: "Computer" },
    // { value: "📱", label: "Tablet" },
    // { value: "🔌", label: "Accessories" },
    { value: "📦", label: "Package" },
    { value: "🖥️", label: "Monitor" },
    { value: "⌨️", label: "Keyboard" },
    { value: "🖱️", label: "Mouse" },
    { value: "🎧", label: "Headphones" },
    { value: "📷", label: "Camera" },
    { value: "🔋", label: "Battery" },
    { value: "💾", label: "Storage" },
    { value: "🖨️", label: "Printer" },
    { value: "📠", label: "Scanner" },
    { value: "🔌", label: "Cables" },
    { value: "🔧", label: "Tools" },
    { value: "📺", label: "TV" },
    { value: "📹", label: "Video" },
    { value: "📶", label: "WiFi" },
    // { value: "🔋", label: "Charger" },
    { value: "💿", label: "Media" },
  ]

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-36 rounded-sm">
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add New Category</DialogTitle>
          <DialogDescription>
            Create a new category for organizing stock items like phones, computers, and accessories.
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
              <Label htmlFor="icon">Category Icon</Label>
              <div className="mt-2 p-4 border border-gray-400/50 rounded-sm bg-gray-100/50">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-2xl">{icon}</span>
                  <div>
                    <p className="text-sm font-medium">Selected Icon</p>
                    <p className="text-xs text-muted-foreground">
                      Choose an icon that represents this category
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
                <Label htmlFor="name">Category Name *</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder="e.g., Phones, Computers, Accessories"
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
                placeholder="Describe what this category contains..."
                rows={3}
                className="border-gray-400 rounded-sm resize-none"
              />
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
              {isLoading ? 'Creating...' : 'Create Category'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
} 
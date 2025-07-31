"use client"

import React, { useState } from "react"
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
import { Plus, Building } from "lucide-react"
import { createSubsidiarySimple } from "@/app/dashboard/subsidiaries/_actions"

export function SubsidiaryCreateDialog() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[] | undefined>()
  const [imagePreview, setImagePreview] = useState<string | null>(null)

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
    if (selectedFiles && selectedFiles[0]) {
      formData.append('subsidiary_image', selectedFiles[0])
    }
    
    await createSubsidiarySimple(formData)
    setIsDialogOpen(false)
    setSelectedFiles(undefined)
    setImagePreview(null)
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
          Add Subsidiary
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add New Subsidiary</DialogTitle>
          <DialogDescription>
            Create a new subsidiary or location for your organization.
          </DialogDescription>
        </DialogHeader>
        
        <form action={handleSubmit} className="space-y-0">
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
                    <p className="text-sm font-medium">Upload Logo</p>
                    <p className="text-xs text-muted-foreground">
                      Drag and drop or click to upload
                    </p>
                    <p className="text-xs text-muted-foreground">
                      JPG, PNG, WebP up to 5MB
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
                        <p className="text-sm font-medium">Logo Selected</p>
                        <p className="text-xs text-muted-foreground">
                          Click to change logo
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center space-y-2">
                      <Building className="h-6 w-6 text-muted-foreground" />
                      <p className="text-sm font-medium">Logo Selected</p>
                      <p className="text-xs text-muted-foreground">
                        Click to change logo
                      </p>
                    </div>
                  )}
                </DropzoneContent>
              </Dropzone>
            </div>

            {/* Subsidiary Name */}
            <div className="space-y-2">
              <Label htmlFor="name">Subsidiary Name *</Label>
              <Input
                id="name"
                name="name"
                placeholder="Branch Office - City"
                required
                className="border-gray-400 rounded-sm"
              />
            </div>
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={resetDialog} className="rounded-sm">
              Cancel
            </Button>
            <Button type="submit" className="bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-36 rounded-sm">
              Create Subsidiary
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
} 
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
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Plus } from "lucide-react"

export function SubsidiaryCreateDialog() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const handleCreateSubsidiary = async (formData: FormData) => {
    // TODO: Implement subsidiary creation
    console.log("Creating subsidiary:", {
      name: formData.get("name"),
      image: formData.get("image")
    })
    setIsDialogOpen(false)
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Add Subsidiary
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Add New Subsidiary</DialogTitle>
          <DialogDescription>
            Create a new subsidiary or location for your organization.
          </DialogDescription>
        </DialogHeader>
        
        <form action={handleCreateSubsidiary} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Subsidiary Name *</Label>
            <Input
              id="name"
              name="name"
              placeholder="Branch Office - City"
              required
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="image">Logo/Image URL</Label>
            <Input
              id="image"
              name="image"
              type="url"
              placeholder="https://example.com/logo.png"
            />
            <p className="text-xs text-muted-foreground">
              Optional: URL to subsidiary logo or image
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Subsidiary</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
} 
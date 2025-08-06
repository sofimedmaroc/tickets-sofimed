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
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dropzone,
  DropzoneContent,
  DropzoneEmptyState,
} from "@/components/ui/dropzone"
import { Plus, User, Loader } from "lucide-react"
import { createUserSimple } from "@/app/dashboard/users/_actions"

export function UserCreateDialog() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[] | undefined>()
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [department, setDepartment] = useState<string>("")
  const [subsidiary, setSubsidiary] = useState<string>("")
  const [role, setRole] = useState<string>("user")
  const [isLoading, setIsLoading] = useState(false)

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
    
    console.log('🔄 Starting user creation, setting loading to true')
    setIsLoading(true)
    
    // Give React time to render the loading state
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Show loading toast
    const loadingToast = toast.loading('Creating user account...')
    
    try {
      if (selectedFiles && selectedFiles[0]) {
        formData.append('profile_image', selectedFiles[0])
      }
      // Append select values to form data
      formData.append('department', department)
      formData.append('subsidiary', subsidiary)
      formData.append('role', role)
      
      console.log('📤 Calling createUserSimple...')
      const result = await createUserSimple(formData)
      console.log('📥 Result received:', result)
      
      // Check if the action returned an error
      if (result && result.error) {
        toast.error(result.error, { id: loadingToast })
        setIsLoading(false)
        return
      }
      
      // Success!
      toast.success('User created successfully! 🎉', { id: loadingToast })
      
      // Reset form and close dialog
      setIsDialogOpen(false)
      setSelectedFiles(undefined)
      setImagePreview(null)
      setDepartment("")
      setSubsidiary("")
      setRole("user")
      setIsLoading(false)
      
    } catch (error) {
      console.error('Error creating user:', error)
      toast.error('Failed to create user. Please try again.', { id: loadingToast })
      setIsLoading(false)
    }
  }

  const resetDialog = () => {
    setIsDialogOpen(false)
    setSelectedFiles(undefined)
    setImagePreview(null)
    setDepartment("")
    setSubsidiary("")
    setRole("user")
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-36 rounded-sm">
          <Plus className="h-4 w-4" />
          Add User
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add New User</DialogTitle>
          <DialogDescription>
            Create a new user account. They will receive an email with login instructions.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={(e) => {
          e.preventDefault()
          const formData = new FormData(e.currentTarget)
          handleSubmit(formData)
        }} className="space-y-0">
          <DialogBody>
            {/* Profile Image Upload */}
            <div className="w-full mb-6">
              <Dropzone
                maxSize={5 * 1024 * 1024} // 5MB
                maxFiles={1}
                accept={{ 'image/*': ['.jpeg', '.jpg', '.png', '.webp'] }}
                onDrop={handleImageDrop}
                src={selectedFiles}
                onError={console.error}
                className="w-full h-42 relative border-gray-400 rounded-sm bg-gray-100/50 cursor-pointer"
              >
                <DropzoneEmptyState>
                  <div className="flex flex-col items-center space-y-2">
                    {/* <User className="h-12 w-12 text-muted-foreground" /> */}
                    <p className="text-sm font-medium">Upload Profile Photo</p>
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
                        alt="Profile preview" 
                        className="h-16 w-16 rounded-full object-cover"
                      />
                      <div className="text-center">
                        <p className="text-sm font-medium">Photo Selected</p>
                        <p className="text-xs text-muted-foreground">
                          Click to change photo
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center space-y-2">
                      <User className="h-6 w-6 text-muted-foreground" />
                      <p className="text-sm font-medium">Photo Selected</p>
                      <p className="text-xs text-muted-foreground">
                        Click to change photo
                      </p>
                    </div>
                  )}
                </DropzoneContent>
              </Dropzone>
            </div>

            {/* Basic Information */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Full Name *</Label>
                <Input
                  id="full_name"
                  name="full_name"
                  placeholder="John Doe"
                  required
                  className="border-gray-400 rounded-sm "
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="john.doe@company.com"
                  required
                  className="border-gray-400 rounded-sm "
                />
              </div>
            </div>

            {/* Department and Subsidiary */}
                          <div className="grid grid-cols-2 gap-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="department">Department *</Label>
                  <Select value={department} onValueChange={setDepartment} required>
                    <SelectTrigger className="w-full border-gray-400 rounded-sm ">
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="IT">IT</SelectItem>
                      <SelectItem value="HR">HR</SelectItem>
                      <SelectItem value="Finance">Finance</SelectItem>
                      <SelectItem value="Marketing">Marketing</SelectItem>
                      <SelectItem value="Sales">Sales</SelectItem>
                      <SelectItem value="Operations">Operations</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                              <div className="space-y-2">
                  <Label htmlFor="subsidiary">Subsidiary *</Label>
                  <Select value={subsidiary} onValueChange={setSubsidiary} required>
                    <SelectTrigger className="w-full border-gray-400 rounded-sm">
                      <SelectValue placeholder="Select subsidiary" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="HQ">Headquarters</SelectItem>
                      <SelectItem value="Branch A">Branch A</SelectItem>
                      <SelectItem value="Branch B">Branch B</SelectItem>
                      <SelectItem value="Remote">Remote</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
            </div>

            {/* Job Title */}
            <div className="space-y-2  pt-4">
              <Label htmlFor="job_title">Job Title</Label>
              <Input
                id="job_title"
                name="job_title"
                placeholder="Senior Developer"
                className="border-gray-400 rounded-sm"
              />
            </div>

            {/* Phone and Role */}
            <div className="grid grid-cols-2 gap-4  pt-4">
              <div className="space-y-2">
                <Label htmlFor="phone_number">Phone Number</Label>
                <Input
                  id="phone_number"
                  name="phone_number"
                  type="tel"
                  placeholder="+1234567890"
                  className="border-gray-400 rounded-sm "
                />
              </div>
                              <div className="space-y-2">
                  <Label htmlFor="role">Role *</Label>
                  <Select value={role} onValueChange={setRole} required>
                    <SelectTrigger className="w-full border-gray-400 rounded-sm ">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="agent">Agent</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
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
              {isLoading ? 'Creating...' : 'Create User'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
} 
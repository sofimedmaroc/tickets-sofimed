"use client"

import React, { useState, useRef } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { Copy, Download, ExternalLink, User, Package, Calendar, FileText } from "lucide-react"
import QRCode from "react-qr-code"
import { toast } from "sonner"
import { generateEquipmentUrl, copyToClipboard, downloadQRCode, getQRCodeFilename } from "@/lib/qr-code-utils"
import { StockAssignment } from "./assignments-table"

interface AssignmentDetailsDialogProps {
  assignment: StockAssignment | null
  isOpen: boolean
  onClose: () => void
}

export function AssignmentDetailsDialog({ assignment, isOpen, onClose }: AssignmentDetailsDialogProps) {
  const qrRef = useRef<HTMLDivElement>(null)
  const [isGeneratingQR, setIsGeneratingQR] = useState(false)

  if (!assignment) return null

  const equipmentUrl = generateEquipmentUrl(assignment.id)
  const qrFilename = getQRCodeFilename(assignment.assignment_number)

  const handleCopyLink = async () => {
    const success = await copyToClipboard(equipmentUrl)
    if (success) {
      toast.success("Lien copié dans le presse-papiers")
    } else {
      toast.error("Erreur lors de la copie du lien")
    }
  }

  const handleDownloadQR = () => {
    if (!qrRef.current) return
    
    setIsGeneratingQR(true)
    
    // Find the SVG element inside the QR code
    const svgElement = qrRef.current.querySelector('svg')
    if (!svgElement) {
      toast.error("Erreur lors de la génération du QR code")
      setIsGeneratingQR(false)
      return
    }

    // Convert SVG to canvas
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      toast.error("Erreur lors de la génération du QR code")
      setIsGeneratingQR(false)
      return
    }

    const svgData = new XMLSerializer().serializeToString(svgElement)
    const img = new Image()
    
    img.onload = () => {
      canvas.width = img.width
      canvas.height = img.height
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0)
      
      downloadQRCode(canvas, qrFilename)
      toast.success("QR code téléchargé avec succès")
      setIsGeneratingQR(false)
    }
    
    img.onerror = () => {
      toast.error("Erreur lors de la génération du QR code")
      setIsGeneratingQR(false)
    }
    
    img.src = 'data:image/svg+xml;base64,' + btoa(svgData)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'assigned': return 'bg-green-100 text-green-800 border-green-200'
      case 'maintenance': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'returned': return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'lost': return 'bg-red-100 text-red-800 border-red-200'
      case 'stolen': return 'bg-red-100 text-red-800 border-red-200'
      case 'archived': return 'bg-gray-100 text-gray-800 border-gray-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'assigned': return 'Attribué'
      case 'maintenance': return 'Maintenance'
      case 'returned': return 'Retourné'
      case 'lost': return 'Perdu'
      case 'stolen': return 'Volé'
      case 'archived': return 'Archivé'
      default: return 'Attribué'
    }
  }

  const getConditionColor = (condition: string) => {
    switch (condition) {
      case 'new': return 'bg-green-100 text-green-800 border-green-200'
      case 'excellent': return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'good': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'fair': return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'poor': return 'bg-red-100 text-red-800 border-red-200'
      case 'broken': return 'bg-red-100 text-red-800 border-red-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getConditionLabel = (condition: string) => {
    switch (condition) {
      case 'new': return 'Neuf'
      case 'excellent': return 'Excellent'
      case 'good': return 'Bon'
      case 'fair': return 'Correct'
      case 'poor': return 'Mauvais'
      case 'broken': return 'Cassé'
      default: return 'Bon'
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[900px] w-[95vw] p-0">
        <DialogHeader className="px-6 pt-6">
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Détails de l&apos;Attribution - {assignment.assignment_number}
          </DialogTitle>
        </DialogHeader>

        {/* Scrollable body with padding */}
        <div className="max-h-[75vh] overflow-y-auto px-6 pb-6">
          <div className="space-y-6">
          {/* User Information */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-blue-600" />
              <h3 className="text-lg font-semibold">Informations Utilisateur</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={assignment.user_avatar} alt={assignment.full_name} />
                  <AvatarFallback>
                    {assignment.full_name.split(' ').map(n => n[0]).join('').toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">{assignment.full_name}</p>
                  <p className="text-sm text-gray-600">{assignment.email}</p>
                  <Badge variant="outline" className="mt-1">
                    {assignment.user_role}
                  </Badge>
                </div>
              </div>
              <div className="space-y-2">
                <div>
                  <span className="text-sm font-medium text-gray-600">Département:</span>
                  <p className="text-sm">{assignment.department}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-600">Filiale:</span>
                  <p className="text-sm">{assignment.subsidiary}</p>
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* Equipment Information */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-green-600" />
              <h3 className="text-lg font-semibold">Informations Équipement</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{assignment.category_icon}</span>
                  <div>
                    <p className="font-medium">{assignment.model}</p>
                    <p className="text-sm text-gray-600">{assignment.brand}</p>
                    <p className="text-sm text-gray-600">{assignment.model_number}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Badge variant="outline" className={getStatusColor(assignment.status)}>
                    {getStatusLabel(assignment.status)}
                  </Badge>
                  <Badge variant="outline" className={getConditionColor(assignment.condition)}>
                    {getConditionLabel(assignment.condition)}
                  </Badge>
                </div>
              </div>
              <div className="space-y-2">
                <div>
                  <span className="text-sm font-medium text-gray-600">Numéro de série:</span>
                  <p className="text-sm font-mono">{assignment.serial_number || 'N/A'}</p>
                </div>
                {assignment.imei_1 && (
                  <div>
                    <span className="text-sm font-medium text-gray-600">IMEI 1:</span>
                    <p className="text-sm font-mono">{assignment.imei_1}</p>
                  </div>
                )}
                {assignment.imei_2 && (
                  <div>
                    <span className="text-sm font-medium text-gray-600">IMEI 2:</span>
                    <p className="text-sm font-mono">{assignment.imei_2}</p>
                  </div>
                )}
                {assignment.ip_address && (
                  <div>
                    <span className="text-sm font-medium text-gray-600">Adresse IP:</span>
                    <p className="text-sm font-mono">{assignment.ip_address}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <Separator />

          {/* Assignment Information */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-purple-600" />
              <h3 className="text-lg font-semibold">Informations Attribution</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
              <div className="space-y-2">
                <div>
                  <span className="text-sm font-medium text-gray-600">Numéro d&apos;attribution:</span>
                  <p className="text-sm font-mono">{assignment.assignment_number}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-600">Date d&apos;attribution:</span>
                  <p className="text-sm">{formatDate(assignment.assigned_date)}</p>
                </div>
                {assignment.returned_date && (
                  <div>
                    <span className="text-sm font-medium text-gray-600">Date de retour:</span>
                    <p className="text-sm">{formatDate(assignment.returned_date)}</p>
                  </div>
                )}
              </div>
              {assignment.notes && (
                <div>
                  <span className="text-sm font-medium text-gray-600">Notes:</span>
                  <p className="text-sm bg-white p-2 rounded border">{assignment.notes}</p>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* QR Code Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-orange-600" />
              <h3 className="text-lg font-semibold">Accès Public</h3>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="flex flex-col md:flex-row gap-6 items-center">
                <div className="flex-shrink-0">
                  <div ref={qrRef} className="bg-white p-4 rounded-lg border">
                    <QRCode
                      value={equipmentUrl}
                      size={200}
                      style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                    />
                  </div>
                </div>
                <div className="flex-1 space-y-4">
                  <div>
                    <p className="text-sm font-medium text-gray-600 mb-2">Lien public:</p>
                    <div className="flex items-center gap-2">
                      <code className="text-xs bg-white p-2 rounded border flex-1 break-all">
                        {equipmentUrl}
                      </code>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCopyLink}
                        className="flex-shrink-0"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={handleDownloadQR}
                      disabled={isGeneratingQR}
                      className="flex-1"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      {isGeneratingQR ? 'Génération...' : 'Télécharger QR'}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => window.open(equipmentUrl, '_blank')}
                      className="flex-1"
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Voir la Page
                    </Button>
                  </div>
                  <p className="text-xs text-gray-500">
                    Ce QR code permet à n&apos;importe qui d&apos;accéder aux informations de cet équipement sans connexion.
                       </p>
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

"use client"

import React, { useState } from 'react'
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { User, Package, Calendar, Eye, EyeOff } from "lucide-react"
import { notFound } from 'next/navigation'

interface EquipmentData {
  id: string
  assignment_number: string
  equipment: {
    model: string
    model_number: string
    brand: string
    category_name: string
    category_icon: string
    serial_number: string
    imei_1?: string
    imei_2?: string
    ip_address?: string
    condition: string
    status: string
    characteristics?: string
    specifications?: any
  }
  user: {
    full_name: string
    email: string
    role: string
    department: string
    subsidiary: string
  }
  assignment: {
    assigned_date: string
    returned_date?: string
    notes?: string
  }
  metadata: {
    created_at: string
    updated_at: string
    access_date: string
  }
}

async function getEquipmentData(assignmentId: string): Promise<EquipmentData | null> {
  try {
    const baseUrl = window.location.origin
    const response = await fetch(`${baseUrl}/api/equipment/${assignmentId}`, {
      cache: 'no-store' // Always fetch fresh data
    })

    if (!response.ok) {
      return null
    }

    return await response.json()
  } catch (error) {
    console.error('Error fetching equipment data:', error)
    return null
  }
}

function getStatusColor(status: string) {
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

function getStatusLabel(status: string) {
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

function getConditionColor(condition: string) {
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

function getConditionLabel(condition: string) {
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

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export default function PublicEquipmentPage({ 
  params 
}: { 
  params: Promise<{ assignmentId: string }> 
}) {
  const [equipmentData, setEquipmentData] = useState<EquipmentData | null>(null)
  const [loading, setLoading] = useState(true)
  const [showFullIMEI, setShowFullIMEI] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  React.useEffect(() => {
    async function loadData() {
      const { assignmentId } = await params
      const data = await getEquipmentData(assignmentId)
      setEquipmentData(data)
      
      // Check if user is logged in by trying to access dashboard
      try {
        const response = await fetch('/api/auth/session', {
          credentials: 'include'
        })
        setIsLoggedIn(response.ok)
      } catch (error) {
        setIsLoggedIn(false)
      }
      
      setLoading(false)
    }
    loadData()
  }, [params])

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Chargement des informations...</p>
        </div>
      </div>
    )
  }

  if (!equipmentData) {
    notFound()
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Détails de l'Équipement</h1>
              <p className="text-gray-600">Attribution #{equipmentData.assignment_number}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={getStatusColor(equipmentData.equipment.status)}>
                {getStatusLabel(equipmentData.equipment.status)}
              </Badge>
              <Badge variant="outline" className={getConditionColor(equipmentData.equipment.condition)}>
                {getConditionLabel(equipmentData.equipment.condition)}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="grid gap-6 md:grid-cols-2">
          {/* Equipment Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5 text-blue-600" />
                Informations Équipement
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{equipmentData.equipment.category_icon}</span>
                <div>
                  <h3 className="font-semibold text-lg">{equipmentData.equipment.model}</h3>
                  <p className="text-gray-600">{equipmentData.equipment.brand}</p>
                  <p className="text-sm text-gray-500">{equipmentData.equipment.model_number}</p>
                </div>
              </div>
              
              <Separator />
              
              <div className="space-y-3">
                <div>
                  <span className="text-sm font-medium text-gray-600">Catégorie:</span>
                  <p className="text-sm">{equipmentData.equipment.category_name}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-600">Numéro de série:</span>
                  <p className="text-sm font-mono">{equipmentData.equipment.serial_number || 'N/A'}</p>
                </div>
                {(equipmentData.equipment.imei_1 || equipmentData.equipment.imei_2) && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-600">IMEI:</span>
                      {isLoggedIn && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowFullIMEI(!showFullIMEI)}
                          className="h-7 px-2 text-xs"
                        >
                          {showFullIMEI ? (
                            <>
                              <EyeOff className="h-3 w-3 mr-1" />
                              Masquer
                            </>
                          ) : (
                            <>
                              <Eye className="h-3 w-3 mr-1" />
                              Afficher complet
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                    {equipmentData.equipment.imei_1 && (
                      <div>
                        <span className="text-xs text-gray-500">IMEI 1:</span>
                        <p className="text-sm font-mono">
                          {showFullIMEI 
                            ? equipmentData.equipment.imei_1 
                            : equipmentData.equipment.imei_1.slice(0, -4).replace(/\d/g, '*') + equipmentData.equipment.imei_1.slice(-4)
                          }
                        </p>
                      </div>
                    )}
                    {equipmentData.equipment.imei_2 && (
                      <div>
                        <span className="text-xs text-gray-500">IMEI 2:</span>
                        <p className="text-sm font-mono">
                          {showFullIMEI 
                            ? equipmentData.equipment.imei_2 
                            : equipmentData.equipment.imei_2.slice(0, -4).replace(/\d/g, '*') + equipmentData.equipment.imei_2.slice(-4)
                          }
                        </p>
                      </div>
                    )}
                  </div>
                )}
                {equipmentData.equipment.ip_address && (
                  <div>
                    <span className="text-sm font-medium text-gray-600">Adresse IP:</span>
                    <p className="text-sm font-mono">{equipmentData.equipment.ip_address}</p>
                  </div>
                )}
                {equipmentData.equipment.characteristics && (
                  <div>
                    <span className="text-sm font-medium text-gray-600">Caractéristiques:</span>
                    <p className="text-sm">{equipmentData.equipment.characteristics}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* User Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-green-600" />
                Utilisateur Responsable
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-semibold text-lg">{equipmentData.user.full_name}</h3>
                <p className="text-gray-600">{equipmentData.user.email}</p>
                <Badge variant="outline" className="mt-2">
                  {equipmentData.user.role}
                </Badge>
              </div>
              
              <Separator />
              
              <div className="space-y-3">
                <div>
                  <span className="text-sm font-medium text-gray-600">Département:</span>
                  <p className="text-sm">{equipmentData.user.department}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-600">Filiale:</span>
                  <p className="text-sm">{equipmentData.user.subsidiary}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Assignment Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-purple-600" />
                Informations Attribution
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div>
                  <span className="text-sm font-medium text-gray-600">Date d'attribution:</span>
                  <p className="text-sm">{formatDate(equipmentData.assignment.assigned_date)}</p>
                </div>
                {equipmentData.assignment.returned_date && (
                  <div>
                    <span className="text-sm font-medium text-gray-600">Date de retour:</span>
                    <p className="text-sm">{formatDate(equipmentData.assignment.returned_date)}</p>
                  </div>
                )}
                {equipmentData.assignment.notes && (
                  <div>
                    <span className="text-sm font-medium text-gray-600">Notes:</span>
                    <p className="text-sm bg-gray-50 p-2 rounded">{equipmentData.assignment.notes}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Contact Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-blue-600" />
                Contact
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-600">
                Pour toute question concernant cet équipement, contactez notre équipe IT.
              </p>
              <div className="space-y-3">
                <div>
                  <span className="text-sm font-medium text-gray-600">Email de contact:</span>
                  <p className="text-sm">
                    <a 
                      href="mailto:peggy@sofimedmaroc.com" 
                      className="text-blue-600 hover:text-blue-800 underline"
                    >
                     administrator@sofimedmaroc.com
                    </a>
                  </p>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-600">Service:</span>
                  <p className="text-sm">Support IT - SOFIMED MAROC</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>Page consultée le {formatDate(equipmentData.metadata.access_date)}</p>
          <p className="mt-1">Système de Gestion de Stock - Accès Public</p>
        </div>
      </div>
    </div>
  )
}

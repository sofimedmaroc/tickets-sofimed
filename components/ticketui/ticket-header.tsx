"use client"

import { useState, useEffect } from "react"
import { StatusBadge, PriorityBadge, DepartmentBadge } from "@/lib/ticket-badges"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { X, Plus, Users, Building, Globe } from "lucide-react"
import { ParticipantSelector } from "./participant-selector"
import { 
  getTicketParticipantDetails, 
  removeTicketParticipant 
} from "@/app/dashboard/tickets/_actions"

interface ParticipantDetail {
  participant_type: 'user' | 'department' | 'subsidiary'
  participant_value: string
  user_id?: string
  user_name?: string
  user_email?: string
  user_avatar?: string
  user_role?: string
  department_name?: string
  subsidiary_name?: string
}

interface TicketHeaderProps {
  ticketId: string
  title: string
  createdAt: string
  status: "open" | "closed" | "pending" | "resolved"
  priority: "low" | "medium" | "high" | "urgent"
  department: "support" | "sales" | "hr" | "marketing" | "engineering" | "finance" | "security" | "general"
}

export function TicketHeader({
  ticketId,
  title,
  createdAt,
  status,
  priority,
  department
}: TicketHeaderProps) {
  const [participants, setParticipants] = useState<ParticipantDetail[]>([])
  const [isParticipantSelectorOpen, setIsParticipantSelectorOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  const loadParticipants = async () => {
    setIsLoading(true)
    try {
      const details = await getTicketParticipantDetails(ticketId)
      setParticipants(details)
    } catch (error) {
      console.error('Error loading participants:', error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadParticipants()
  }, [ticketId])

  const handleRemoveParticipant = async (type: 'user' | 'department' | 'subsidiary', value: string) => {
    try {
      const result = await removeTicketParticipant(ticketId, type, value)
      if (result.success) {
        loadParticipants() // Reload participants
      }
    } catch (error) {
      console.error('Error removing participant:', error)
    }
  }

  const getParticipantIcon = (type: 'user' | 'department' | 'subsidiary') => {
    switch (type) {
      case 'user': return <Users className="h-3 w-3" />
      case 'department': return <Building className="h-3 w-3" />
      case 'subsidiary': return <Globe className="h-3 w-3" />
    }
  }

  const getParticipantColor = (type: 'user' | 'department' | 'subsidiary', index: number) => {
    const colors = {
      user: ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-cyan-500'],
      department: ['bg-orange-500', 'bg-amber-500', 'bg-yellow-500'],
      subsidiary: ['bg-teal-500', 'bg-emerald-500', 'bg-lime-500']
    }
    return colors[type][index % colors[type].length]
  }

  const displayParticipants = participants.slice(0, 4)
  const remainingCount = participants.length - 4

  return (
    <div className="border-b p-4 bg-sidebar rounded-lg border border-gray-400/50">
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
            <span className="text-sm text-gray-400">•</span>
            <span className="text-sm text-gray-500">{createdAt}</span>
          </div>

          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-2">
              <StatusBadge status={status} />
              <PriorityBadge priority={priority} />
              <DepartmentBadge department={department} />
            </div>

            {/* Ticket Participants */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 font-medium">Participants:</span>
              
              {isLoading ? (
                <div className="flex gap-1">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="w-6 h-6 bg-gray-200 rounded-full animate-pulse" />
                  ))}
                </div>
              ) : (
                <>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="*:data-[slot=avatar]:ring-background flex -space-x-2 *:data-[slot=avatar]:ring-2 cursor-pointer">
                        {displayParticipants.map((participant, index) => (
                          <Avatar key={`${participant.participant_type}-${participant.participant_value}`} className="w-6 h-6">
                            {participant.participant_type === 'user' && participant.user_avatar ? (
                              <AvatarImage src={participant.user_avatar} />
                            ) : null}
                            <AvatarFallback className={`${getParticipantColor(participant.participant_type, index)} text-white font-semibold text-xs flex items-center justify-center`}>
                              {participant.participant_type === 'user' 
                                ? participant.user_name?.split(' ').map(n => n[0]).join('').toUpperCase() || 'U'
                                : participant.participant_type === 'department'
                                ? <Building className="h-3 w-3" />
                                : <Globe className="h-3 w-3" />}
                            </AvatarFallback>
                          </Avatar>
                        ))}
                        {remainingCount > 0 && (
                          <Avatar className="w-6 h-6">
                            <AvatarFallback className="bg-gray-500 text-white font-semibold text-xs">
                              +{remainingCount}
                            </AvatarFallback>
                          </Avatar>
                        )}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" align="end" className="max-w-sm bg-gray-900 border-gray-700 text-white p-4 mt-2">
                      <div className="space-y-3">
                        <div className="pb-2 border-b border-gray-700">
                          <div className="font-semibold text-white">Ticket Participants</div>
                          <div className="text-xs text-gray-400">{participants.length} participants can interact with this ticket</div>
                        </div>

                        <div className="space-y-2">
                          {participants.map((participant, index) => (
                            <div key={`${participant.participant_type}-${participant.participant_value}`} className="flex items-center gap-2 text-sm group/participant">
                              <Avatar className="w-6 h-6">
                                {participant.participant_type === 'user' && participant.user_avatar ? (
                                  <AvatarImage src={participant.user_avatar} />
                                ) : null}
                                <AvatarFallback className={`${getParticipantColor(participant.participant_type, index)} text-white font-semibold text-xs flex items-center justify-center`}>
                                  {participant.participant_type === 'user' 
                                    ? participant.user_name?.split(' ').map(n => n[0]).join('').toUpperCase() || 'U'
                                    : participant.participant_type === 'department'
                                    ? <Building className="h-3 w-3" />
                                    : <Globe className="h-3 w-3" />}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  {getParticipantIcon(participant.participant_type)}
                                  <span className="text-gray-300 font-medium">
                                    {participant.participant_type === 'user' 
                                      ? participant.user_name || 'Unknown User'
                                      : participant.participant_type === 'department'
                                      ? participant.department_name || participant.participant_value
                                      : participant.subsidiary_name || participant.participant_value}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                  {/* <Badge variant="outline" className="text-xs text-gray-400 border-gray-600">
                                    {participant.participant_type === 'user' ? 'Individual User' : 
                                     participant.participant_type === 'department' ? 'Department Access' : 'Subsidiary Access'}
                                  </Badge> */}
                                  {/* {participant.participant_type === 'user' && participant.user_role && (
                                    <Badge variant="outline" className="text-xs text-gray-400 border-gray-600">
                                      {participant.user_role}
                                    </Badge>
                                  )} */}
                                  {participant.participant_type === 'user' && participant.user_email && (
                                    <span className="text-xs text-gray-500">
                                      {participant.user_email}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0 opacity-0 group-hover/participant:opacity-100 transition-opacity text-gray-400 hover:text-red-400 hover:bg-red-500/10"
                                onClick={() => handleRemoveParticipant(participant.participant_type, participant.participant_value)}
                                title={`Remove ${participant.participant_type === 'user' ? 'user' : participant.participant_type} participant`}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </TooltipContent>
                  </Tooltip>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-gray-500 hover:text-blue-600 hover:bg-blue-50"
                    onClick={() => setIsParticipantSelectorOpen(true)}
                    title="Add participant"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <ParticipantSelector
        ticketId={ticketId}
        isOpen={isParticipantSelectorOpen}
        onClose={() => setIsParticipantSelectorOpen(false)}
        onParticipantAdded={loadParticipants}
      />
    </div>
  )
}
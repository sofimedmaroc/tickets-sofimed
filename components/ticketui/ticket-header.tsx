"use client"

import { StatusBadge, PriorityBadge, DepartmentBadge } from "@/lib/ticket-badges"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogTrigger , DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { X, Plus } from "lucide-react"

interface Participant {
  id: string
  name: string
  initials: string
  role: string
  color: string
  canRemove?: boolean
}

interface TicketHeaderProps {
  title: string
  createdAt: string
  status: "open" | "closed" | "pending" | "resolved"
  priority: "low" | "medium" | "high" | "urgent"
  department: "support" | "sales" | "technical" | "billing"
  participants: Participant[]
  onRemoveParticipant?: (participantId: string) => void
  onAddParticipant?: () => void
  addParticipantDialog?: React.ReactNode
}

export function TicketHeader({
  title,
  createdAt,
  status,
  priority,
  department,
  participants,
  onRemoveParticipant,
  onAddParticipant,
  addParticipantDialog
}: TicketHeaderProps) {
  const displayParticipants = participants.slice(0, 3)
  const remainingCount = participants.length - 3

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
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="*:data-[slot=avatar]:ring-background flex -space-x-2 *:data-[slot=avatar]:ring-2 cursor-pointer">
                    {displayParticipants.map((participant) => (
                      <Avatar key={participant.id} className="w-6 h-6">
                        <AvatarFallback className={`${participant.color} text-white font-semibold text-xs`}>
                          {participant.initials}
                        </AvatarFallback>
                      </Avatar>
                    ))}
                    {remainingCount > 0 && (
                      <Avatar className="w-6 h-6">
                        <AvatarFallback className="bg-purple-500 text-white font-semibold text-xs">
                          +{remainingCount}
                        </AvatarFallback>
                      </Avatar>
                    )}
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom" align="end" className="max-w-sm bg-gray-900 border-gray-700 text-white p-4 mt-2">
                  <div className="space-y-3">
                    <div className="pb-2 border-b border-gray-700 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-white">Ticket Participants</div>
                        <div className="text-xs text-gray-400">{participants.length} people can interact with this ticket</div>
                      </div>

                    </div>

                    <div className="space-y-2">
                      {participants.map((participant) => (
                        <div key={participant.id} className="flex items-center gap-2 text-sm group/participant">
                          <Avatar className="w-6 h-6">
                            <AvatarFallback className={`${participant.color} text-white font-semibold text-xs`}>
                              {participant.initials}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1">
                            <span className="text-gray-300 font-medium">{participant.name}</span>
                            <span className="text-gray-500 text-xs ml-2">({participant.role})</span>
                          </div>
                          {participant.canRemove !== false && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 opacity-0 group-hover/participant:opacity-100 transition-opacity text-gray-400 hover:text-red-400 hover:bg-red-500/10"
                              onClick={() => onRemoveParticipant?.(participant.id)}
                              disabled={!participant.canRemove}
                              title={participant.canRemove ? "Remove from ticket" : "Cannot remove ticket creator"}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </TooltipContent>
              </Tooltip>
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-gray-400 hover:text-white hover:bg-gray-700 rounded-md cursor-pointer"
                    onClick={onAddParticipant}
                    title="Add participants"
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[425px]">
                  <DialogHeader>
                    <DialogTitle>Edit profile</DialogTitle>
                    <DialogDescription>
                      Make changes to your profile here. Click save when you&apos;re
                      done.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4">
                    Something
                  
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline">Cancel</Button>
                    </DialogClose>
                    <Button type="submit">Save changes</Button>
                  </DialogFooter>
                </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>
    </div>
    </div >
  )
}
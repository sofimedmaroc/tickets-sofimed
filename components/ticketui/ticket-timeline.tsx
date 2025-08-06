"use client"

import { useCallback, useMemo } from 'react'
import ReactFlow, {
  Node,
  Edge,
  addEdge,
  ConnectionMode,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  MarkerType,
  Position,
  Handle,
} from 'reactflow'
import 'reactflow/dist/style.css'
import { 
  CircleDot, 
  Play, 
  MessageCircle, 
  CheckCircle, 
  XCircle, 
  Clock,
  AlertTriangle,
  Users
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

interface TicketTimelineProps {
  ticketData: {
    id?: string
    title: string
    status: string
    created_at: string
    updated_at?: string
    creator?: {
      full_name: string
    }
  }
  messages: {
    id: string
    timestamp: string
    content: string
    author: {
      name: string
    }
  }[]
  timelineEvents?: {
    event_id: string
    event_type: string
    event_timestamp: string
    event_category: string
    event_description: string
    event_data: string
    user_name: string
    user_email: string
    user_avatar: string | null
    metadata: any
  }[]
}

// Custom node component for timeline events
const TimelineNode = ({ data }: { data: any }) => {
  const getIcon = () => {
    // For status changes, use icon based on the new status
    if (data.type === 'status_changed' || data.type === 'ticket_updated') {
      const statusChange = data.metadata?.status_change || data.metadata?.changes?.status?.new
      if (statusChange) {
        switch (statusChange) {
          case 'resolved':
            return <CheckCircle className="h-4 w-4 text-green-600" />
          case 'in_progress':
            return <Play className="h-4 w-4 text-yellow-600" />
          case 'cancelled':
            return <XCircle className="h-4 w-4 text-red-600" />
          case 'pending':
            return <Clock className="h-4 w-4 text-orange-600" />
          case 'closed':
            return <CheckCircle className="h-4 w-4 text-gray-600" />
          case 'open':
            return <CircleDot className="h-4 w-4 text-blue-600" />
          default:
            return <Play className="h-4 w-4 text-gray-500" />
        }
      }
    }

    // Default icons for other event types
    switch (data.type) {
      case 'created':
      case 'ticket_created':
        return <CircleDot className="h-4 w-4 text-blue-600" />
      case 'message':
      case 'message_sent':
      case 'comment_created':
        return <MessageCircle className="h-4 w-4 text-gray-600" />
      case 'participant_added':
      case 'participant_removed':
        return <Users className="h-4 w-4 text-purple-600" />
      case 'attachment_added':
        return <CircleDot className="h-4 w-4 text-indigo-600" />
      default:
        return <AlertTriangle className="h-4 w-4 text-gray-400" />
    }
  }

  const getNodeColor = () => {
    // For status changes, use the actual status color
    if (data.type === 'status_changed' || data.type === 'ticket_updated') {
      const statusChange = data.metadata?.status_change || data.metadata?.changes?.status?.new
      if (statusChange) {
        switch (statusChange) {
          case 'resolved':
            return 'border-green-500 bg-green-50'
          case 'in_progress':
            return 'border-yellow-500 bg-yellow-50'
          case 'cancelled':
            return 'border-red-500 bg-red-50'
          case 'pending':
            return 'border-orange-500 bg-orange-50'
          case 'closed':
            return 'border-gray-600 bg-gray-100'
          case 'open':
            return 'border-blue-500 bg-blue-50'
          default:
            return 'border-gray-400 bg-gray-50'
        }
      }
    }

    // Default colors for other event types
    switch (data.type) {
      case 'created':
      case 'ticket_created':
        return 'border-blue-500 bg-blue-50'
      case 'message':
      case 'message_sent':
      case 'comment_created':
        return 'border-gray-400 bg-gray-50'
      case 'participant_added':
      case 'participant_removed':
        return 'border-purple-500 bg-purple-50'
      case 'attachment_added':
        return 'border-indigo-500 bg-indigo-50'
      default:
        return 'border-gray-400 bg-gray-50'
    }
  }

  return (
    <div className={`px-3 py-2 rounded-lg border-2 ${getNodeColor()} min-w-[200px] max-w-[250px] shadow-sm relative`}>
      <Handle type="target" position={Position.Left} className="w-3 h-3 bg-gray-400" />
      <div className="flex items-center gap-2 mb-1">
        {getIcon()}
        <span className="font-semibold text-sm capitalize">{data.label}</span>
      </div>
      <div className="text-xs text-gray-600 mb-1">{data.timestamp}</div>
      {/* {data.description && (
        <div className="text-xs text-gray-700 break-words">{data.description}</div>
      )} */}
      {/* Show participant info for participant events */}
      {(data.type === 'participant_added' || data.type === 'participant_removed') && data.metadata?.participant_profile && (
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-purple-200">
          <Avatar className="w-6 h-6">
            {data.metadata.participant_profile.avatar_url && (
              <AvatarImage src={data.metadata.participant_profile.avatar_url} alt={data.metadata.participant_profile.full_name} />
            )}
            <AvatarFallback className="text-xs bg-purple-500 text-white">
              {data.metadata.participant_profile.full_name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="text-xs text-purple-700 font-semibold">{data.metadata.participant_profile.full_name}</span>
            <span className="text-xs text-gray-500">{data.metadata.participant_profile.email}</span>
          </div>
        </div>
      )}
      
      {/* Show action author for all events */}
      {data.author && (
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-gray-200">
          <span className="text-xs text-gray-600 font-medium">By : </span>
          <Avatar className="w-5 h-5">
            {data.user_avatar && (
              <AvatarImage src={data.user_avatar} alt={data.author} />
            )}
            <AvatarFallback className="text-xs bg-blue-500 text-white">
              {data.author.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)}
            </AvatarFallback>
          </Avatar>
          <span className="text-xs text-gray-600 font-medium">{data.author}</span>
        </div>
      )}
      <Handle type="source" position={Position.Right} className="w-3 h-3 bg-gray-400" />
    </div>
  )
}

const nodeTypes = {
  timeline: TimelineNode,
}

export function TicketTimeline({ ticketData, messages, timelineEvents }: TicketTimelineProps) {
  // Generate timeline nodes and edges
  const { initialNodes, initialEdges } = useMemo(() => {
    const nodes: Node[] = []
    const edges: Edge[] = []
    let xPosition = 50
    const xSpacing = 300 // Horizontal spacing between nodes

    console.log('📊 Timeline Events:', timelineEvents) // Debug log

    // Use timeline events if available, otherwise fall back to basic timeline
    if (timelineEvents && timelineEvents.length > 0) {
      console.log('✅ Using enhanced timeline events')
      
      let lastNodeId: string | null = null
      
      timelineEvents.forEach((event, index) => {
        const nodeId = `event-${event.event_id}`
        
        const node = {
          id: nodeId,
          type: 'timeline',
          position: { x: xPosition, y: 100 }, // Fixed Y position, varying X
          data: {
            type: event.event_type,
            label: event.event_description,
            timestamp: new Date(event.event_timestamp).toLocaleString(),
            description: event.event_data,
            author: event.user_name || 'System',
            user_avatar: event.user_avatar,
            metadata: event.metadata
          },
          sourcePosition: Position.Right, // Changed to horizontal flow
          targetPosition: Position.Left,  // Changed to horizontal flow
        }

        nodes.push(node)

        // Add edge to previous node
        if (lastNodeId) {
          edges.push({
            id: `edge-${lastNodeId}-${nodeId}`,
            source: lastNodeId,
            target: nodeId,
            type: 'smoothstep',
            animated: true,
            style: {
              stroke: '#64748b',
              strokeWidth: 2,
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: '#64748b',
            },
          })
        }

        lastNodeId = nodeId
        xPosition += xSpacing // Move horizontally instead of vertically
      })
    } else {
      console.log('⚠️ Using fallback timeline (no enhanced events)')
      
      // Fallback to basic timeline
      nodes.push({
        id: 'created',
        type: 'timeline',
        position: { x: xPosition, y: 100 },
        data: {
          type: 'created',
          label: 'Ticket Created',
          timestamp: new Date(ticketData.created_at).toLocaleString(),
          description: `"${ticketData.title}"`,
          author: ticketData.creator?.full_name || 'Unknown User'
        },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
      })

      let lastNodeId = 'created'
      xPosition += xSpacing

      // Add current status if not "open"
      if (ticketData.status !== 'open') {
        const statusNodeId = `status-${ticketData.status}`
        const statusNode = {
          id: statusNodeId,
          type: 'timeline',
          position: { x: xPosition, y: 100 },
          data: {
            type: ticketData.status,
            label: `Status: ${ticketData.status.replace(/_/g, " ")}`,
            timestamp: new Date(ticketData.updated_at || ticketData.created_at).toLocaleString(),
            description: `Ticket marked as ${ticketData.status}`
          },
          sourcePosition: Position.Right,
          targetPosition: Position.Left,
        }
        
        nodes.push(statusNode)
        edges.push({
          id: `edge-${lastNodeId}-${statusNodeId}`,
          source: lastNodeId,
          target: statusNodeId,
          type: 'smoothstep',
          animated: true,
          style: {
            stroke: '#64748b',
            strokeWidth: 2,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: '#64748b',
          },
        })
        
        lastNodeId = statusNodeId
        xPosition += xSpacing
      }

      // Add message nodes from messages prop
      messages.forEach((message, index) => {
        const messageNodeId = `message-${message.id}`
        const messageNode = {
          id: messageNodeId,
          type: 'timeline',
          position: { x: xPosition, y: 100 },
          data: {
            type: 'message',
            label: 'Message Sent',
            timestamp: message.timestamp,
            description: message.content && typeof message.content === 'string' && message.content.length > 100 
              ? `"${message.content.substring(0, 100)}..."`
              : `"${message.content}"`,
            author: message.author.name
          },
          sourcePosition: Position.Right,
          targetPosition: Position.Left,
        }

        nodes.push(messageNode)
        edges.push({
          id: `edge-${lastNodeId}-${messageNodeId}`,
          source: lastNodeId,
          target: messageNodeId,
          type: 'smoothstep',
          animated: true,
          style: {
            stroke: '#64748b',
            strokeWidth: 2,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: '#64748b',
          },
        })

        lastNodeId = messageNodeId
        xPosition += xSpacing
      })
    }

    console.log('🎯 Generated nodes:', nodes.length)
    console.log('🔗 Generated edges:', edges.length)

    return { initialNodes: nodes, initialEdges: edges }
  }, [ticketData, messages, timelineEvents])

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)

  const onConnect = useCallback(
    (params: any) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  )

  return (
    <div className="h-full w-full bg-white">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        connectionMode={ConnectionMode.Strict}
        fitView
        fitViewOptions={{
          padding: 0.3,
          minZoom: 0.3,
          maxZoom: 1.2,
        }}
        className="bg-gray-50"
        panOnDrag={true}
        zoomOnScroll={true}
        zoomOnPinch={true}
        panOnScroll={false}
        defaultViewport={{ x: 0, y: 0, zoom: 0.8 }}
      >
        <Background color="#e5e7eb" gap={20} />
        <Controls />
      </ReactFlow>
    </div>
  )
}
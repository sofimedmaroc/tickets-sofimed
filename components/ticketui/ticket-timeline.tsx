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
  AlertTriangle
} from 'lucide-react'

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
    switch (data.type) {
      case 'created':
        return <CircleDot className="h-4 w-4 text-blue-500" />
      case 'in_progress':
        return <Play className="h-4 w-4 text-yellow-500" />
      case 'message':
        return <MessageCircle className="h-4 w-4 text-gray-500" />
      case 'resolved':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'cancelled':
        return <XCircle className="h-4 w-4 text-red-500" />
      case 'pending':
        return <Clock className="h-4 w-4 text-orange-500" />
      default:
        return <AlertTriangle className="h-4 w-4 text-gray-400" />
    }
  }

  const getNodeColor = () => {
    switch (data.type) {
      case 'created':
        return 'border-blue-500 bg-blue-50'
      case 'in_progress':
        return 'border-yellow-500 bg-yellow-50'
      case 'message':
        return 'border-gray-400 bg-gray-50'
      case 'resolved':
        return 'border-green-500 bg-green-50'
      case 'cancelled':
        return 'border-red-500 bg-red-50'
      case 'pending':
        return 'border-orange-500 bg-orange-50'
      default:
        return 'border-gray-400 bg-gray-50'
    }
  }

  return (
    <div className={`px-3 py-2 rounded-lg border-2 ${getNodeColor()} min-w-[200px] shadow-sm relative`}>
      <Handle type="target" position={Position.Top} className="w-3 h-3 bg-gray-400" />
      <div className="flex items-center gap-2 mb-1">
        {getIcon()}
        <span className="font-semibold text-sm capitalize">{data.label}</span>
      </div>
      <div className="text-xs text-gray-600 mb-1">{data.timestamp}</div>
      {data.description && (
        <div className="text-xs text-gray-700">{data.description}</div>
      )}
      {data.author && (
        <div className="text-xs text-gray-500 mt-1">by {data.author}</div>
      )}
      <Handle type="source" position={Position.Bottom} className="w-3 h-3 bg-gray-400" />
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
    let yPosition = 0
    const ySpacing = 150

    // Add ticket creation node
    nodes.push({
      id: 'created',
      type: 'timeline',
      position: { x: 250, y: yPosition },
      data: {
        type: 'created',
        label: 'Ticket Created',
        timestamp: new Date(ticketData.created_at).toLocaleString(),
        description: `"${ticketData.title}"`,
        author: ticketData.creator?.full_name || 'Unknown User'
      },
      sourcePosition: Position.Bottom,
      targetPosition: Position.Top,
    })

    let lastNodeId = 'created'
    yPosition += ySpacing

    // Add status change nodes (if there's a way to track status history)
    // For now, we'll add current status if it's not "open"
    if (ticketData.status !== 'open') {
      const statusNodeId = `status-${ticketData.status}`
      const statusNode = {
        id: statusNodeId,
        type: 'timeline',
        position: { x: 250, y: yPosition },
        data: {
          type: ticketData.status,
          label: `Status: ${ticketData.status.replace(/_/g, " ")}`,
          timestamp: new Date(ticketData.updated_at || ticketData.created_at).toLocaleString(),
          description: `Ticket marked as ${ticketData.status}`
        },
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
      }
      
      nodes.push(statusNode)
      edges.push({
        id: `edge-${lastNodeId}-${statusNodeId}`,
        source: lastNodeId,
        target: statusNodeId,
        type: 'smoothstep',
        animated: true,
        style: {
          stroke: '#000',
          strokeWidth: 2,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: '#64748b',
        },
      })
      
      lastNodeId = statusNodeId
      yPosition += ySpacing
    }

    // Add message nodes
    messages.forEach((message, index) => {
      const messageNodeId = `message-${message.id}`
      const messageNode = {
        id: messageNodeId,
        type: 'timeline',
        position: { x: 250, y: yPosition },
        data: {
          type: 'message',
          label: 'Message Sent',
          timestamp: message.timestamp,
          description: message.content && typeof message.content === 'string' && message.content.length > 100 
            ? `"${message.content.substring(0, 100)}..."`
            : `"${message.content}"`,
          author: message.author.name
        },
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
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
      yPosition += ySpacing
    })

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
          padding: 0.2,
          minZoom: 0.5,
          maxZoom: 1.5,
        }}
        className="bg-gray-50"
      >
        <Background color="#e5e7eb" gap={20} />
        <Controls />
      </ReactFlow>
    </div>
  )
}
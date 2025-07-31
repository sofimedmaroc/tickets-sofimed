"use client"

import { Circle, PlayCircle, CheckCircle, ArrowUp, Zap, DollarSign } from "lucide-react"

export function IconTest() {
  return (
    <div className="p-8 space-y-4">
      <h2 className="text-xl font-bold">Icon Test</h2>
      
      <div className="space-y-2">
        <div className="text-sm font-medium">Raw Icons (different sizes):</div>
        <div className="flex items-center gap-4">
          <Circle className="w-3 h-3 text-blue-600" />
          <PlayCircle className="w-4 h-4 text-yellow-600" />
          <CheckCircle className="w-5 h-5 text-green-600" />
          <ArrowUp className="w-6 h-6 text-orange-600" />
          <Zap className="w-8 h-8 text-red-600" />
          <DollarSign className="w-10 h-10 text-emerald-600" />
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-medium">Icons in Badge-like containers:</div>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-blue-50 border border-blue-200 rounded text-blue-700">
            <Circle className="w-3 h-3" />
            Open
          </div>
          <div className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-yellow-50 border border-yellow-200 rounded text-yellow-700">
            <PlayCircle className="w-3 h-3" />
            In Progress
          </div>
          <div className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-green-50 border border-green-200 rounded text-green-700">
            <CheckCircle className="w-3 h-3" />
            Resolved
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-medium">Icons with explicit colors:</div>
        <div className="flex items-center gap-4">
          <Circle className="w-4 h-4" style={{ color: '#2563eb' }} />
          <PlayCircle className="w-4 h-4" style={{ color: '#ca8a04' }} />
          <CheckCircle className="w-4 h-4" style={{ color: '#16a34a' }} />
          <ArrowUp className="w-4 h-4" style={{ color: '#ea580c' }} />
          <Zap className="w-4 h-4" style={{ color: '#dc2626' }} />
        </div>
      </div>
    </div>
  )
}
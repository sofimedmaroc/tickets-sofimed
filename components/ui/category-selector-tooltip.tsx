"use client"

import * as React from "react"
import { Check, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

interface Category {
  id: string
  name: string
  description?: string
  icon?: string
  is_active: boolean
}

interface CategorySelectorTooltipProps {
  categories: Category[]
  selectedCategoryId?: string
  onCategorySelect: (categoryId: string | null) => void
  trigger: React.ReactNode
  className?: string
}

export function CategorySelectorTooltip({
  categories,
  selectedCategoryId,
  onCategorySelect,
  trigger,
  className
}: CategorySelectorTooltipProps) {
  const [isOpen, setIsOpen] = React.useState(false)

  const selectedCategory = categories.find(cat => cat.id === selectedCategoryId)

  return (
    <TooltipProvider>
      <Tooltip open={isOpen} onOpenChange={setIsOpen}>
        <TooltipTrigger asChild>
          {trigger}
        </TooltipTrigger>
        <TooltipContent 
          side="right" 
          align="start"
          className={cn(
            "w-80 p-0 bg-white border border-gray-200 shadow-lg rounded-lg",
            className
          )}
          sideOffset={8}
        >
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-900">
                Select Assignment Category
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsOpen(false)}
                className="h-6 w-6 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {/* Clear Filter Option */}
              <button
                onClick={() => {
                  onCategorySelect(null)
                  setIsOpen(false)
                }}
                className={cn(
                  "w-full flex items-center justify-between p-3 rounded-lg border transition-colors",
                  !selectedCategoryId
                    ? "bg-gray-50 border-gray-300 text-gray-900"
                    : "bg-white border-gray-200 hover:bg-gray-50 text-gray-600"
                )}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                    <span className="text-sm font-medium text-gray-600">
                      ✕
                    </span>
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm">Toutes les catégories</div>
                    <div className="text-xs text-gray-500 mt-1">
                      Afficher toutes les attributions
                    </div>
                  </div>
                </div>
                
                {!selectedCategoryId && (
                  <Check className="h-4 w-4 text-gray-600" />
                )}
              </button>
              
              {categories.filter(cat => cat.is_active).map((category) => (
                <button
                  key={category.id}
                  onClick={() => {
                    onCategorySelect(category.id)
                    setIsOpen(false)
                  }}
                  className={cn(
                    "w-full flex items-center justify-between p-3 rounded-lg border transition-colors",
                    selectedCategoryId === category.id
                      ? "bg-blue-50 border-blue-200 text-blue-900"
                      : "bg-white border-gray-200 hover:bg-gray-50 text-gray-900"
                  )}
                >
                  <div className="flex items-center gap-3">
                    {category.icon && (
                      <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                        <span className="text-sm font-medium text-gray-600">
                          {category.icon}
                        </span>
                      </div>
                    )}
                    <div className="text-left">
                      <div className="font-medium text-sm">{category.name}</div>
                      {category.description && (
                        <div className="text-xs text-gray-500 mt-1">
                          {category.description}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {selectedCategoryId === category.id && (
                    <Check className="h-4 w-4 text-blue-600" />
                  )}
                </button>
              ))}
            </div>
            
            {selectedCategory && (
              <div className="mt-3 pt-3 border-t border-gray-200">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">Selected:</span>
                  <Badge variant="secondary" className="text-xs">
                    {selectedCategory.name}
                  </Badge>
                </div>
              </div>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Filter, Package } from "lucide-react"
import { CategorySelectorTooltip } from "@/components/ui/category-selector-tooltip"
import { getStockCategories } from "../../_actions"
// import { getStockCategories } from "../categories/_actions"

interface CategoryFilterDemoProps {
  onCategoryChange?: (category: { id: string | null, name: string | null } | null) => void
  selectedCategoryId?: string
}

export function CategoryFilterDemo({ onCategoryChange, selectedCategoryId }: CategoryFilterDemoProps) {
  const [categories, setCategories] = React.useState<Array<{ id: string; name: string; icon?: string; is_active: boolean }>>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    async function loadCategories() {
      try {
        const cats = await getStockCategories()
        setCategories(cats.map((category) => ({
          id: category.id,
          name: category.name,
          icon: category.icon ?? undefined,
          is_active: category.is_active,
        })))
      } catch (error) {
        console.error("Failed to load categories:", error)
      } finally {
        setLoading(false)
      }
    }
    loadCategories()
  }, [])

  const handleCategorySelect = (categoryId: string | null) => {
    if (categoryId === null) {
      onCategoryChange?.(null)
    } else {
      const cat = categories.find((c) => c.id === categoryId)
      onCategoryChange?.({ id: categoryId, name: cat?.name ?? null })
    }
  }

  const selectedCategory = categories.find(cat => cat.id === selectedCategoryId)

  if (loading) {
    return (
      <Button variant="outline" size="sm" disabled className="h-9">
        <Filter className="h-4 w-4 mr-2" />
        Chargement des catégories...
      </Button>
    )
  }

  return (
    <CategorySelectorTooltip
      categories={categories}
      selectedCategoryId={selectedCategoryId}
      onCategorySelect={handleCategorySelect}
      trigger={
        <Button variant="outline" size="sm" className="h-9">
          <Filter className="h-4 w-4 mr-2" />
          {selectedCategory ? (
            <div className="flex items-center gap-2">
              <span>Catégorie</span>
              <Badge variant="secondary" className="text-xs">
                {selectedCategory.name}
              </Badge>
            </div>
          ) : (
            "Toutes les Catégories"
          )}
        </Button>
      }
    />
  )
}

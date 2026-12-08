type SearchableStockModel = {
  name?: string | null
  brand?: string | null
  model?: string | null
  model_number?: string | null
  category_name?: string | null
  characteristics?: string | null
  description?: string | null
  notes?: string | null
  purchase_price?: number | null
  sell_price?: number | null
  specifications?: unknown
  assignment_identifiers?: string[]
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
}

function matchesValue(value: unknown, search: string): boolean {
  if (typeof value === "string" || typeof value === "number") {
    return normalize(String(value)).includes(search)
  }
  if (Array.isArray(value)) {
    return value.some(item => matchesValue(item, search))
  }
  if (value && typeof value === "object") {
    return Object.values(value).some(item => matchesValue(item, search))
  }
  return false
}

export function matchesStockModelSearch(model: SearchableStockModel, query: string): boolean {
  const search = normalize(query.trim())
  if (!search) return true

  return [
    model.name,
    model.brand,
    model.model,
    model.model_number,
    model.category_name,
    model.characteristics,
    model.description,
    model.notes,
    model.purchase_price,
    model.sell_price,
    model.specifications,
    model.assignment_identifiers,
  ].some(value => matchesValue(value, search))
}

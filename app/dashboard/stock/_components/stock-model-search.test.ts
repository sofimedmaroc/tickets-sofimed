import { strict as assert } from "node:assert"
import { test } from "node:test"
import { matchesStockModelSearch } from "./stock-model-search.ts"

const model = {
  name: "Ordinateur de bureau",
  brand: "Lenovo",
  model: "ThinkCentre",
  model_number: "MDL-123",
  category_name: "Matériel informatique",
  characteristics: "Processeur Intel",
  specifications: { serial_number: "SER-456", memory: { ram: "16 Go" } },
  assignment_identifiers: ["SER-789", "IMEI-123"],
}

test("recherche dans les informations et les caractéristiques du modèle", () => {
  for (const query of ["bureau", "LENOVO", "thinkcentre", "mdl-123", "materiel", "intel", "ser-456", "16 go"]) {
    assert.equal(matchesStockModelSearch(model, query), true, query)
  }
})

test("recherche les identifiants des produits attribués", () => {
  assert.equal(matchesStockModelSearch(model, "ser-789"), true)
  assert.equal(matchesStockModelSearch(model, "imei-123"), true)
})

test("gère les valeurs absentes, les recherches vides et les non-correspondances", () => {
  assert.equal(matchesStockModelSearch({}, "  "), true)
  assert.equal(matchesStockModelSearch({}, "lenovo"), false)
  assert.equal(matchesStockModelSearch(model, "absent"), false)
})

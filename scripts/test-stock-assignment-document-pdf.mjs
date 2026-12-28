import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { Module } from "node:module"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import ts from "typescript"
import { renderToBuffer } from "@react-pdf/renderer"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const componentPath = resolve(root, "lib", "stock-assignment-pdf-template.tsx")
const source = await readFile(componentPath, "utf8")
const logo = await readFile(resolve(root, "public", "logo.png"))
const sofimedLogo = await readFile(resolve(root, "public", "logo", "sofimed-min.png"))
const petronacoLogo = await readFile(resolve(root, "public", "logo", "petronaco-min.png"))
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    esModuleInterop: true,
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
})
const componentModule = new Module(componentPath)
componentModule.filename = componentPath
componentModule.paths = Module._nodeModulePaths(dirname(componentPath))
componentModule._compile(compiled.outputText, componentPath)
const { StockAssignmentPdf } = componentModule.exports

const logoDataUri = (image) => `data:image/png;base64,${image.toString("base64")}`
const baseSnapshot = {
  companyName: "SOFIMED",
  documentReference: "MAD-33333333-3333-4333-8333-333333333333",
  assignmentNumber: "STK-TEST-1",
  assignedAt: "2026-12-28T12:00:00.000Z",
  collaborator: {
    fullName: "Test Collaborateur",
    employeeId: "EMP-001",
    department: "Informatique",
    subsidiary: "Casablanca",
  },
  equipment: {
    category: "Ordinateur",
    brand: "HP",
    model: "EliteBook",
    modelReference: "840 G11",
    inventoryNumber: "INV-001",
    serialNumber: "SERIAL-001",
    imei1: null,
    imei2: null,
    condition: "good",
  },
}

const variants = [
  {
    snapshot: {
      ...baseSnapshot,
      branding: { logoDataUri: logoDataUri(sofimedLogo) },
      collaborator: { ...baseSnapshot.collaborator, subsidiary: "SOFIMED MAROC" },
    },
  },
  {
    snapshot: {
      ...baseSnapshot,
      branding: {
        logoDataUri: logoDataUri(petronacoLogo),
      },
      collaborator: { ...baseSnapshot.collaborator, subsidiary: "Petronaco" },
    },
  },
  {
    snapshot: {
      ...baseSnapshot,
      branding: { logoDataUri: logoDataUri(logo) },
      collaborator: { ...baseSnapshot.collaborator, subsidiary: null },
    },
  },
]

for (const { snapshot } of variants) {
  const pdf = await renderToBuffer(StockAssignmentPdf({ snapshot }))
  assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-")
  assert.ok(pdf.length > 1000)
}

console.log("Assignment PDF subsidiary-logo variants rendered successfully.")

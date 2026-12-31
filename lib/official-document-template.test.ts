import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import test from "node:test"
import PizZip from "pizzip"

import { getEquipmentReportFormEquipmentData } from "./equipment-report-assignment.ts"
import {
  processDocxTemplateFromBuffer,
  replaceDocxPlaceholderImage,
} from "./services/docxProcessor.ts"
import { convertDocxBufferToPdf } from "./services/pdfConverter.ts"
import { isSafePrivateReportPath } from "./document-security-rules.ts"

const root = process.cwd()
const officialPath = join(root, "docs", "MISE À DISPOSITION.docx")
const dynamicPath = join(root, "public", "templates", "equipment-provision-official-dynamic.docx")
const statePath = join(root, "public", "templates", "equipment-state-official-dynamic.docx")

function documentText(buffer: Buffer) {
  const xml = new PizZip(buffer).file("word/document.xml")?.asText()
  assert.ok(xml)
  return {
    xml,
    text: [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)]
      .map((match) => match[1]
        .replaceAll("&amp;", "&")
        .replaceAll("&apos;", "'")
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&quot;", '"'))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  }
}

function articleText(text: string, article: number) {
  const compactText = text.replace(/\s+/g, "")
  const heading = new RegExp(`ARTICLE${article}(?!\\d)`, "i")
  const match = heading.exec(compactText)
  assert.ok(match, `ARTICLE ${article} is present`)
  const nextHeading = /ARTICLE(?:\d+|PREMIER)/gi
  nextHeading.lastIndex = match.index + match[0].length
  const next = nextHeading.exec(compactText)
  return compactText
    .slice(match.index, next?.index ?? compactText.length)
    .replaceAll("${date}", "")
    .replaceAll("14/10/2025", "")
}

test("official provision template retains its legal articles, tables, and signatures", async () => {
  const [officialBuffer, dynamicBuffer] = await Promise.all([
    readFile(officialPath),
    readFile(dynamicPath),
  ])
  const official = documentText(officialBuffer)
  const dynamic = documentText(dynamicBuffer)

  assert.equal((official.xml.match(/<w:tbl(?=[ >])/g) || []).length, (dynamic.xml.match(/<w:tbl(?=[ >])/g) || []).length)
  assert.match(official.text.replace(/\s+/g, ""), /ARTICLE1/i)
  assert.match(dynamic.text.replace(/\s+/g, ""), /ARTICLE1/i)
  for (let article = 2; article <= 12; article += 1) {
    assert.equal(articleText(dynamic.text, article), articleText(official.text, article))
  }
  assert.match(dynamic.text.replace(/\s+/g, ""), /L[’']employeur/i)
  assert.match(dynamic.text.replace(/\s+/g, ""), /luetapprouv/i)
})

test("official provision template renders available fields and an empty accessories list", async () => {
  const template = await readFile(dynamicPath)
  const data = {
    nom_complet: "Collaborateur test",
    departement: "DSI",
    fonction: "Technicien",
    societe: "Société test",
    date: "31/12/2026",
    date_mise_service: "31/12/2026",
    product: "Ordinateur test",
    brand: "Marque test",
    marque: "Marque test",
    model: "Modèle test",
    serial_number: "SERIE-TEST",
    serie: "SERIE-TEST",
    imei_display: "",
    accessories: [],
  }
  let rendered = await processDocxTemplateFromBuffer(template, data)
  rendered = await replaceDocxPlaceholderImage(
    rendered,
    "${subsidiary_logo}",
    await readFile(join(root, "public", "logo.png")),
  )
  const result = documentText(rendered)
  const remainingTags = result.text.match(/\$\{[^}]+\}/g) || []
  assert.deepEqual(remainingTags, [])
  assert.match(result.text, /Collaborateur test/)
  assert.match(result.text, /SERIE-TEST/)
  assert.match(result.text, /Société test/)
})

test("official equipment state template renders with a dynamic subsidiary logo", async () => {
  let rendered = await processDocxTemplateFromBuffer(await readFile(statePath), {
    username: "Collaboratrice test",
    user_dept: "DSI",
    user_job_title: "Technicienne",
    user_phone_number: "0600000000",
    equipment_name: "Ordinateur test",
    equipment_serial: "SERIE-ETAT",
    assignment_date: "31/12/2026",
    equipment_model: "EQ-TEST",
    screen_problem: "",
    keyboard_problem: "",
    mouse_problem: "",
    loss_problem: "",
    theft_problem: "",
    motherboard_problem: "",
    other_problem: "",
    comment: "",
    date: "31/12/2026",
  })
  rendered = await replaceDocxPlaceholderImage(
    rendered,
    "${subsidiary_logo}",
    await readFile(join(root, "public", "logo.png")),
  )
  const result = documentText(rendered)
  assert.match(result.text, /Collaboratrice test/)
  assert.match(result.text, /SERIE-ETAT/)
  assert.doesNotMatch(result.text, /\$\{[^}]+\}/)
})

test("official equipment state PDFs generate for linked and historical assignments", async (context) => {
  const cases = [
    {
      equipment_name: "Écran lié test",
      equipment_number: "INV-LIE-01",
      serial_number: "SERIE-LIEE",
      imei_1: null,
      imei_2: null,
      model_number: "MOD-LIE-01",
    },
    {
      equipment_name: "Écran historique test",
      equipment_number: null,
      serial_number: "SERIE-HISTORIQUE",
      imei_1: "IMEI-HIST-1",
      imei_2: "IMEI-HIST-2",
      model_number: "MOD-HIST-01",
    },
  ]

  for (const assignment of cases) {
    const equipment = getEquipmentReportFormEquipmentData(assignment)
    let docx = await processDocxTemplateFromBuffer(await readFile(statePath), {
      username: "Collaborateur test",
      user_dept: "DSI",
      user_job_title: "Technicien",
      user_phone_number: "",
      equipment_name: equipment.equipmentName,
      equipment_serial: equipment.equipmentSerial,
      assignment_date: "",
      equipment_model: equipment.equipmentModel,
      screen_problem: "",
      keyboard_problem: "",
      mouse_problem: "",
      loss_problem: "",
      theft_problem: "",
      motherboard_problem: "",
      other_problem: "",
      comment: "",
      date: "31/12/2026",
    })
    docx = await replaceDocxPlaceholderImage(
      docx,
      "${subsidiary_logo}",
      await readFile(join(root, "public", "logo.png")),
    )
    const renderedText = documentText(docx).text
    assert.match(renderedText, new RegExp(assignment.equipment_name))
    assert.match(renderedText, new RegExp(assignment.serial_number!))
    assert.match(renderedText, new RegExp(equipment.equipmentModel))
    if (assignment.imei_1) assert.match(renderedText, new RegExp(assignment.imei_1))
    if (assignment.imei_2) assert.match(renderedText, new RegExp(assignment.imei_2))

    try {
      const pdf = await convertDocxBufferToPdf(docx)
      assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-")
    } catch (error) {
      if (error instanceof Error && /LibreOffice is not installed or not found in PATH/.test(error.message)) {
        context.skip("LibreOffice is not installed in this environment")
        return
      }
      throw error
    }
  }
})

test("official provision template converts to PDF when LibreOffice is available", async (context) => {
  let docx = await processDocxTemplateFromBuffer(await readFile(dynamicPath), { accessories: [] })
  docx = await replaceDocxPlaceholderImage(
    docx,
    "${subsidiary_logo}",
    await readFile(join(root, "public", "logo.png")),
  )
  try {
    const pdf = await convertDocxBufferToPdf(docx)
    assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-")
  } catch (error) {
    if (error instanceof Error && /LibreOffice is not installed or not found in PATH/.test(error.message)) {
      context.skip("LibreOffice is not installed in this environment")
      return
    }
    throw error
  }
})

test("private document paths accept generated DOCX and PDF UUID names", () => {
  assert.equal(isSafePrivateReportPath("reports/123e4567-e89b-42d3-a456-426614174000.docx"), true)
  assert.equal(isSafePrivateReportPath("reports/123e4567-e89b-42d3-a456-426614174000.pdf"), true)
  assert.equal(isSafePrivateReportPath("reports/../document.docx"), false)
})

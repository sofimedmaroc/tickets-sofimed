export interface StockAssignmentDocumentSnapshot {
  companyName: string
  documentReference: string
  assignmentNumber: string
  assignedAt: string
  branding: {
    logoDataUri: string
  }
  generatedDocxPath?: string
  collaborator: {
    fullName: string
    employeeId: string | null
    department: string | null
    jobTitle: string | null
    subsidiary: string | null
  }
  equipment: {
    category: string | null
    brand: string
    model: string
    modelReference: string | null
    inventoryNumber: string | null
    serialNumber: string | null
    imei1: string | null
    imei2: string | null
    condition: string | null
  }
}

export type AssignmentDocumentRegenerationPolicy =
  | "preserve_signed"
  | "reuse_ready"
  | "generate"

export function getAssignmentDocumentRegenerationPolicy(document: {
  status: string
  generationStatus: string
  generatedFilePath: string | null
}): AssignmentDocumentRegenerationPolicy {
  if (document.status === "signed") return "preserve_signed"
  if (document.generationStatus === "ready" && document.generatedFilePath) {
    return "reuse_ready"
  }
  return "generate"
}

export function isUnsignedReadyAssignmentDocument(document: {
  status: string
  generationStatus: string
}): boolean {
  return document.status === "pending_signature" && document.generationStatus === "ready"
}

export function isEligibleStockAssignmentDocumentSource(assignment: {
  status: string | null
  endedAt: string | null
  equipmentId: string | null
}): boolean {
  return Boolean(assignment.equipmentId) && (
    (assignment.status === "assigned" && assignment.endedAt === null) ||
    (assignment.status === "returned" && assignment.endedAt !== null)
  )
}

export function isStockAssignmentId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
}

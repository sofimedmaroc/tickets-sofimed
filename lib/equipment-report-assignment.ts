export interface EquipmentReportAssignmentFields {
  equipment_name: string
  equipment_number: string | null
  serial_number: string | null
  imei_1: string | null
  imei_2: string | null
  model_number: string
}

export function getEquipmentReportFormEquipmentData(assignment: EquipmentReportAssignmentFields) {
  const identifiers = [
    assignment.serial_number ? `Série : ${assignment.serial_number}` : '',
    assignment.imei_1 ? `IMEI 1 : ${assignment.imei_1}` : '',
    assignment.imei_2 ? `IMEI 2 : ${assignment.imei_2}` : '',
  ].filter(Boolean).join(' / ')

  return {
    equipmentName: assignment.equipment_name,
    equipmentSerial: identifiers,
    equipmentModel: assignment.equipment_number || assignment.model_number || '',
  }
}

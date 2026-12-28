import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer"

import type { StockAssignmentDocumentSnapshot } from "./stock-assignment-document-model"

const styles = StyleSheet.create({
  page: {
    padding: 38,
    color: "#172033",
    fontFamily: "Helvetica",
    fontSize: 10,
  },
  header: {
    alignItems: "center",
    borderBottom: "2px solid #1d4ed8",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 22,
    paddingBottom: 12,
  },
  logo: { height: 48, objectFit: "contain", width: 120 },
  company: { color: "#1d4ed8", fontSize: 15, fontWeight: "bold" },
  reference: { color: "#475569", fontSize: 8, marginTop: 5 },
  subsidiary: { color: "#475569", fontSize: 9, marginTop: 4 },
  title: {
    color: "#0f172a",
    fontSize: 17,
    fontWeight: "bold",
    marginBottom: 5,
    textAlign: "center",
  },
  subtitle: {
    color: "#475569",
    fontSize: 9,
    marginBottom: 18,
    textAlign: "center",
  },
  sectionTitle: {
    backgroundColor: "#eff6ff",
    color: "#1e3a8a",
    fontSize: 10,
    fontWeight: "bold",
    marginBottom: 7,
    marginTop: 11,
    padding: 7,
  },
  row: {
    borderBottom: "1px solid #e2e8f0",
    flexDirection: "row",
    minHeight: 25,
    paddingVertical: 6,
  },
  label: { color: "#475569", fontSize: 9, width: "38%" },
  value: { color: "#0f172a", flex: 1, fontSize: 9 },
  declaration: {
    border: "1px solid #cbd5e1",
    lineHeight: 1.5,
    marginTop: 16,
    padding: 10,
  },
  signatures: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 34,
  },
  signature: { width: "45%" },
  signatureTitle: { fontSize: 9, fontWeight: "bold" },
  signatureHint: { color: "#64748b", fontSize: 8, marginTop: 4 },
  signatureLine: {
    borderBottom: "1px solid #334155",
    height: 48,
    marginTop: 6,
  },
  footer: {
    bottom: 20,
    color: "#64748b",
    fontSize: 8,
    left: 38,
    position: "absolute",
    right: 38,
    textAlign: "center",
  },
})

function display(value: string | null | undefined) {
  return value?.trim() || "Non renseigné"
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeZone: "Africa/Casablanca",
  }).format(new Date(value))
}

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{display(value)}</Text>
    </View>
  )
}

export function StockAssignmentPdf({
  snapshot,
}: {
  snapshot: StockAssignmentDocumentSnapshot
}) {
  const identifier = [
    snapshot.equipment.serialNumber && `Série : ${snapshot.equipment.serialNumber}`,
    snapshot.equipment.imei1 && `IMEI 1 : ${snapshot.equipment.imei1}`,
    snapshot.equipment.imei2 && `IMEI 2 : ${snapshot.equipment.imei2}`,
  ].filter(Boolean).join(" · ")

  return (
    <Document title={`Mise à disposition ${snapshot.documentReference}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- React PDF Image has no alt prop. */}
          <Image src={snapshot.branding.logoDataUri} style={styles.logo} />
          <View>
            <Text style={styles.company}>{snapshot.companyName}</Text>
            {snapshot.collaborator.subsidiary && (
              <Text style={styles.subsidiary}>
                Filiale : {snapshot.collaborator.subsidiary}
              </Text>
            )}
            <Text style={styles.reference}>Référence : {snapshot.documentReference}</Text>
          </View>
        </View>

        <Text style={styles.title}>FICHE DE MISE À DISPOSITION</Text>
        <Text style={styles.subtitle}>
          Attribution {snapshot.assignmentNumber} · {formatDate(snapshot.assignedAt)}
        </Text>

        <Text style={styles.sectionTitle}>Collaborateur bénéficiaire</Text>
        <Row label="Nom et prénom" value={snapshot.collaborator.fullName} />
        <Row label="Matricule" value={snapshot.collaborator.employeeId} />
        <Row label="Service" value={snapshot.collaborator.department} />
        <Row label="Filiale" value={snapshot.collaborator.subsidiary} />

        <Text style={styles.sectionTitle}>Matériel attribué</Text>
        <Row label="Type de matériel" value={snapshot.equipment.category} />
        <Row label="Marque" value={snapshot.equipment.brand} />
        <Row label="Modèle" value={snapshot.equipment.model} />
        <Row label="Référence modèle" value={snapshot.equipment.modelReference} />
        <Row label="Identifiant inventaire" value={snapshot.equipment.inventoryNumber} />
        <Row label="Numéro de série / IMEI" value={identifier || null} />
        <Row label="État du matériel" value={snapshot.equipment.condition} />

        <View style={styles.declaration}>
          <Text>
            Je soussigné(e), bénéficiaire désigné(e) ci-dessus, reconnais avoir reçu le
            matériel décrit dans cette fiche. Je m’engage à en prendre soin, à l’utiliser
            dans le cadre professionnel et à le restituer selon les procédures de
            l’entreprise.
          </Text>
        </View>

        <View style={styles.signatures}>
          <View style={styles.signature}>
            <Text style={styles.signatureTitle}>Signature du bénéficiaire</Text>
            <Text style={styles.signatureHint}>Précédée de la mention « reçu »</Text>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureHint}>Date : ____________________</Text>
          </View>
          <View style={styles.signature}>
            <Text style={styles.signatureTitle}>Signature du responsable</Text>
            <Text style={styles.signatureHint}>Nom et fonction</Text>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureHint}>Date : ____________________</Text>
          </View>
        </View>

        <Text style={styles.footer}>
          Document généré électroniquement · {snapshot.companyName}
        </Text>
      </Page>
    </Document>
  )
}

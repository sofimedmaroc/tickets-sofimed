"use client"

import React from 'react'
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  PDFDownloadLink,
  PDFViewer,
  Font
} from '@react-pdf/renderer'

// Register fonts (you can add custom fonts here)
Font.register({
  family: 'Helvetica',
  fonts: [
    { src: 'https://fonts.gstatic.com/s/helveticaneue/v70/1Ptsg8zYS_SKggPNyC0IT4ttDfA.ttf', fontWeight: 'normal' },
    { src: 'https://fonts.gstatic.com/s/helveticaneue/v70/1Ptsg8zYS_SKggPNyC0IT4ttDfB.ttf', fontWeight: 'bold' }
  ]
})

interface FormData {
  userName?: string
  userDepartment?: string
  userRole?: string
  userEmail?: string
  equipmentName?: string
  equipmentSerial?: string
  assignmentDate?: string
  equipmentModel?: string
  screenProblem?: string
  keyboardProblem?: string
  mouseProblem?: string
  lossProblem?: string
  theftProblem?: string
  motherboardProblem?: string
  otherProblem?: string
  comments?: string
  currentDate?: string
}

// Create styles
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#ffffff',
    padding: 20,
    fontFamily: 'Helvetica',
    fontSize: 9,
  },
  header: {
    flexDirection: 'row',
    border: '1px solid #000',
    marginBottom: 15,
    height: 60,
  },
  logoSection: {
    width: '20%',
    borderRight: '1px solid #000',
    padding: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleSection: {
    flex: 1,
    padding: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 11,
    fontWeight: 'bold',
    textAlign: 'center',
    lineHeight: 1.1,
  },
  infoSection: {
    width: '15%',
    borderLeft: '1px solid #000',
    padding: 5,
    justifyContent: 'center',
  },
  infoText: {
    fontSize: 7,
    lineHeight: 1.1,
  },
  sectionTitle: {
    fontSize: 9,
    fontWeight: 'bold',
    backgroundColor: '#e6f3ff',
    padding: 3,
    marginBottom: 3,
    borderBottom: '1px solid #000',
  },
  table: {
    width: '100%',
    border: '1px solid #000',
    marginBottom: 10,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottom: '1px solid #000',
    minHeight: 20,
  },
  tableRowNoBorder: {
    flexDirection: 'row',
    minHeight: 20,
  },
  tableCell: {
    padding: 4,
    borderRight: '1px solid #000',
    flex: 1,
    justifyContent: 'center',
  },
  tableCellLabel: {
    padding: 4,
    borderRight: '1px solid #000',
    width: '30%',
    fontWeight: 'bold',
    justifyContent: 'center',
  },
  tableCellValue: {
    padding: 4,
    flex: 1,
    justifyContent: 'center',
  },
  input: {
    border: 'none',
    outline: 'none',
  },
  commentsBox: {
    border: '1px solid #000',
    padding: 6,
    minHeight: 50,
    marginBottom: 10,
  },
  footer: {
    marginTop: 10,
    textAlign: 'right',
  },
  signatureSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
  },
  signatureBox: {
    width: '45%',
  },
  signatureLine: {
    borderBottom: '1px solid #000',
    height: 20,
    marginTop: 5,
  },
  underline: {
    textDecoration: 'underline',
  },
  bold: {
    fontWeight: 'bold',
  },
  small: {
    fontSize: 7,
  },
  emptyField: {
    color: '#666',
    fontStyle: 'italic',
  },
})

interface EquipmentReportPDFProps {
  data: FormData
}

const EquipmentReportPDF: React.FC<EquipmentReportPDFProps> = ({ data }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.logoSection}>
          <Text style={styles.infoText}>[LOGO]</Text>
        </View>
        <View style={styles.titleSection}>
          <Text style={styles.title}>
            CONVENTION RELATIVE À L&apos;ÉTAT DES LIEU{'\n'}
            DU MATÉRIEL DE TRAVAIL
          </Text>
        </View>
        <View style={styles.infoSection}>
          <Text style={styles.infoText}>Code : RH05</Text>
          <Text style={styles.infoText}>Version : A</Text>
          <Text style={styles.infoText}>Date :</Text>
          <Text style={styles.infoText}>{data.currentDate || 'DATE'}</Text>
        </View>
      </View>

      {/* Personal Information Section */}
      <Text style={styles.sectionTitle}>
        Information <Text style={styles.underline}>personnelle</Text>
      </Text>
      <View style={styles.table}>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            <Text style={styles.underline}>Nom & Prénom</Text> :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.userName || <Text style={styles.emptyField}>Nom & Prénom</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            Département :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.userDepartment || <Text style={styles.emptyField}>Département</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            <Text style={styles.underline}>Fonction</Text> :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.userRole || <Text style={styles.emptyField}>Fonction</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRowNoBorder}>
          <View style={styles.tableCellLabel}>
            Numéro tél :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.userEmail || <Text style={styles.emptyField}>Numéro tél</Text>}</Text>
          </View>
        </View>
      </View>

      {/* Equipment Information Section */}
      <Text style={styles.sectionTitle}>Information sur le matériel:</Text>
      <View style={styles.table}>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            Matériel :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.equipmentName || <Text style={styles.emptyField}>Matériel</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            N° <Text style={styles.underline}>série</Text> / <Text style={styles.underline}>IMEI</Text> :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.equipmentSerial || <Text style={styles.emptyField}>N° série / IMEI</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            Date de mise en <Text style={styles.underline}>fonction</Text> :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.assignmentDate || <Text style={styles.emptyField}>Date de mise en fonction</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRowNoBorder}>
          <View style={styles.tableCellLabel}>
            Référence <Text style={styles.underline}>internet</Text> :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.equipmentModel || <Text style={styles.emptyField}>Référence internet</Text>}</Text>
          </View>
        </View>
      </View>

      {/* Problems Section */}
      <Text style={styles.sectionTitle}>
        <Text style={styles.underline}>Problème</Text> <Text style={styles.underline}>détecté</Text> sur le matériel
      </Text>
      <View style={styles.table}>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            Écran :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.screenProblem || <Text style={styles.emptyField}>Écran</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            Clavier :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.keyboardProblem || <Text style={styles.emptyField}>Clavier</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            <Text style={styles.underline}>Souris</Text> :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.mouseProblem || <Text style={styles.emptyField}>Souris</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            <Text style={styles.underline}>Perte</Text> :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.lossProblem || <Text style={styles.emptyField}>Perte</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            Vole :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.theftProblem || <Text style={styles.emptyField}>Vole</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRow}>
          <View style={styles.tableCellLabel}>
            Carte mère :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.motherboardProblem || <Text style={styles.emptyField}>Carte mère</Text>}</Text>
          </View>
        </View>
        <View style={styles.tableRowNoBorder}>
          <View style={styles.tableCellLabel}>
            Autre :
          </View>
          <View style={styles.tableCellValue}>
            <Text>{data.otherProblem || <Text style={styles.emptyField}>Autre</Text>}</Text>
          </View>
        </View>
      </View>

      {/* Comments Section */}
      <Text style={styles.sectionTitle}>
        <Text style={styles.underline}>Commentaires</Text>
      </Text>
      <View style={styles.commentsBox}>
        <Text>{data.comments || <Text style={styles.emptyField}>Commentaires</Text>}</Text>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.small}>
          Fait à Casablanca, le {data.currentDate || 'DATE'}
        </Text>
      </View>

      {/* Signatures */}
      <View style={styles.signatureSection}>
        <View style={styles.signatureBox}>
          <Text style={styles.bold}>
            L&apos;<Text style={styles.underline}>employeur</Text>,
          </Text>
          <Text style={styles.small}>
            (précédé de la mention manuscrite &quot;lu et approuvé&quot;).
               </Text>
          <View style={styles.signatureLine} />
        </View>
        <View style={styles.signatureBox}>
          <Text style={styles.bold}>
            Le <Text style={styles.underline}>responsable</Text>.
          </Text>
          <View style={styles.signatureLine} />
        </View>
      </View>
    </Page>
  </Document>
)

export default EquipmentReportPDF

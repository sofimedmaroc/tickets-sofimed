import { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Détails Équipement',
  description: 'Informations publiques sur l\'équipement attribué',
  robots: 'noindex, nofollow' // Prevent indexing of public equipment pages
}

export default function PublicEquipmentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr">
      <body className="antialiased">
        {children}
      </body>
    </html>
  )
}

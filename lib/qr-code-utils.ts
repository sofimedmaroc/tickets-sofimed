/**
 * QR Code utilities for generating shareable equipment links
 */

/**
 * Generate a shareable URL for an assignment
 */
export function generateEquipmentUrl(assignmentId: string): string {
  // Prefer runtime origin in the browser; fallback to env or localhost (SSR/build-time)
  const runtimeOrigin = typeof window !== 'undefined' ? window.location.origin : undefined
  const baseUrl = runtimeOrigin || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  return `${baseUrl}/equipment/${assignmentId}`
}

/**
 * Copy text to clipboard
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch (error) {
    console.error('Failed to copy to clipboard:', error)
    return false
  }
}

/**
 * Download QR code as image
 */
export function downloadQRCode(canvas: HTMLCanvasElement, filename: string = 'qr-code.png'): void {
  try {
    const link = document.createElement('a')
    link.download = filename
    link.href = canvas.toDataURL()
    link.click()
  } catch (error) {
    console.error('Failed to download QR code:', error)
  }
}

/**
 * Get QR code filename for assignment
 */
export function getQRCodeFilename(assignmentNumber: string): string {
  return `equipment-qr-${assignmentNumber.replace(/[^a-zA-Z0-9]/g, '-')}.png`
}

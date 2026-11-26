import { TICKET_STATUS_LABELS } from "../../../shared/ticket-status.ts"

type StatusEmailEvent = "taken_over" | "resolved" | "closed"

type StatusEmailRequest = {
  ticketId: string
  ticketNumber: string
  title: string
  recipient: string
  event: StatusEmailEvent
}

const deno = (
  globalThis as typeof globalThis & {
    Deno: {
      env: { get(name: string): string | undefined }
      serve(handler: (request: Request) => Promise<Response>): void
    }
  }
).Deno

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  Response.json(body, { status })

function isValidRequest(value: unknown): value is StatusEmailRequest {
  if (!value || typeof value !== "object") return false
  const body = value as Record<string, unknown>
  return (
    typeof body.ticketId === "string" &&
    /^[\w-]{1,128}$/.test(body.ticketId) &&
    typeof body.ticketNumber === "string" &&
    body.ticketNumber.length <= 128 &&
    typeof body.title === "string" &&
    body.title.length <= 500 &&
    typeof body.recipient === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.recipient) &&
    (body.event === "taken_over" ||
      body.event === "resolved" ||
      body.event === "closed")
  )
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }
    return entities[character]
  })
}

function getEmailContent(event: StatusEmailEvent, ticketNumber: string, title: string) {
  const messages = {
    taken_over: {
      subject: `Votre ticket ${ticketNumber} a été pris en charge`,
      text: `Votre ticket « ${title} » a été pris en charge par notre équipe.`,
      heading: "Votre ticket a été pris en charge",
    },
    resolved: {
      subject: `Le traitement de votre ticket ${ticketNumber} est terminé`,
      text: `Le problème signalé dans votre ticket « ${title} » a été traité.`,
      heading: "Votre problème a été traité",
    },
    closed: {
      subject: `Confirmation de fermeture du ticket ${ticketNumber}`,
      text: `Votre ticket « ${title} » est maintenant fermé.`,
      heading: "Votre ticket est fermé",
    },
  } satisfies Record<StatusEmailEvent, { subject: string; text: string; heading: string }>
  const message = messages[event]
  const safeNumber = escapeHtml(ticketNumber)
  const safeTitle = escapeHtml(title)
  const statusLabel =
    event === "taken_over"
      ? TICKET_STATUS_LABELS.in_progress
      : event === "resolved"
        ? TICKET_STATUS_LABELS.resolved
        : TICKET_STATUS_LABELS.closed

  return {
    ...message,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a"><h2>${message.heading}</h2><p><strong>Ticket :</strong> ${safeNumber}</p><p><strong>Sujet :</strong> ${safeTitle}</p><p><strong>Statut :</strong> ${statusLabel}</p></div>`,
  }
}

deno.serve(async (request) => {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Méthode non autorisée." }, 405)
  }

  const functionSecret = deno.env.get("TICKET_STATUS_EMAIL_FUNCTION_SECRET")
  if (!functionSecret) {
    return jsonResponse({ error: "La fonction email n’est pas configurée." }, 503)
  }
  if (request.headers.get("x-ticket-status-secret") !== functionSecret) {
    return jsonResponse({ error: "Non autorisé." }, 401)
  }

  const resendApiKey = deno.env.get("RESEND_API_KEY")
  const sender = deno.env.get("TICKET_STATUS_EMAIL_FROM")
  if (!resendApiKey || !sender) {
    return jsonResponse({ error: "Le fournisseur email n’est pas configuré." }, 503)
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return jsonResponse({ error: "Corps de requête invalide." }, 400)
  }
  if (!isValidRequest(payload)) {
    return jsonResponse({ error: "Données de notification invalides." }, 400)
  }

  const content = getEmailContent(payload.event, payload.ticketNumber, payload.title)
  let providerResponse: Response
  try {
    providerResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `ticket-status-${payload.ticketId}-${payload.event}`,
      },
      body: JSON.stringify({
        from: sender,
        to: [payload.recipient],
        subject: content.subject,
        text: content.text,
        html: content.html,
      }),
    })
  } catch (error) {
    console.error("Resend request failed:", error instanceof Error ? error.message : "unknown error")
    return jsonResponse({ error: "Le service email est temporairement indisponible." }, 502)
  }

  if (!providerResponse.ok) {
    console.error("Resend rejected status email with HTTP", providerResponse.status)
    return jsonResponse(
      { error: "Le fournisseur email a refusé la notification.", status: providerResponse.status },
      502,
    )
  }

  return jsonResponse({ success: true })
})

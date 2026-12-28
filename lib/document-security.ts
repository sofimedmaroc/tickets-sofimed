import "server-only"

import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabase-admin"
import { createClient } from "@/utils/supabase/server"
import {
  getDocumentAccessStatus,
  isSameOriginRequest,
} from "@/lib/document-security-rules"

export type DocumentActor = {
  userId: string
  role: "admin" | "manager"
}

export type DocumentAuthorization =
  | { ok: true; actor: DocumentActor }
  | { ok: false; response: NextResponse }

function accessError(status: 401 | 403 | 500, error: string): NextResponse {
  return NextResponse.json(
    { error },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  )
}

export async function requireDocumentAccess(
  adminOnly = false,
): Promise<DocumentAuthorization> {
  let supabase
  try {
    supabase = await createClient()
  } catch (error) {
    console.error("Document authentication client unavailable:", error)
    return {
      ok: false,
      response: accessError(500, "Document service unavailable"),
    }
  }

  let userId: string
  let profile: {
    role: string
    is_active: boolean
    archived_at: string | null
  } | null
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (!user) {
      return {
        ok: false,
        response: accessError(401, "Authentication required"),
      }
    }

    if (userError) {
      console.error("Unable to verify document API identity:", userError)
      return {
        ok: false,
        response: accessError(500, "Document service unavailable"),
      }
    }
    userId = user.id

    const { data: profileData, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("role, is_active, archived_at")
      .eq("id", userId)
      .maybeSingle()

    if (profileError) {
      console.error("Unable to verify document API profile:", profileError)
      return {
        ok: false,
        response: accessError(500, "Document service unavailable"),
      }
    }
    profile = profileData
  } catch (error) {
    console.error("Document API authorization check failed:", error)
    return {
      ok: false,
      response: accessError(500, "Document service unavailable"),
    }
  }

  if (!profile) {
    return {
      ok: false,
      response: accessError(403, "Insufficient permission"),
    }
  }

  const accessStatus = getDocumentAccessStatus(userId, profile, adminOnly)
  if (accessStatus !== null) {
    return {
      ok: false,
      response: accessError(accessStatus, "Insufficient permission"),
    }
  }

  if (profile.role !== "admin" && profile.role !== "manager") {
    return {
      ok: false,
      response: accessError(403, "Insufficient permission"),
    }
  }

  return {
    ok: true,
    actor: {
      userId,
      role: profile.role,
    },
  }
}

export function documentError(
  status: number,
  error: string,
): NextResponse {
  return NextResponse.json(
    { error },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  )
}

export function requireSameOriginRequest(
  request: NextRequest,
): NextResponse | null {
  if (
    isSameOriginRequest(
      request.nextUrl.origin,
      request.headers.get("origin"),
      request.headers.get("referer"),
    )
  ) {
    return null
  }
  return documentError(403, "Cross-origin request rejected")
}

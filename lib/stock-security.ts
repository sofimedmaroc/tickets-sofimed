import "server-only"

import { getCurrentUserProfile } from "@/app/dashboard/_actions"

export async function requireStockAdmin() {
  const profile = await getCurrentUserProfile()

  if (
    !profile ||
    profile.is_active !== true ||
    profile.archived_at != null ||
    profile.role !== "admin"
  ) {
    throw new Error("Cette opération est réservée aux administrateurs actifs.")
  }

  return profile
}

export async function requireStockManagerOrAdmin() {
  const profile = await getCurrentUserProfile()

  if (
    !profile ||
    profile.is_active !== true ||
    profile.archived_at != null ||
    (profile.role !== "admin" && profile.role !== "manager")
  ) {
    throw new Error(
      "Cette opération est réservée aux administrateurs et gestionnaires actifs.",
    )
  }

  return profile
}
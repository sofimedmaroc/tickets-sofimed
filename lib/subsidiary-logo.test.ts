import assert from "node:assert/strict"
import test from "node:test"

import {
  getLocalSubsidiaryLogoPath,
  getSupabaseSubsidiaryAssetPath,
} from "./subsidiary-logo.ts"

test("local subsidiary logo mapping normalizes names and prefers specific branches", () => {
  assert.equal(getLocalSubsidiaryLogoPath("SOFIMED MAROC"), "/logo/sofimed-min.png")
  assert.equal(getLocalSubsidiaryLogoPath("Sofimed FZ"), "/logo/sofimed-fz-min.png")
  assert.equal(getLocalSubsidiaryLogoPath("Jensen Pompes"), "/logo/jensen-pompes-min.png")
  assert.equal(getLocalSubsidiaryLogoPath("PETRONACO"), "/logo/petronaco-min.png")
  assert.equal(getLocalSubsidiaryLogoPath("Said You"), "/logo/said_you.png")
  assert.equal(getLocalSubsidiaryLogoPath("Unknown Branch"), null)
})

test("uploaded subsidiary logos are accepted only from this project's assets bucket", () => {
  assert.equal(
    getSupabaseSubsidiaryAssetPath(
      "https://test-project.supabase.co/storage/v1/object/public/assets/subsidiaries/logo.png",
      "https://test-project.supabase.co",
    ),
    "subsidiaries/logo.png",
  )
  assert.equal(
    getSupabaseSubsidiaryAssetPath(
      "https://other-project.supabase.co/storage/v1/object/public/assets/subsidiaries/logo.png",
      "https://test-project.supabase.co",
    ),
    null,
  )
  assert.equal(
    getSupabaseSubsidiaryAssetPath(
      "https://test-project.supabase.co/storage/v1/object/public/assets/subsidiaries/%2e%2e/logo.png",
      "https://test-project.supabase.co",
    ),
    null,
  )
})

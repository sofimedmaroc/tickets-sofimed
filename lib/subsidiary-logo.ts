const LOCAL_SUBSIDIARY_LOGOS: Record<string, string> = {
  "sofimed": "/logo/sofimed-min.png",
  "sofimed-fz": "/logo/sofimed-fz-min.png",
  "jensen": "/logo/jensen-pompes-min.png",
  "petronaco": "/logo/petronaco-min.png",
  "sonepam": "/logo/sonepam-min.png",
  "said-you": "/logo/said_you.png",
}

export function getLocalSubsidiaryLogoPath(
  subsidiaryName: string | null | undefined,
): string | null {
  if (!subsidiaryName?.trim()) return null

  const normalizedName = subsidiaryName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

  const matches = Object.entries(LOCAL_SUBSIDIARY_LOGOS)
    .sort(([first], [second]) => second.length - first.length)
    .find(([key]) =>
      normalizedName === key ||
      normalizedName.startsWith(`${key}-`) ||
      normalizedName.includes(`-${key}-`) ||
      normalizedName.endsWith(`-${key}`),
    )

  return matches?.[1] ?? null
}

export function getSupabaseSubsidiaryAssetPath(
  imageUrl: string | null | undefined,
  supabaseUrl: string | null | undefined,
): string | null {
  if (!imageUrl || !supabaseUrl) return null

  try {
    const image = new URL(imageUrl)
    const project = new URL(supabaseUrl)
    const prefix = "/storage/v1/object/public/assets/"

    if (image.origin !== project.origin || !image.pathname.startsWith(prefix)) {
      return null
    }

    const objectPath = decodeURIComponent(image.pathname.slice(prefix.length))
    const segments = objectPath.split("/")
    if (
      segments[0] !== "subsidiaries" ||
      segments.some((segment) => !segment || segment === "." || segment === "..")
    ) {
      return null
    }

    return objectPath
  } catch {
    return null
  }
}

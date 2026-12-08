export function isPhoneCategoryName(name?: string): boolean {
  const normalizedName = name
    ?.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase() ?? ""

  const isPortableCategory = /portable|smartphone|mobile/.test(normalizedName)
  const isPhoneCategory = /phone|telephone/.test(normalizedName)
  const isFixedPhoneCategory = /fixe|fixed|landline/.test(normalizedName)

  return isPortableCategory || (isPhoneCategory && !isFixedPhoneCategory)
}

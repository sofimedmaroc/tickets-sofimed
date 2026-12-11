import { z } from 'zod'

export function isProfessionalEmail(email: string): boolean {
  return z.string().email().safeParse(email).success &&
    /@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*(?:sofimedmaroc|jensenpompes|petronaco|sofimedfreezone)\.com$/i.test(email)
}

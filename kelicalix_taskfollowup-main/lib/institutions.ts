export type InstitutionId = 'sls' | 'sit'

export const INSTITUTIONS: Record<InstitutionId, { id: InstitutionId; name: string; domain: string }> = {
  sls: { id: 'sls', name: 'SLS Nagpur', domain: 'slsnagpur.ac.in' },
  sit: { id: 'sit', name: 'SIT Nagpur', domain: 'sitnagpur.edu.in' },
}

export function institutionFromEmail(email?: string | null): { id: InstitutionId; name: string } | null {
  if (!email) return null
  const domain = email.split('@')[1]?.toLowerCase()
  if (!domain) return null
  const match = Object.values(INSTITUTIONS).find((i) => i.domain === domain)
  return match ? { id: match.id, name: match.name } : null
}

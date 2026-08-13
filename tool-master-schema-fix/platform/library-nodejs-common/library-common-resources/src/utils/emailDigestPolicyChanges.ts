export const EMAIL_DIGEST_POLICY_CHANGE_FALLBACK_DESCRIPTION = 'Policy update'

const toNonEmptyString = (value: unknown): string | undefined => {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined
}

export function getEmailDigestPolicyChangeDescription({
  description,
  summary,
  planName
}: {
  description?: unknown
  summary?: unknown
  planName?: unknown
}): string {
  return (
    toNonEmptyString(description) ??
    toNonEmptyString(summary) ??
    toNonEmptyString(planName) ??
    EMAIL_DIGEST_POLICY_CHANGE_FALLBACK_DESCRIPTION
  )
}

export function isEmailDigestPolicyChangeFallbackDescription(
  value: unknown
): boolean {
  return (
    toNonEmptyString(value) === EMAIL_DIGEST_POLICY_CHANGE_FALLBACK_DESCRIPTION
  )
}

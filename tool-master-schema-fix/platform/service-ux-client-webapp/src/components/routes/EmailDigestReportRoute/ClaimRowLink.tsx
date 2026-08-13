import { handleViewClaims } from './EmailDigestReportRoute.handlers'

interface ClaimRowLinkProps {
  claimId: number
  claimUrl: string
  testId: string
  testIdKey: string
}

/**
 * Reusable stretched row link for claim navigation inside report tables.
 */
export function ClaimRowLink({
  claimId,
  claimUrl,
  testId,
  testIdKey
}: ClaimRowLinkProps) {
  return (
    <a
      data-testid={testId}
      data-testid-key={testIdKey}
      href={claimUrl}
      onClick={handleViewClaims(claimUrl)}
      className="after:absolute after:inset-0 after:block after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
    >
      {claimId}
    </a>
  )
}

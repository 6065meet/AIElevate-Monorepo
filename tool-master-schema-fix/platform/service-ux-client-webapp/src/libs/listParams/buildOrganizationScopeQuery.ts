/**
 * Builds the query params carrying the global organization-picker selection for
 * non-list (detail / sub-resource) Claim Flow v2 requests.
 *
 * Mirrors how list requests serialize `organizationIds` (a single comma-joined
 * param). An empty/omitted selection returns `undefined` — meaning "all
 * organizations" — so the server expands it to the user's accessible orgs,
 * matching the list endpoints.
 */
export function buildOrganizationScopeQuery(
  organizationIds?: string[],
  orgId?: string,
  claimId?: string
): URLSearchParams | undefined {
  const queryParams = new URLSearchParams()

  if (organizationIds && organizationIds.length > 0) {
    queryParams.append('organizationIds', organizationIds.join(','))
  }

  // Disambiguation scope: narrows a business id that spans organizations to a
  // single one. Distinct from `organizationIds` (the global picker override).
  if (orgId) {
    queryParams.append('orgId', orgId)
  }

  if (claimId) {
    queryParams.append('claimId', claimId)
  }

  return [...queryParams.keys()].length > 0 ? queryParams : undefined
}

/**
 * Constructs the webapp URL for an email digest report with the required query
 * parameters.  Using URL + searchParams instead of string interpolation ensures
 * that `access_token` is correctly percent-encoded and that variations in
 * `clientWebappBaseUrl` (e.g. trailing slash) are normalised automatically.
 */
export function buildEmailDigestReportUrl(
  clientWebappBaseUrl: string,
  reportId: string,
  accessToken: string
): string {
  const url = new URL(
    `/public/email-digest-report/${reportId}`,
    clientWebappBaseUrl
  )
  url.searchParams.set('access_token', accessToken)
  url.searchParams.set('print', 'true')
  return url.toString()
}

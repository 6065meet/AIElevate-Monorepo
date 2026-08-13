/**
 * Persisted API connection record names, keyed by normalized `ehr_vendor_id`.
 *
 * These name the stored connection documents (data, not UI labels), so they
 * are intentionally not translated. Unknown or legacy api vendors keep the
 * historical Athena name so existing connections are never renamed by an edit.
 */
const API_CONNECTION_NAMES: Readonly<Record<string, string>> = {
  athena: 'Athena API Connection',
  paragon: 'Paragon API Connection'
}

const DEFAULT_API_CONNECTION_NAME = 'Athena API Connection'

/**
 * Returns the connection record name for the given EHR vendor's REST API
 * connection.
 */
export function getApiConnectionName(
  ehrVendorId: string | undefined | null
): string {
  const normalizedId = ehrVendorId?.trim().toLowerCase() ?? ''
  return API_CONNECTION_NAMES[normalizedId] ?? DEFAULT_API_CONNECTION_NAME
}

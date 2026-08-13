export type RequiredConnectionType = 'sql' | 'smb' | 'api'

/**
 * Connection types each EHR vendor requires at organization create time.
 *
 * Keyed by `ehr_vendor_id` (normalized: trimmed + lowercased). For nextgen the id and the
 * lowercased display name coincide ("nextgen"), so existing name-based callers also resolve.
 * Vendors not listed here are unconstrained beyond the base create rules. Extend this map as
 * new vendors are integrated.
 */
export const EHR_VENDOR_REQUIRED_CONNECTION_TYPES: Readonly<
  Record<string, readonly RequiredConnectionType[]>
> = {
  nextgen: ['sql', 'smb'],
  athena: ['api'],
  paragon: ['api']
}

/**
 * Returns the connection types the given EHR vendor requires. Unknown/empty vendors return
 * an empty list (no additional requirement).
 */
export function getRequiredConnectionTypes(
  ehrVendorId: string | undefined | null
): readonly RequiredConnectionType[] {
  if (!ehrVendorId) {
    return []
  }

  return (
    EHR_VENDOR_REQUIRED_CONNECTION_TYPES[ehrVendorId.trim().toLowerCase()] ?? []
  )
}

/**
 * Returns the required connection types that are NOT present in `presentTypes` for the given
 * vendor. An empty result means every required type is present.
 */
export function getMissingRequiredConnectionTypes(
  ehrVendorId: string | undefined | null,
  presentTypes: readonly string[]
): RequiredConnectionType[] {
  const present = new Set(presentTypes)
  return getRequiredConnectionTypes(ehrVendorId).filter(
    type => !present.has(type)
  )
}

/**
 * Convenience used by the create wizard to decide whether to show the database (SQL) step.
 */
export function vendorRequiresDatabase(
  ehrVendorId: string | undefined | null
): boolean {
  return getRequiredConnectionTypes(ehrVendorId).includes('sql')
}

/**
 * Convenience used by the create wizard to decide whether to show the file-share (SMB) step.
 */
export function vendorRequiresFileShare(
  ehrVendorId: string | undefined | null
): boolean {
  return getRequiredConnectionTypes(ehrVendorId).includes('smb')
}

/**
 * Convenience used by the create wizard to decide whether to show the REST API connection step
 * (Athena and future API-based vendors).
 */
export function vendorRequiresApiConnection(
  ehrVendorId: string | undefined | null
): boolean {
  return getRequiredConnectionTypes(ehrVendorId).includes('api')
}

export type RequiredApiAuthType = 'oauth2_client_credentials'

/**
 * The `config.auth.type` an API-based EHR vendor's connection must use, keyed by
 * `ehr_vendor_id` (normalized: trimmed + lowercased).
 *
 * Deliberately separate from `EHR_VENDOR_REQUIRED_CONNECTION_TYPES` — requiring an API
 * connection does not by itself imply OAuth2. Vendors absent from this map accept any auth
 * the generic API connection model supports, including `none`. Add a vendor here once its
 * integration's auth scheme is confirmed.
 */
export const EHR_VENDOR_REQUIRED_API_AUTH_TYPES: Readonly<
  Record<string, RequiredApiAuthType>
> = {
  athena: 'oauth2_client_credentials'
}

/**
 * Human-readable label for a required auth type, used in validation messages.
 */
export const REQUIRED_API_AUTH_TYPE_LABELS: Readonly<
  Record<RequiredApiAuthType, string>
> = {
  oauth2_client_credentials: 'OAuth2 client credentials'
}

/**
 * Returns the auth type the given vendor's API connection must use, or undefined when the
 * vendor places no constraint beyond the base API connection rules.
 */
export function getRequiredApiAuthType(
  ehrVendorId: string | undefined | null
): RequiredApiAuthType | undefined {
  if (!ehrVendorId) {
    return undefined
  }

  return EHR_VENDOR_REQUIRED_API_AUTH_TYPES[ehrVendorId.trim().toLowerCase()]
}

/**
 * EHR vendors the AI note-generation workflows do not yet support, keyed by `ehr_vendor_id`
 * (normalized: trimmed + lowercased). This is a product/feature-support concern independent of
 * connection type (see `EHR_VENDOR_REQUIRED_CONNECTION_TYPES` above) — do not infer one from the
 * other. Remove a vendor from this set once AI note workflows are built for it.
 */
export const EHR_VENDORS_UNSUPPORTED_FOR_AI_NOTE_WORKFLOWS: ReadonlySet<string> =
  new Set(['athena', 'paragon'])

/**
 * Whether the given EHR vendor is supported by the AI note-generation workflows (e.g. EHR Notes
 * enable/disable). Unknown/empty vendors are treated as supported.
 */
export function vendorSupportsAiNoteWorkflows(
  ehrVendorId: string | undefined | null
): boolean {
  if (!ehrVendorId) {
    return true
  }

  return !EHR_VENDORS_UNSUPPORTED_FOR_AI_NOTE_WORKFLOWS.has(
    ehrVendorId.trim().toLowerCase()
  )
}

import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { dateFormatter } from '../libs/helpers/dates'
import {
  vendorRequiresApiConnection,
  vendorRequiresDatabase,
  vendorRequiresFileShare
} from '../utils/ehrVendors'

export type SyntheticOrganizationErrorCode = 'missing_smb_connection'

export type OrganizationEffectiveErrorCode =
  | OrganizationDomain.OrganizationErrorCode
  | SyntheticOrganizationErrorCode

/**
 * Entity class for Organization with embedded Connection data.
 * Provides a unified interface for accessing organization and connection properties.
 */
export class OrganizationEntity {
  private data: OrganizationDomain.OrganizationSummaryGetResponse

  constructor(data: OrganizationDomain.OrganizationSummaryGetResponse) {
    this.data = data
  }

  // Organization properties
  get id() {
    return this.data.id
  }

  get name() {
    return this.data.name
  }

  get description() {
    return this.data.description
  }

  get ehrVendorId() {
    return this.data.ehr_vendor_id
  }

  get connectionId() {
    return this.data.connection_ids?.[0]
  }

  get sqlConnectionId(): string | undefined {
    return this.sqlConnection?.id
  }

  get administrators() {
    return this.data.administrators || []
  }

  get notes() {
    return this.data.notes ?? false
  }

  get status() {
    if (this.backendStatus === 'error') {
      return 'error'
    }

    if (this.shouldProjectSyntheticMissingFileShareError) {
      return 'error'
    }

    return this.backendStatus
  }

  get errorCode(): OrganizationEffectiveErrorCode | undefined {
    if (this.backendStatus === 'error') {
      return this.backendErrorCode
    }

    if (this.shouldProjectSyntheticMissingFileShareError) {
      return 'missing_smb_connection'
    }

    return undefined
  }

  get createdAt() {
    return this.data.created_at
  }

  get updatedAt() {
    return this.data.updated_at
  }

  get createdAtDate() {
    return this.data.created_at ? new Date(this.data.created_at) : undefined
  }

  get updatedAtDate() {
    return this.data.updated_at ? new Date(this.data.updated_at) : undefined
  }

  // Connection properties (delegated to embedded connection objects)
  get connection() {
    return this.data.connections?.[0]
  }

  /**
   * The SQL/NextGen connection specifically (type === 'sql').
   * Use this for last_processed_at to avoid picking up the SMB/fileshare connection.
   */
  get sqlConnection() {
    return this.data.connections?.find(c => c.type === 'sql')
  }

  get frequency() {
    // Prefer the SQL connection (NextGen), but API-only vendors (e.g. Athena)
    // have no 'sql' connection, so fall back to the primary connection - every
    // connection type carries the same org-level frequency.
    return this.sqlConnection?.frequency ?? this.connection?.frequency
  }

  get lastProcessedAt() {
    return this.sqlConnection?.last_processed_at
  }

  get lastProcessedAtDate() {
    return this.sqlConnection?.last_processed_at
      ? new Date(this.sqlConnection.last_processed_at)
      : undefined
  }

  get connectionName() {
    return this.connection?.name
  }

  get connectionType() {
    return this.connection?.type
  }

  get connectionConfig() {
    return this.connection?.config
  }

  get sqlConnectionConfig():
    | {
        type: 'sql'
        host: string
        port: number
        user: string
        database: string
      }
    | undefined {
    const config = this.sqlConnection?.config
    return config?.type === 'sql' ? config : undefined
  }

  get ehrVendorName() {
    return this.data.ehr_vendor_name
  }

  // SMB (file share) connection properties

  /**
   * All connections for this organization.
   */
  get connections() {
    return this.data.connections ?? []
  }

  /**
   * The REST API/Athena connection specifically (type === 'api').
   */
  get apiConnection() {
    return this.data.connections?.find(c => c.type === 'api')
  }

  get apiConnectionId(): string | undefined {
    return this.apiConnection?.id
  }

  get apiConnectionConfig():
    | Extract<ConnectionDomain.ConnectionGetResponse['config'], { type: 'api' }>
    | undefined {
    const config = this.apiConnection?.config
    return config?.type === 'api' ? config : undefined
  }

  get smbConnection() {
    return this.data.connections?.find(c => c.type === 'smb')
  }

  get smbConnectionId(): string | undefined {
    return this.smbConnection?.id
  }

  get smbConnectionConfig():
    | {
        type: 'smb'
        host: string
        port: number
        user: string
        share: string
        database?: string
      }
    | undefined {
    const config = this.smbConnection?.config
    return config?.type === 'smb' ? config : undefined
  }

  get requiresDatabaseConnection(): boolean {
    return vendorRequiresDatabase(this.ehrVendorId)
  }

  get requiresFileShareConnection(): boolean {
    return vendorRequiresFileShare(this.ehrVendorId)
  }

  get requiresApiConnection(): boolean {
    return vendorRequiresApiConnection(this.ehrVendorId)
  }

  /**
   * True only when the vendor actually requires a database (SQL) connection
   * and one isn't present. API-only vendors (e.g. Athena) never have a SQL
   * connection, so this must be gated the same way missingFileShareConnection
   * is — otherwise every API-only org would be permanently flagged as missing
   * a database connection, even though its database section is never shown.
   */
  get missingDatabaseConnection(): boolean {
    return this.requiresDatabaseConnection && !this.sqlConnection?.id
  }

  /**
   * Unlike missingDatabaseConnection/missingFileShareConnection, this is not
   * self-gated on requiresApiConnection — callers must guard with
   * shouldShowApiConnectionStep (see EditOrganizationStore.ts) before using it.
   */
  get missingApiConnection(): boolean {
    return !this.apiConnection?.id
  }

  get missingFileShareConnection(): boolean {
    return this.requiresFileShareConnection && !this.smbConnection?.id
  }

  get shouldShowFileShareStep(): boolean {
    return this.smbConnection !== undefined || this.requiresFileShareConnection
  }

  /**
   * Whether the API connection section should be shown in the edit drawer.
   * True when the org already has an API connection or the vendor requires one.
   */
  get shouldShowApiConnectionStep(): boolean {
    return this.apiConnection !== undefined || this.requiresApiConnection
  }

  /**
   * Get the raw API data
   * Useful when passing data to stores or APIs that expect the canonical type
   */
  toApiData(): OrganizationDomain.OrganizationSummaryGetResponse {
    return this.data
  }

  // Display formatting methods
  getSystemName(fallback = 'Not Specified') {
    return this.ehrVendorName || fallback
  }

  getFormattedLastProcessedAt() {
    return OrganizationEntity.formatDisplayDateTime(this.lastProcessedAt)
  }

  getFormattedUpdatedAt() {
    return OrganizationEntity.formatDisplayDateTime(this.updatedAt)
  }

  private static formatDisplayDateTime(isoDate?: string | null) {
    return dateFormatter(isoDate, '').displayDateTime()
  }

  getFormattedFrequency(translator: (key: string) => string) {
    return this.frequency
      ? translator(`common.labels.${this.frequency}`)
      : translator('common.labels.notConfigured')
  }

  private get backendStatus(): OrganizationDomain.OrganizationStatus {
    return OrganizationEntity.ensureOrganizationStatus(this.data.status)
  }

  private get backendErrorCode():
    | OrganizationDomain.OrganizationErrorCode
    | undefined {
    return this.data.status === 'error' ? this.data.error_code : undefined
  }

  private get shouldProjectSyntheticMissingFileShareError(): boolean {
    return this.missingFileShareConnection
  }

  // Method to update organization fields (returns new instance - immutable pattern)
  withUpdates(
    updates: Partial<
      Omit<OrganizationDomain.OrganizationSummaryGetResponse, 'connection'>
    > & {
      connection?: Partial<ConnectionDomain.ConnectionGetResponse>
    }
  ) {
    const { connection: connectionUpdates, ...orgUpdates } = updates

    // Update the primary connection slot when a focused connection patch is provided.
    const existingConnection = this.connection
    const updatedConnection =
      connectionUpdates && existingConnection
        ? { ...existingConnection, ...connectionUpdates }
        : existingConnection

    // Also update the connections array if present
    const updatedConnections = updatedConnection
      ? [updatedConnection]
      : this.data.connections

    // Build the updated data, preserving the discriminated union structure
    // Status and error_code are calculated by backend, so we preserve existing values
    // Remove status and error_code from orgUpdates as they should not be set by UI
    const {
      status: _ignoredStatus,
      error_code: _ignoredCode,
      ...safeUpdates
    } = orgUpdates

    // Handle the discriminated union carefully to satisfy TypeScript
    if (this.data.status === 'error') {
      const updatedData: OrganizationDomain.OrganizationSummaryGetResponse = {
        ...this.data,
        ...safeUpdates,
        status: 'error',
        error_code: this.data.error_code,
        connections: updatedConnections
      }
      return new OrganizationEntity(updatedData)
    }

    const updatedData: OrganizationDomain.OrganizationSummaryGetResponse = {
      ...this.data,
      ...safeUpdates,
      status: this.data.status,
      connections: updatedConnections
    }
    return new OrganizationEntity(updatedData)
  }

  /**
   * Ensure the value is a valid OrganizationDomain.OrganizationStatus.
   */
  static ensureOrganizationStatus(value: unknown) {
    const result =
      OrganizationDomain.validators.OrganizationStatusSchema.safeParse(value)
    return result.success ? result.data : 'unknown'
  }

  /**
   * Create an entity from raw API data
   */
  static fromApiData(data: OrganizationDomain.OrganizationSummaryGetResponse) {
    return new OrganizationEntity(data)
  }
}

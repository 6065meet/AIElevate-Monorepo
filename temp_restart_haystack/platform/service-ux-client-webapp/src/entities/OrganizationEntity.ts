import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { dateFormatter } from '../libs/helpers/dates'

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
    // Support both legacy single connection (connection_id) and new multi-connection (connection_ids[0])
    return this.data.connection_id ?? this.data.connection_ids?.[0]
  }

  get administrators() {
    return this.data.administrators || []
  }

  get notes() {
    return this.data.notes ?? false
  }

  get status() {
    return OrganizationEntity.ensureOrganizationStatus(this.data.status)
  }

  get errorCode(): OrganizationDomain.OrganizationErrorCode | undefined {
    return this.data.status === 'error' ? this.data.error_code : undefined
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

  // Connection properties (delegated to embedded connection object)
  // Support both legacy single connection (connection) and new multi-connection (connections[0])
  get connection() {
    return this.data.connection ?? this.data.connections?.[0]
  }

  /**
   * The SQL/NextGen connection specifically (type === 'sql').
   * Falls back to legacy single connection field.
   * Use this for last_processed_at to avoid picking up the SMB/fileshare connection.
   */
  get sqlConnection() {
    return (
      this.data.connections?.find(c => c.type === 'sql') ?? this.data.connection
    )
  }

  get frequency() {
    return this.sqlConnection?.frequency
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

  get ehrVendorName() {
    return this.data.ehr_vendor_name
  }

  // SMB (file share) connection properties

  /**
   * All connections for this organization as a unified array.
   * Normalises the legacy single `connection` field and the new `connections`
   * array so callers never need to handle both formats.
   */
  get connections() {
    if (this.data.connections && this.data.connections.length > 0) {
      return this.data.connections
    }
    return this.data.connection ? [this.data.connection] : []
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

  // Method to get raw data (useful for API calls)
  getRawData() {
    return this.data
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

    // Build the updated connection - support both legacy and new formats
    // If we have connectionUpdates, merge with the existing connection (from either format)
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
        connection: updatedConnection,
        connections: updatedConnections
      }
      return new OrganizationEntity(updatedData)
    }

    const updatedData: OrganizationDomain.OrganizationSummaryGetResponse = {
      ...this.data,
      ...safeUpdates,
      status: this.data.status,
      connection: updatedConnection,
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

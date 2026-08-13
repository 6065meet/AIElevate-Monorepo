import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'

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

  get frequency() {
    return this.connection?.frequency
  }

  get lastProcessedAt() {
    return this.connection?.last_processed_at
  }

  get lastProcessedAtDate() {
    return this.connection?.last_processed_at
      ? new Date(this.connection.last_processed_at)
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
    if (!this.lastProcessedAt) return ''
    const date = this.lastProcessedAtDate
    if (!date || Number.isNaN(date.getTime())) return ''
    return date.toLocaleString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
  }

  getFormattedUpdatedAt() {
    if (!this.updatedAt) return ''
    const date = this.updatedAtDate
    if (!date || Number.isNaN(date.getTime())) return ''
    return date.toLocaleString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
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

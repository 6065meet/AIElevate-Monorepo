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
    return this.data.connection_id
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
  get connection() {
    return this.data.connection
  }

  get frequency() {
    return this.data.connection?.frequency
  }

  get lastProcessedAt() {
    return this.data.connection?.last_processed_at
  }

  get lastProcessedAtDate() {
    return this.data.connection?.last_processed_at
      ? new Date(this.data.connection.last_processed_at)
      : undefined
  }

  get connectionName() {
    return this.data.connection?.name
  }

  get connectionType() {
    return this.data.connection?.type
  }

  get connectionConfig() {
    return this.data.connection?.config
  }

  get ehrVendorName() {
    return this.data.ehr_vendor_name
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

    // Build the updated connection
    const updatedConnection =
      connectionUpdates && this.data.connection
        ? { ...this.data.connection, ...connectionUpdates }
        : this.data.connection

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
        connection: updatedConnection
      }
      return new OrganizationEntity(updatedData)
    }

    const updatedData: OrganizationDomain.OrganizationSummaryGetResponse = {
      ...this.data,
      ...safeUpdates,
      status: this.data.status,
      connection: updatedConnection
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

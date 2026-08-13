import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type {
  OrganizationEffectiveErrorCode,
  OrganizationEntity
} from '@/src/entities/OrganizationEntity'

/**
 * Row data interface for AG Grid for EHR Connection Route
 * Contains fields displayed in the grid columns plus additional fields needed by components
 */
export interface EhrConnectionRowData {
  id: string
  name: string
  system: string
  updatedAt: string
  lastProcessedAt: string
  frequency: ConnectionDomain.ConnectionFrequency
  status: OrganizationDomain.OrganizationStatus
  errorCode?: OrganizationEffectiveErrorCode
  notes: boolean
  description: string
  ehrVendorId: string
  connectionId: string | undefined
  apiConnectionId: string | undefined
  smbConnectionId: string | undefined
  administrators: string[]
  admins: string
  hostPort: string
  database: string
  username: string
  organizationEntity: OrganizationEntity
  getFormattedUpdatedAt: () => string
  getFormattedLastProcessedAt: () => string
  getFormattedFrequency: (t: (key: string) => string) => string
  actions: string
}

/**
 * Factory function to create EhrConnectionRowData from organization domain data
 *
 * `systemDisplayName` overrides the raw backend vendor name shown in the
 * System column (used for the translated vendor display name); when omitted,
 * the entity's vendor name (or the not-specified label) is used as-is.
 */
export function createEhrConnectionRowData(
  entity: OrganizationEntity,
  notSpecifiedLabel: string,
  systemDisplayName?: string
): EhrConnectionRowData {
  const config = entity.sqlConnectionConfig
  const host = config?.host ?? ''
  const port = config?.port ?? 0
  const hostPort = host && port ? `${host}:${port}` : host || ''
  const database = config && 'database' in config ? (config.database ?? '') : ''

  return {
    id: entity.id,
    name: entity.name,
    system: systemDisplayName ?? entity.getSystemName(notSpecifiedLabel),
    updatedAt: entity.updatedAt ?? '',
    lastProcessedAt: entity.lastProcessedAt ?? '',
    frequency: entity.frequency ?? 'daily',
    status: entity.status,
    errorCode: entity.errorCode,
    notes: entity.notes,
    description: entity.description ?? '',
    ehrVendorId: entity.ehrVendorId,
    connectionId: entity.sqlConnection?.id,
    apiConnectionId: entity.apiConnectionId,
    smbConnectionId: entity.smbConnectionId,
    administrators: entity.administrators,
    admins: entity.administrators.join(', '),
    hostPort,
    database,
    username: config?.user ?? '',
    organizationEntity: entity,
    getFormattedUpdatedAt: () => entity.getFormattedUpdatedAt(),
    getFormattedLastProcessedAt: () => entity.getFormattedLastProcessedAt(),
    getFormattedFrequency: (t: (key: string) => string) =>
      entity.getFormattedFrequency(t),
    actions: ''
  }
}

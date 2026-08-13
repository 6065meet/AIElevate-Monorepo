import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'

/**
 * Row data interface for AG Grid for EHR Connection Route
 * Contains fields displayed in the grid columns plus additional fields needed by components
 */
export interface EhrConnectionRowDataLegacy {
  id: string
  name: string
  system: string
  updatedAt: string
  lastProcessedAt: string
  frequency: ConnectionDomain.ConnectionFrequency
  status: OrganizationDomain.OrganizationStatus
  errorCode?: OrganizationDomain.OrganizationErrorCode
  notes: boolean
  description: string
  ehrVendorId: string
  connectionId: string | undefined
  /** Not used by the legacy route — present only for structural compatibility with EhrConnectionRowData */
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
 */
export function createEhrConnectionRowData(
  data: OrganizationDomain.OrganizationSummaryGetResponse,
  notSpecifiedLabel: string
): EhrConnectionRowDataLegacy {
  const entity = new OrganizationEntity(data)
  const config = entity.connectionConfig
  const host = config?.host ?? ''
  const port = config?.port ?? 0
  const hostPort = host && port ? `${host}:${port}` : host || ''

  return {
    id: entity.id,
    name: entity.name,
    system: entity.getSystemName(notSpecifiedLabel),
    updatedAt: entity.updatedAt ?? '',
    lastProcessedAt: entity.lastProcessedAt ?? '',
    frequency: entity.frequency ?? 'daily',
    status: entity.status,
    errorCode: entity.errorCode,
    notes: entity.notes,
    description: entity.description ?? '',
    ehrVendorId: entity.ehrVendorId,
    connectionId: entity.connectionId,
    smbConnectionId: entity.smbConnectionId,
    administrators: entity.administrators,
    admins: entity.administrators.join(', '),
    hostPort,
    database: config?.database ?? '',
    username: config?.user ?? '',
    organizationEntity: entity,
    getFormattedUpdatedAt: () => entity.getFormattedUpdatedAt(),
    getFormattedLastProcessedAt: () => entity.getFormattedLastProcessedAt(),
    getFormattedFrequency: (t: (key: string) => string) =>
      entity.getFormattedFrequency(t),
    actions: ''
  }
}

import { describe, expect, it } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import { createEhrConnectionRowData } from '../EhrConnectionRowData'

const NOT_SPECIFIED_LABEL = 'Not Specified'

const SQL_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: 'conn-sql-1',
  name: 'Next Gen Connection',
  type: 'sql',
  frequency: 'daily',
  config: {
    type: 'sql',
    host: 'db.example.com',
    port: 1433,
    user: 'db_user',
    database: 'claims_db'
  },
  error: null,
  last_processed_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: null
}

const SMB_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: 'conn-smb-1',
  name: 'File Share Connection',
  type: 'smb',
  frequency: 'daily',
  config: {
    type: 'smb',
    host: 'files.example.com',
    share: 'clinical-notes',
    port: 445,
    user: 'smb_user'
  },
  error: null,
  last_processed_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: null
}

const API_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: 'conn-api-1',
  name: 'Athena API Connection',
  type: 'api',
  frequency: 'daily',
  config: {
    type: 'api',
    url: 'https://api.preview.platform.athenahealth.com/v1/195900',
    auth: { type: 'none' }
  },
  error: null,
  last_processed_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: null
}

function buildOrganization(
  overrides: Partial<OrganizationDomain.OrganizationSummaryGetResponse> = {}
): OrganizationDomain.OrganizationSummaryGetResponse {
  return OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.parse(
    {
      id: 'org-1',
      name: 'Test Org',
      description: '',
      ehr_vendor_id: 'vendor-1',
      ehr_vendor_name: 'NextGen',
      administrators: ['admin@example.com'],
      notes: true,
      status: 'healthy',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      ...overrides
    }
  )
}

function buildOrganizationEntity(
  overrides: Partial<OrganizationDomain.OrganizationSummaryGetResponse> = {}
) {
  return OrganizationEntity.fromApiData(buildOrganization(overrides))
}

describe('createEhrConnectionRowData', () => {
  it('uses SQL connection details for database fields when SMB is listed first', () => {
    const organization = buildOrganizationEntity({
      connection_ids: [SMB_CONNECTION.id, SQL_CONNECTION.id],
      connections: [SMB_CONNECTION, SQL_CONNECTION]
    })

    const row = createEhrConnectionRowData(organization, NOT_SPECIFIED_LABEL)

    expect(row.connectionId).toBe(SQL_CONNECTION.id)
    expect(row.smbConnectionId).toBe(SMB_CONNECTION.id)
    expect(row.hostPort).toBe('db.example.com:1433')
    expect(row.database).toBe('claims_db')
    expect(row.username).toBe('db_user')
    expect(row.frequency).toBe('daily')
  })

  it('uses the SQL connection id when only a SQL connection is configured', () => {
    const organization = buildOrganizationEntity({
      ehr_vendor_id: 'nextgen',
      connection_ids: [SQL_CONNECTION.id],
      connections: [SQL_CONNECTION]
    })

    const row = createEhrConnectionRowData(organization, NOT_SPECIFIED_LABEL)

    expect(row.connectionId).toBe(SQL_CONNECTION.id)
    expect(row.status).toBe('error')
    expect(row.errorCode).toBe('missing_smb_connection')
    expect(row.organizationEntity.missingDatabaseConnection).toBe(false)
    expect(row.organizationEntity.missingFileShareConnection).toBe(true)
    expect(row.hostPort).toBe('db.example.com:1433')
    expect(row.database).toBe('claims_db')
  })

  it('exposes the API connection id (and no database id) for an API/Athena organization', () => {
    const organization = buildOrganizationEntity({
      ehr_vendor_id: 'athena',
      connection_ids: [API_CONNECTION.id],
      connections: [API_CONNECTION]
    })

    const row = createEhrConnectionRowData(organization, NOT_SPECIFIED_LABEL)

    expect(row.apiConnectionId).toBe(API_CONNECTION.id)
    expect(row.connectionId).toBeUndefined()
    expect(row.smbConnectionId).toBeUndefined()
  })

  it('does not expose a database connection id for SMB-only organization data', () => {
    const organization = buildOrganizationEntity({
      ehr_vendor_id: 'nextgen',
      connection_ids: [SMB_CONNECTION.id],
      connections: [SMB_CONNECTION]
    })

    const row = createEhrConnectionRowData(organization, NOT_SPECIFIED_LABEL)

    expect(row.connectionId).toBeUndefined()
    expect(row.status).toBe('healthy')
    expect(row.errorCode).toBeUndefined()
    expect(row.organizationEntity.missingDatabaseConnection).toBe(true)
    expect(row.organizationEntity.missingFileShareConnection).toBe(false)
    expect(row.hostPort).toBe('')
    expect(row.database).toBe('')
    expect(row.username).toBe('')
  })

  it('keeps non-file-share vendors healthy when SMB is missing', () => {
    const organization = buildOrganizationEntity({
      ehr_vendor_name: 'Epic',
      connection_ids: [SQL_CONNECTION.id],
      connections: [SQL_CONNECTION]
    })

    const row = createEhrConnectionRowData(organization, NOT_SPECIFIED_LABEL)

    expect(row.status).toBe('healthy')
    expect(row.errorCode).toBeUndefined()
    expect(row.organizationEntity.missingDatabaseConnection).toBe(false)
    expect(row.organizationEntity.missingFileShareConnection).toBe(false)
  })
})

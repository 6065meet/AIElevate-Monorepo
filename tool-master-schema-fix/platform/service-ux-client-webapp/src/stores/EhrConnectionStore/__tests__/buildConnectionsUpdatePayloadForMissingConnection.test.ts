import { describe, expect, it } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { buildConnectionsUpdatePayloadForMissingConnection } from '../buildConnectionsUpdatePayloadForMissingConnection'

const SQL_CONNECTION_ID = 'conn-sql-1'
const SQL_CONNECTION_ID_2 = 'conn-sql-2'

const EXISTING_SQL_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: SQL_CONNECTION_ID,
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

const EXISTING_SQL_CONNECTION_2: ConnectionDomain.ConnectionGetResponse = {
  id: SQL_CONNECTION_ID_2,
  name: 'Next Gen Connection',
  type: 'sql',
  frequency: 'hourly',
  config: {
    type: 'sql',
    host: 'db-2.example.com',
    port: 1433,
    user: 'db_user_2',
    database: 'claims_db_2'
  },
  error: 'Invalid credentials',
  last_processed_at: null,
  created_at: '2024-01-02T00:00:00Z',
  updated_at: null
}

const TARGET_SMB_CONNECTION = {
  name: 'File Share Connection',
  type: 'smb',
  frequency: 'daily',
  config: {
    type: 'smb',
    host: 'files.example.com',
    port: 445,
    user: 'share_user',
    share: 'nextgen-claims',
    password: 'c2VjcmV0'
  }
} satisfies ConnectionDomain.ConnectionUpdateData

function buildOrganizationSummary(
  overrides: Partial<OrganizationDomain.OrganizationSummaryGetResponse> = {}
): OrganizationDomain.OrganizationSummaryGetResponse {
  return OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.parse(
    {
      id: 'org-1',
      name: 'Legacy Org',
      description: '',
      ehr_vendor_id: 'vendor-1',
      administrators: ['admin@example.com'],
      notes: false,
      status: 'healthy',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      connection_ids: [SQL_CONNECTION_ID],
      connections: [EXISTING_SQL_CONNECTION],
      ...overrides
    }
  )
}

describe('buildConnectionsUpdatePayloadForMissingConnection', () => {
  it('preserves the sql slot when connection_ids is missing', () => {
    const payload = buildConnectionsUpdatePayloadForMissingConnection({
      organizationData: buildOrganizationSummary({ connection_ids: undefined }),
      targetType: 'smb',
      targetConnection: TARGET_SMB_CONNECTION
    })

    expect(payload).toEqual([
      {
        id: SQL_CONNECTION_ID,
        name: 'Next Gen Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'db.example.com',
          port: 1433,
          user: 'db_user',
          database: 'claims_db'
        }
      },
      TARGET_SMB_CONNECTION
    ])
  })

  it('preserves the sql slot when connection_ids is an empty array', () => {
    const payload = buildConnectionsUpdatePayloadForMissingConnection({
      organizationData: buildOrganizationSummary({ connection_ids: [] }),
      targetType: 'smb',
      targetConnection: TARGET_SMB_CONNECTION
    })

    expect(payload[0]).toMatchObject({
      id: SQL_CONNECTION_ID,
      type: 'sql'
    })
    expect(payload[1]).toEqual(TARGET_SMB_CONNECTION)
  })

  it('replaces a duplicate sql slot with the missing smb slot', () => {
    const payload = buildConnectionsUpdatePayloadForMissingConnection({
      organizationData: buildOrganizationSummary({
        connection_ids: [SQL_CONNECTION_ID, SQL_CONNECTION_ID_2],
        connections: [EXISTING_SQL_CONNECTION, EXISTING_SQL_CONNECTION_2]
      }),
      targetType: 'smb',
      targetConnection: TARGET_SMB_CONNECTION
    })

    expect(payload).toEqual([
      {
        id: SQL_CONNECTION_ID,
        name: 'Next Gen Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'db.example.com',
          port: 1433,
          user: 'db_user',
          database: 'claims_db'
        }
      },
      TARGET_SMB_CONNECTION
    ])
  })

  // Every connection record can be deleted out from under an organization, leaving
  // it referencing two ids that resolve to nothing. The first orphaned slot takes
  // the new connection and the rest are dropped rather than carried forward.
  it('claims the first of several orphaned slots and drops the others', () => {
    const targetSqlConnection = {
      name: 'Next Gen Connection',
      type: 'sql',
      frequency: 'daily',
      config: {
        type: 'sql',
        host: 'db.example.com',
        port: 1433,
        user: 'db_user',
        database: 'claims_db',
        password: 'c2VjcmV0'
      }
    } satisfies ConnectionDomain.ConnectionUpdateData

    const payload = buildConnectionsUpdatePayloadForMissingConnection({
      organizationData: buildOrganizationSummary({
        connection_ids: ['conn-gone-1', 'conn-gone-2'],
        connections: undefined
      }),
      targetType: 'sql',
      targetConnection: targetSqlConnection
    })

    expect(payload).toEqual([targetSqlConnection])
  })

  it('places the new connection on an orphaned slot that precedes a live one', () => {
    const existingSmbConnection: ConnectionDomain.ConnectionGetResponse = {
      id: 'conn-smb-1',
      name: 'File Share Connection',
      type: 'smb',
      frequency: 'daily',
      config: {
        type: 'smb',
        host: 'files.example.com',
        port: 445,
        user: 'share_user',
        share: 'nextgen-claims'
      },
      error: null,
      last_processed_at: null,
      created_at: '2024-01-03T00:00:00Z',
      updated_at: null
    }

    const targetSqlConnection = {
      name: 'Next Gen Connection',
      type: 'sql',
      frequency: 'daily',
      config: {
        type: 'sql',
        host: 'db.example.com',
        port: 1433,
        user: 'db_user',
        database: 'claims_db',
        password: 'c2VjcmV0'
      }
    } satisfies ConnectionDomain.ConnectionUpdateData

    const payload = buildConnectionsUpdatePayloadForMissingConnection({
      organizationData: buildOrganizationSummary({
        connection_ids: ['conn-gone-1', 'conn-smb-1'],
        connections: [existingSmbConnection]
      }),
      targetType: 'sql',
      targetConnection: targetSqlConnection
    })

    // Slot 0 is orphaned, so the new connection goes there and the live file share
    // connection stays behind it, carrying its id.
    expect(payload).toEqual([
      targetSqlConnection,
      expect.objectContaining({ id: 'conn-smb-1', type: 'smb' })
    ])
  })

  it('appends a missing sql slot after an existing smb slot', () => {
    const existingSmbConnection: ConnectionDomain.ConnectionGetResponse = {
      id: 'conn-smb-1',
      name: 'File Share Connection',
      type: 'smb',
      frequency: 'daily',
      config: {
        type: 'smb',
        host: 'files.example.com',
        port: 445,
        user: 'share_user',
        share: 'nextgen-claims'
      },
      error: null,
      last_processed_at: null,
      created_at: '2024-01-03T00:00:00Z',
      updated_at: null
    }

    const targetSqlConnection = {
      name: 'Next Gen Connection',
      type: 'sql',
      frequency: 'daily',
      config: {
        type: 'sql',
        host: 'db.example.com',
        port: 1433,
        user: 'db_user',
        database: 'claims_db',
        password: 'c2VjcmV0'
      }
    } satisfies ConnectionDomain.ConnectionUpdateData

    const payload = buildConnectionsUpdatePayloadForMissingConnection({
      organizationData: buildOrganizationSummary({
        connection_ids: ['conn-smb-1'],
        connections: [existingSmbConnection]
      }),
      targetType: 'sql',
      targetConnection: targetSqlConnection
    })

    expect(payload).toEqual([
      {
        id: 'conn-smb-1',
        name: 'File Share Connection',
        type: 'smb',
        frequency: 'daily',
        config: {
          type: 'smb',
          host: 'files.example.com',
          port: 445,
          user: 'share_user',
          share: 'nextgen-claims'
        }
      },
      targetSqlConnection
    ])
  })
})

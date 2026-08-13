import { describe, expect, it } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '../OrganizationEntity'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeConnection(
  overrides: Partial<ConnectionDomain.ConnectionGetResponse> & {
    type?: 'sql' | 'smb' | 'api'
  } = {}
): ConnectionDomain.ConnectionGetResponse {
  return {
    id: 'conn-1',
    name: 'Test Connection',
    type: 'sql',
    error: null,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: null,
    frequency: 'daily',
    last_processed_at: null,
    config: {
      type: 'sql',
      host: 'localhost',
      port: 1433,
      user: 'sa',
      database: 'testdb'
    },
    ...overrides
  }
}

function makeOrgData(
  overrides: Partial<
    Omit<
      OrganizationDomain.OrganizationSummaryGetResponse,
      'status' | 'error_code'
    >
  > = {}
): OrganizationDomain.OrganizationSummaryGetResponse {
  return {
    id: 'org-1',
    name: 'Test Org',
    ehr_vendor_id: 'vendor-1',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-06-15T10:30:00Z',
    status: 'healthy',
    ...overrides
  }
}

// ---------------------------------------------------------------------------
// sqlConnection getter
// ---------------------------------------------------------------------------

describe('OrganizationEntity', () => {
  describe('sqlConnection', () => {
    it('returns the sql-typed connection from connections array', () => {
      const sqlConn = makeConnection({ id: 'sql-conn', type: 'sql' })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [sqlConn] })
      )

      expect(entity.sqlConnection?.id).toBe('sql-conn')
    })

    it('picks the sql-typed connection when multiple connection types are present', () => {
      const smbConn = makeConnection({
        id: 'smb-conn',
        type: 'smb',
        config: {
          type: 'smb',
          host: 'fileserver',
          share: 'nextgen-claims',
          port: 445,
          user: 'share'
        }
      })
      const sqlConn = makeConnection({ id: 'sql-conn', type: 'sql' })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [smbConn, sqlConn] })
      )

      expect(entity.sqlConnection?.id).toBe('sql-conn')
    })

    it('returns undefined when connections array is absent', () => {
      const legacyConn = makeConnection({ id: 'legacy-conn', type: 'sql' })
      const entity = new OrganizationEntity(
        makeOrgData({ connection: legacyConn })
      )

      expect(entity.sqlConnection).toBeUndefined()
    })

    it('returns undefined when connections array is empty', () => {
      const legacyConn = makeConnection({ id: 'legacy-conn', type: 'sql' })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [], connection: legacyConn })
      )

      expect(entity.sqlConnection).toBeUndefined()
    })

    it('returns undefined when only a legacy smb connection is present', () => {
      const legacySmbConn = makeConnection({
        id: 'legacy-smb',
        type: 'smb',
        config: {
          type: 'smb',
          host: 'fileserver',
          share: 'nextgen-claims',
          port: 445,
          user: 'share'
        }
      })

      const entity = new OrganizationEntity(
        makeOrgData({ connection: legacySmbConn })
      )

      expect(entity.sqlConnection).toBeUndefined()
    })

    it('returns undefined when no sql-typed connection exists in the array', () => {
      const smbConn = makeConnection({
        id: 'smb-only',
        type: 'smb',
        config: {
          type: 'smb',
          host: 'fileserver',
          share: 'nextgen-claims',
          port: 445,
          user: 'share'
        }
      })
      const legacyConn = makeConnection({ id: 'legacy-conn', type: 'sql' })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [smbConn], connection: legacyConn })
      )

      expect(entity.sqlConnection).toBeUndefined()
    })

    it('returns undefined when neither connections nor connection are present', () => {
      const entity = new OrganizationEntity(makeOrgData())

      expect(entity.sqlConnection).toBeUndefined()
    })

    it('returns undefined when connections is absent and legacy connection is also absent', () => {
      const entity = new OrganizationEntity(
        makeOrgData({ connections: undefined, connection: undefined })
      )

      expect(entity.sqlConnection).toBeUndefined()
    })
  })

  describe('sqlConnectionId', () => {
    it('returns undefined when only a legacy SQL connection is present', () => {
      const legacyConn = makeConnection({ id: 'legacy-sql', type: 'sql' })
      const entity = new OrganizationEntity(
        makeOrgData({ connection_id: 'legacy-sql', connection: legacyConn })
      )

      expect(entity.sqlConnectionId).toBeUndefined()
    })

    it('returns the SQL connection id when SMB appears first in multi-connection data', () => {
      const smbConn = makeConnection({
        id: 'smb-conn',
        type: 'smb',
        config: {
          type: 'smb',
          host: 'fileserver',
          share: 'nextgen-claims',
          port: 445,
          user: 'share'
        }
      })
      const sqlConn = makeConnection({ id: 'sql-conn', type: 'sql' })
      const entity = new OrganizationEntity(
        makeOrgData({
          connection_ids: ['smb-conn', 'sql-conn'],
          connections: [smbConn, sqlConn]
        })
      )

      expect(entity.sqlConnectionId).toBe('sql-conn')
    })

    it('does not return a connection id when only legacy SMB data is present', () => {
      const legacySmbConn = makeConnection({
        id: 'legacy-smb',
        type: 'smb',
        config: {
          type: 'smb',
          host: 'fileserver',
          share: 'nextgen-claims',
          port: 445,
          user: 'share'
        }
      })
      const entity = new OrganizationEntity(
        makeOrgData({ connection_id: 'legacy-smb', connection: legacySmbConn })
      )

      expect(entity.sqlConnectionId).toBeUndefined()
    })

    it('does not return connection_ids[0] when only SMB ids are present', () => {
      const entity = new OrganizationEntity(
        makeOrgData({ connection_ids: ['smb-only'] })
      )

      expect(entity.sqlConnectionId).toBeUndefined()
    })
  })

  // -------------------------------------------------------------------------
  // lastProcessedAt / lastProcessedAtDate
  // -------------------------------------------------------------------------

  describe('lastProcessedAt', () => {
    it('returns last_processed_at from the sql connection', () => {
      const sqlConn = makeConnection({
        type: 'sql',
        last_processed_at: '2024-03-01T08:00:00Z'
      })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [sqlConn] })
      )

      expect(entity.lastProcessedAt).toBe('2024-03-01T08:00:00Z')
    })

    it('does not return last_processed_at from a non-sql connection', () => {
      const smbConn = makeConnection({
        id: 'smb-conn',
        type: 'smb',
        last_processed_at: '2024-03-01T08:00:00Z',
        config: {
          type: 'smb',
          host: 'fileserver',
          share: 'nextgen-claims',
          port: 445,
          user: 'share'
        }
      })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [smbConn] })
      )

      // No sql connection in array and no legacy connection → sqlConnection is undefined
      expect(entity.lastProcessedAt).toBeUndefined()
    })

    it('returns undefined when sqlConnection has null last_processed_at', () => {
      const sqlConn = makeConnection({ type: 'sql', last_processed_at: null })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [sqlConn] })
      )

      expect(entity.lastProcessedAt).toBeNull()
    })

    it('returns undefined when there is no connection at all', () => {
      const entity = new OrganizationEntity(makeOrgData())

      expect(entity.lastProcessedAt).toBeUndefined()
    })
  })

  describe('frequency', () => {
    it('returns frequency from the sql connection', () => {
      const sqlConn = makeConnection({ type: 'sql', frequency: 'hourly' })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [sqlConn] })
      )

      expect(entity.frequency).toBe('hourly')
    })

    it('falls back to the primary connection for API-only vendors (e.g. Athena)', () => {
      const apiConn = makeConnection({
        id: 'api-conn',
        type: 'api',
        frequency: 'daily',
        config: {
          type: 'api',
          url: 'https://api.example.com',
          headers: {},
          auth: {
            type: 'oauth2_client_credentials',
            token_url: 'https://api.example.com/token',
            client_id: 'client-id',
            client_secret: 'secret',
            token_endpoint_auth_method: 'client_secret_basic',
            scopes: []
          },
          test: {
            method: 'GET',
            path: 'ping',
            timeout_seconds: 10,
            expected_statuses: [200]
          }
        }
      })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [apiConn] })
      )

      expect(entity.frequency).toBe('daily')
    })

    it('returns undefined when there is no connection at all', () => {
      const entity = new OrganizationEntity(makeOrgData())

      expect(entity.frequency).toBeUndefined()
    })
  })

  describe('lastProcessedAtDate', () => {
    it('returns a Date object for a valid last_processed_at value', () => {
      const sqlConn = makeConnection({
        type: 'sql',
        last_processed_at: '2024-03-01T08:00:00Z'
      })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [sqlConn] })
      )

      expect(entity.lastProcessedAtDate).toBeInstanceOf(Date)
      expect(entity.lastProcessedAtDate?.toISOString()).toBe(
        '2024-03-01T08:00:00.000Z'
      )
    })

    it('returns undefined when last_processed_at is null', () => {
      const sqlConn = makeConnection({ type: 'sql', last_processed_at: null })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [sqlConn] })
      )

      expect(entity.lastProcessedAtDate).toBeUndefined()
    })

    it('returns undefined when there is no sql connection', () => {
      const entity = new OrganizationEntity(makeOrgData())

      expect(entity.lastProcessedAtDate).toBeUndefined()
    })
  })

  // -------------------------------------------------------------------------
  // getFormattedLastProcessedAt
  // -------------------------------------------------------------------------

  describe('getFormattedLastProcessedAt', () => {
    it('returns a formatted date string for a valid last_processed_at', () => {
      const sqlConn = makeConnection({
        type: 'sql',
        last_processed_at: '2024-03-01T13:05:00Z'
      })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [sqlConn] })
      )

      const result = entity.getFormattedLastProcessedAt()

      // Should be formatted as MM/dd/yyyy, h:mm a (Luxon local time - just check shape)
      expect(result).toMatch(/^\d{2}\/\d{2}\/\d{4}, \d+:\d{2} (AM|PM)$/)
    })

    it('returns empty string when last_processed_at is absent', () => {
      const entity = new OrganizationEntity(makeOrgData())

      expect(entity.getFormattedLastProcessedAt()).toBe('')
    })

    it('returns empty string when last_processed_at is null', () => {
      const sqlConn = makeConnection({ type: 'sql', last_processed_at: null })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [sqlConn] })
      )

      expect(entity.getFormattedLastProcessedAt()).toBe('')
    })
  })

  // -------------------------------------------------------------------------
  // getFormattedUpdatedAt
  // -------------------------------------------------------------------------

  describe('getFormattedUpdatedAt', () => {
    it('returns a formatted date string for a valid updated_at', () => {
      const entity = new OrganizationEntity(
        makeOrgData({ updated_at: '2024-06-15T10:30:00Z' })
      )

      const result = entity.getFormattedUpdatedAt()

      expect(result).toMatch(/^\d{2}\/\d{2}\/\d{4}, \d+:\d{2} (AM|PM)$/)
    })

    it('returns empty string when updated_at is absent', () => {
      const entity = new OrganizationEntity(
        makeOrgData({ updated_at: undefined })
      )

      expect(entity.getFormattedUpdatedAt()).toBe('')
    })
  })

  // -------------------------------------------------------------------------
  // connection getter (multi-connection vs legacy)
  // -------------------------------------------------------------------------

  describe('connection', () => {
    it('returns the first entry of the connections array when present', () => {
      const conn = makeConnection({ id: 'multi-conn-first' })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [conn] })
      )

      expect(entity.connection?.id).toBe('multi-conn-first')
    })

    it('returns undefined when connections is absent', () => {
      const legacyConn = makeConnection({ id: 'legacy' })
      const entity = new OrganizationEntity(
        makeOrgData({ connection: legacyConn })
      )

      expect(entity.connection).toBeUndefined()
    })

    it('returns undefined when neither connections nor connection are present', () => {
      const entity = new OrganizationEntity(makeOrgData())

      expect(entity.connection).toBeUndefined()
    })
  })

  describe('effective status and errorCode', () => {
    it('projects a missing SMB connection when a file-share-required org lacks one', () => {
      const entity = new OrganizationEntity(
        makeOrgData({
          ehr_vendor_id: 'nextgen',
          ehr_vendor_name: 'NextGen',
          connection_ids: ['conn-sql'],
          connections: [makeConnection({ id: 'conn-sql', type: 'sql' })]
        })
      )

      expect(entity.status).toBe('error')
      expect(entity.errorCode).toBe('missing_smb_connection')
    })

    it('does not project a missing SMB connection when the file share is present', () => {
      const smbConn = makeConnection({
        id: 'conn-smb',
        type: 'smb',
        config: {
          type: 'smb',
          host: 'fileserver',
          share: 'nextgen-claims',
          port: 445,
          user: 'share'
        }
      })

      const entity = new OrganizationEntity(
        makeOrgData({
          ehr_vendor_id: 'nextgen',
          ehr_vendor_name: 'NextGen',
          connections: [
            makeConnection({ id: 'conn-sql', type: 'sql' }),
            smbConn
          ]
        })
      )

      expect(entity.status).toBe('healthy')
      expect(entity.errorCode).toBeUndefined()
    })

    it('preserves health projection after withUpdates', () => {
      const entity = new OrganizationEntity(
        makeOrgData({
          ehr_vendor_id: 'nextgen',
          ehr_vendor_name: 'NextGen',
          connection_ids: ['conn-sql'],
          connections: [makeConnection({ id: 'conn-sql', type: 'sql' })]
        })
      )

      const updatedEntity = entity.withUpdates({ description: 'Updated' })

      expect(updatedEntity.status).toBe('error')
      expect(updatedEntity.errorCode).toBe('missing_smb_connection')
    })
  })

  describe('missingDatabaseConnection', () => {
    it('is true for a database-requiring vendor with no SQL connection', () => {
      const entity = new OrganizationEntity(
        makeOrgData({ ehr_vendor_id: 'nextgen', connections: [] })
      )

      expect(entity.requiresDatabaseConnection).toBe(true)
      expect(entity.missingDatabaseConnection).toBe(true)
    })

    it('is false for a database-requiring vendor that has a SQL connection', () => {
      const entity = new OrganizationEntity(
        makeOrgData({
          ehr_vendor_id: 'nextgen',
          connections: [makeConnection({ id: 'sql-conn', type: 'sql' })]
        })
      )

      expect(entity.missingDatabaseConnection).toBe(false)
    })

    it('is false for an API-only vendor (athena) with no SQL connection', () => {
      const entity = new OrganizationEntity(
        makeOrgData({ ehr_vendor_id: 'athena', connections: [] })
      )

      expect(entity.requiresDatabaseConnection).toBe(false)
      expect(entity.missingDatabaseConnection).toBe(false)
    })
  })
})

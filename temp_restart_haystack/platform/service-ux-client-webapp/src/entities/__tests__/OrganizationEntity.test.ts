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

    it('falls back to the legacy connection field when connections array is absent', () => {
      const legacyConn = makeConnection({ id: 'legacy-conn', type: 'sql' })
      const entity = new OrganizationEntity(
        makeOrgData({ connection: legacyConn })
      )

      expect(entity.sqlConnection?.id).toBe('legacy-conn')
    })

    it('falls back to the legacy connection field when connections array is empty', () => {
      const legacyConn = makeConnection({ id: 'legacy-conn', type: 'sql' })
      const entity = new OrganizationEntity(
        makeOrgData({ connections: [], connection: legacyConn })
      )

      expect(entity.sqlConnection?.id).toBe('legacy-conn')
    })

    it('falls back to the legacy connection when no sql-typed connection exists in the array', () => {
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

      expect(entity.sqlConnection?.id).toBe('legacy-conn')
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

    it('falls back to the legacy connection field when connections is absent', () => {
      const legacyConn = makeConnection({ id: 'legacy' })
      const entity = new OrganizationEntity(
        makeOrgData({ connection: legacyConn })
      )

      expect(entity.connection?.id).toBe('legacy')
    })

    it('returns undefined when neither connections nor connection are present', () => {
      const entity = new OrganizationEntity(makeOrgData())

      expect(entity.connection).toBeUndefined()
    })
  })
})

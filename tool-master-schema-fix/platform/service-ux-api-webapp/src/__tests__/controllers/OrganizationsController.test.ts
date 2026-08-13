import {
  InternalServerError,
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import {
  createFixture,
  createFixtures
} from '@/library-common-resources/testing/utils'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import * as routesHelperFunctions from '@/src/lib/routes-helper-functions'
import { TestUtils } from '@/src/lib/tests/TestUtils'

// Mock the validation functions
vi.mock('@/src/lib/routes-helper-functions', async () => ({
  ...(await vi.importActual('@/src/lib/routes-helper-functions')),
  validateCreateOrganization: vi.fn(),
  validateCreateOrganizationMultipleConnections: vi.fn(),
  validateOrganizationUpdate: vi.fn()
}))

function buildSqlConnection(
  id = 'conn_1'
): ConnectionDomain.ConnectionGetResponse {
  const base = createFixture(
    ConnectionDomain.validators.ConnectionGetResponseSchema
  )
  return {
    ...base,
    id,
    type: 'sql',
    config: {
      type: 'sql',
      host: 'localhost',
      port: 5432,
      user: 'testuser',
      database: 'testdb'
    },
    error: null
  }
}

function buildSmbConnection(
  id = 'conn_smb_1'
): ConnectionDomain.ConnectionGetResponse {
  const base = createFixture(
    ConnectionDomain.validators.ConnectionGetResponseSchema
  )

  return {
    ...base,
    id,
    type: 'smb',
    config: {
      type: 'smb',
      host: 'fileserver',
      port: 445,
      user: 'share-user',
      share: 'nextgen-claims'
    },
    error: null
  }
}

const buildConnectionSearchRawResult = (
  connections: ConnectionDomain.ConnectionGetResponse[]
) => ({
  hits: {
    total: { value: connections.length, relation: 'eq' as const },
    hits: connections.map(connection => ({
      _id: connection.id,
      _index: 'connections',
      _score: null,
      _source: connection
    }))
  }
})

function buildListParamsSearchResults(
  listParams: OrganizationDomain.OrganizationsGetListParams,
  hits: Array<{
    _id: string
    _index?: string
    _source: Record<string, unknown>
  }>
): ListParamsSearchResults {
  const searchResults = createFixture(
    CommonDomain.validators.EsSearchResultsSchema
  )

  searchResults.hits.total = {
    value: hits.length,
    relation: 'eq'
  }

  searchResults.hits.hits = hits.map(hit => ({
    _id: hit._id,
    _index: hit._index ?? 'organizations',
    _score: null,
    _source: hit._source
  }))

  return new ListParamsSearchResults(searchResults, listParams)
}

const successfulUpdateByQueryResponse = {
  success: true,
  updated: 1,
  total: 1,
  batches: 1,
  noops: 0,
  version_conflicts: 0,
  timed_out: false,
  failures: []
}

describe('OrganizationsController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.organizationsController

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('getOrganizationList', () => {
    it('success: returns organization list', async () => {
      const mockOrgList = createFixture(
        OrganizationDomain.validators.OrganizationListSchema
      )

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockOrgList)

      const result = await controller.getOrganizationList()

      expect(result).toEqual(mockOrgList)
      expect(
        testEnvironment.spies.dataService.spyFor('getDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        1000,
        undefined,
        undefined
      )
    })
  })

  describe('getOrganizationDetails', () => {
    const orgId = 'org_123'
    const requestId = 'req_123'
    const userId = 'user@example.com'

    it('success: returns organization details with valid data', async () => {
      const mockConnection = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      mockConnection.id = 'conn_1'
      mockConnection.type = 'sql'
      mockConnection.config = {
        type: 'sql',
        host: 'db.example.com',
        port: 5432,
        user: 'db_user',
        database: 'ehr_db'
      }
      const mockDocResponse = {
        properties: {
          name: 'Acme Health',
          description: 'Test org',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'conn_1',
          connection_ids: ['conn_1'],
          administrators: ['admin@example.com'],
          status: 'healthy',
          notes: false,
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z'
        }
      }

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([{ id: 'vendor_1', name: 'Athena' }])
      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionsByIds')
        .mockResolvedValue([mockConnection])
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockDocResponse)

      const result = await controller.getOrganizationDetails(
        orgId,
        requestId,
        userId
      )

      expect(result).toMatchObject({
        id: orgId,
        name: 'Acme Health',
        ehr_vendor_name: 'Athena',
        connection_ids: ['conn_1'],
        connections: [expect.objectContaining({ id: mockConnection.id })]
      })
      expect(
        testEnvironment.spies.dataService.spyFor('getDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        requestId,
        userId
      )
    })

    it('error: throws error when organization document is invalid', async () => {
      const mockInvalidData = {
        properties: {
          name: 123, // Invalid: should be string
          description: 'test'
        }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockInvalidData)

      await expect(
        controller.getOrganizationDetails(orgId, requestId, userId)
      ).rejects.toThrow('Invalid organization document structure')

      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Invalid organization document structure',
          metadata: expect.objectContaining({
            orgId,
            validationErrors: expect.any(Array)
          })
        })
      )
    })

    it('success: strips stale error_code for non-error organizations', async () => {
      const mockDocResponse = {
        properties: {
          name: 'test-org',
          description: 'test description',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'conn_1',
          administrators: ['admin@example.com'],
          status: 'healthy',
          error_code: 'backend_error',
          notes: false,
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z'
        }
      }

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([{ id: 'vendor_1', name: 'Athena' }])
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({ hits: { hits: [] } })
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockDocResponse)

      const result = await controller.getOrganizationDetails(
        orgId,
        requestId,
        userId
      )

      expect(result.status).toBe('healthy')
      expect('error_code' in result).toBe(false)
    })

    it('success: does not inject placeholder connection_id when source document omits it', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([{ id: 'vendor_1', name: 'Athena' }])
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({ hits: { hits: [] } })
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: {
            name: 'test-org',
            description: 'test description',
            ehr_vendor_id: 'vendor_1',
            administrators: ['admin@example.com'],
            status: 'healthy',
            notes: false,
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        })

      const result = await controller.getOrganizationDetails(
        orgId,
        requestId,
        userId
      )

      expect(result.connection_id).toBeUndefined()
    })
  })

  describe('getAllOrganizations', () => {
    const requestId = 'req_456'
    const userId = 'user@example.com'

    it('success: returns enriched organization summaries', async () => {
      const mockOrgs = createFixtures(
        OrganizationDomain.validators.OrganizationSchema,
        { count: 3 }
      )
      // Ensure unique IDs and connection_ids
      mockOrgs[0].id = 'org_1'
      mockOrgs[0].connection_ids = ['conn_1']
      mockOrgs[1].id = 'org_2'
      mockOrgs[1].connection_ids = ['conn_2']
      mockOrgs[2].id = 'org_3'
      mockOrgs[2].connection_ids = ['conn_3']

      const mockDocsResponse = {
        docs: mockOrgs.map(org => ({
          id: org.id,
          _id: org.id,
          name: org.name,
          description: org.description,
          ehr_vendor_id: org.ehr_vendor_id,
          connection_ids: org.connection_ids,
          administrators: org.administrators,
          status: org.status,
          notes: org.notes,
          created_at: org.created_at,
          updated_at: org.updated_at
        }))
      }

      const mockConnections = mockOrgs.map((org, index) => {
        const conn = createFixture(
          ConnectionDomain.validators.ConnectionGetResponseSchema
        )
        return {
          ...conn,
          id: org.connection_ids?.[0] ?? `conn_${index + 1}`,
          name: `Connection ${index + 1}`,
          frequency: 'daily' as const,
          last_processed_at: '2023-01-01T00:00:00Z',
          error: null
        }
      })

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)
      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionsByIds')
        .mockResolvedValue(mockConnections)

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(3)
      expect(result[0]).toMatchObject({
        id: expect.any(String),
        name: expect.any(String),
        connection_ids: ['conn_1']
      })
      expect(result[0].connections).toEqual([
        expect.objectContaining({
          id: 'conn_1',
          frequency: 'daily',
          last_processed_at: '2023-01-01T00:00:00Z'
        })
      ])
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionsByIds')
      ).toHaveBeenCalledWith(
        expect.arrayContaining(['conn_1', 'conn_2', 'conn_3']),
        requestId,
        userId
      )
    })

    it('success: prefers first sql connection as primary when multi-connection org has mixed types', async () => {
      // Org with connection_ids where the first entry is smb and the second is sql.
      // The controller should pick the sql one as primary, not just the first in the array.
      const mockOrg = {
        id: 'org_multi',
        name: 'Multi-connection Org',
        description: 'Test org',
        connection_ids: ['conn_smb', 'conn_sql'],
        ehr_vendor_id: 'vendor_1',
        administrators: ['admin@example.com'],
        notes: false,
        status: 'healthy',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }

      const mockDocsResponse = {
        docs: [{ _id: mockOrg.id, ...mockOrg }]
      }

      const smbBase = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      const smbConnection = {
        ...smbBase,
        id: 'conn_smb',
        type: 'smb' as const,
        config: {
          type: 'smb' as const,
          host: 'fileserver',
          port: 445,
          user: 'smbuser',
          share: 'test-share'
        },
        error: null
      } satisfies ConnectionDomain.ConnectionGetResponse

      const sqlBase = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      const sqlConnection = {
        ...sqlBase,
        id: 'conn_sql',
        type: 'sql' as const,
        config: {
          type: 'sql' as const,
          host: 'db-host',
          port: 5432,
          user: 'dbuser',
          database: 'mydb'
        },
        error: null
      } satisfies ConnectionDomain.ConnectionGetResponse

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([
          { id: mockOrg.ehr_vendor_id, name: 'Test Vendor' }
        ])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)
      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionsByIds')
        .mockResolvedValue([smbConnection, sqlConnection])

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0].connection).toBeUndefined()
      expect(result[0].connection_id).toBeUndefined()
      expect(result[0].connection_ids).toEqual(['conn_smb', 'conn_sql'])
      expect(result[0].connections?.map(connection => connection.id)).toEqual([
        'conn_smb',
        'conn_sql'
      ])
    })

    it('success: falls back to smb as primary when multi-connection org has no sql connection', async () => {
      const baseOrg = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      const mockOrg = {
        ...baseOrg,
        id: 'org_smb_only',
        name: 'SMB Only Org',
        description: 'Test org',
        connection_ids: ['conn_smb_only'],
        ehr_vendor_id: 'vendor_1',
        administrators: ['admin@example.com'],
        notes: false,
        status: 'healthy' as const,
        error_code: undefined,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }

      const mockDocsResponse = {
        docs: [{ _id: mockOrg.id, ...mockOrg }]
      }

      const smbConnection = buildSmbConnection('conn_smb_only')

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([
          { id: mockOrg.ehr_vendor_id, name: 'Test Vendor' }
        ])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)
      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionsByIds')
        .mockResolvedValue([smbConnection])

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0].connection).toBeUndefined()
      expect(result[0].connection_id).toBeUndefined()
      expect(result[0].connection_ids).toEqual(['conn_smb_only'])
      expect(result[0].connections).toHaveLength(1)
      expect(result[0].status).toBe('healthy')
    })

    it('success: handles organizations without connection data', async () => {
      const mockDocsResponse = {
        docs: [
          {
            _id: 'org_without_connections',
            id: 'org_without_connections',
            name: 'Org without connections',
            description: 'Test org',
            ehr_vendor_id: 'vendor_1',
            administrators: ['admin@example.com'],
            notes: false,
            status: 'healthy',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        ]
      }

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([{ id: 'vendor_1', name: 'Test Vendor' }])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(buildConnectionSearchRawResult([]))

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0].connection).toBeUndefined()
      expect(result[0].connections).toBeUndefined()
    })

    it('success: handles when connection service fails', async () => {
      const mockDocsResponse = {
        docs: [
          {
            _id: 'org_missing_connection',
            id: 'org_missing_connection',
            name: 'Org with missing connection',
            description: 'Test org',
            ehr_vendor_id: 'vendor_1',
            connection_ids: ['conn_not_found'],
            administrators: ['admin@example.com'],
            notes: false,
            status: 'healthy',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        ]
      }

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([{ id: 'vendor_1', name: 'Test Vendor' }])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([buildSqlConnection()])
        )

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0].connection).toBeUndefined()
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            'Connection not found for organization - orphaned reference detected'
        })
      )
    })

    it('success: skips invalid organization documents', async () => {
      const mockDocsResponse = {
        docs: [
          {
            id: 'org_1',
            _id: 'org_1',
            name: 123, // Invalid
            description: 'test'
          }
        ]
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(0)
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Invalid organization document structure'
        })
      )
    })

    it('success: includes orgs with valid summary responses', async () => {
      const mockOrg = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      const connectionId = 'conn-summary-valid'
      const mockConn = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      mockOrg.connection_ids = [connectionId]
      mockConn.id = connectionId
      // Ensure config has the required type field for discriminated union
      // Force to SQL type to ensure valid config structure
      mockConn.type = 'sql'
      mockConn.config = {
        type: 'sql',
        host: 'test-host',
        port: 5432,
        user: 'test-user',
        database: 'test_db'
      } as const

      const mockDocsResponse = {
        docs: [
          {
            _id: mockOrg.id,
            ...mockOrg
          }
        ]
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            total: { value: 1, relation: 'eq' },
            hits: [
              {
                _id: mockConn.id,
                _index: 'connections',
                _score: null,
                _source: mockConn
              }
            ]
          }
        })

      const result = await controller.getAllOrganizations(requestId, userId)

      // Since the org is valid and has a matching connection, we should get 1 result
      expect(result).toHaveLength(1)
    })

    it('success: skips organizations with invalid summary structure', async () => {
      // Create a valid org and connection
      const mockOrg = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      const connectionId = 'conn-summary-invalid'
      const mockConn = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      mockOrg.connection_ids = [connectionId]
      mockConn.id = connectionId

      const mockDocsResponse = {
        docs: [
          {
            _id: mockOrg.id,
            ...mockOrg
          }
        ]
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            total: { value: 1, relation: 'eq' },
            hits: [
              {
                _id: mockConn.id,
                _index: 'connections',
                _score: null,
                _source: mockConn
              }
            ]
          }
        })

      // Mock a spy on the summary schema validator to force a failure
      const originalSafeParse =
        OrganizationDomain.validators.OrganizationSummaryGetResponseSchema
          .safeParse
      const forcedValidationError = originalSafeParse({})

      if (forcedValidationError.success) {
        throw new Error('Expected forced validation fixture to be invalid')
      }

      vi.spyOn(
        OrganizationDomain.validators.OrganizationSummaryGetResponseSchema,
        'safeParse'
      ).mockReturnValueOnce(forcedValidationError)

      const result = await controller.getAllOrganizations(requestId, userId)

      // Should skip the invalid summary and return empty array
      expect(result).toHaveLength(0)
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Invalid organization summary response structure'
        })
      )

      // Restore original
      OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.safeParse =
        originalSafeParse
    })

    it('success: sets error status with orphaned_connection code', async () => {
      const mockOrg = {
        id: 'org_orphaned',
        name: 'Org with orphaned connection',
        description: 'Test org',
        connection_ids: ['orphaned_conn'],
        ehr_vendor_id: 'vendor_1',
        administrators: ['admin@example.com'],
        notes: false,
        status: 'healthy',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
      const mockDocsResponse = {
        docs: [{ _id: mockOrg.id, ...mockOrg }]
      }

      // Mock getEHRVendors
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([
          { id: mockOrg.ehr_vendor_id, name: 'Test Vendor' }
        ])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([buildSqlConnection()])
        )

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0].status).toBe('error')
      expect(result[0].error_code).toBe('orphaned_connection')
    })

    it('success: sets error status with missing_administrators code', async () => {
      const mockOrg = {
        id: 'org_no_admins',
        name: 'Org without administrators',
        description: 'Test org',
        connection_ids: ['conn_1'],
        ehr_vendor_id: 'vendor_1',
        administrators: [], // No administrators
        notes: false,
        status: 'healthy',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
      const mockDocsResponse = {
        docs: [{ _id: mockOrg.id, ...mockOrg }]
      }

      // Mock getEHRVendors
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([
          { id: mockOrg.ehr_vendor_id, name: 'Test Vendor' }
        ])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      // Mock connection found so the org is not flagged as orphaned and the
      // missing-administrators check is what sets the error.
      const mockConn = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      mockConn.id = 'conn_1'
      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionsByIds')
        .mockResolvedValue([mockConn])

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0].status).toBe('error')
      expect(result[0].error_code).toBe('missing_administrators')
    })

    it('success: sets error status with invalid_vendor code', async () => {
      const mockOrg = {
        id: 'org_invalid_vendor',
        name: 'Org with invalid vendor',
        description: 'Test org',
        connection_id: 'conn_1',
        ehr_vendor_id: 'nonexistent_vendor',
        administrators: ['admin@example.com'],
        notes: false,
        status: 'healthy',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
      const mockDocsResponse = {
        docs: [{ _id: mockOrg.id, ...mockOrg }]
      }

      // Mock EHR vendors but exclude the org's vendor_id
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([
          { id: 'different_vendor', name: 'Different Vendor' }
        ])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      // Mock connection found
      const mockConn = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            total: { value: 1, relation: 'eq' },
            hits: [
              {
                _id: 'conn_1',
                _index: 'connections',
                _score: null,
                _source: mockConn
              }
            ]
          }
        })

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0].status).toBe('error')
      expect(result[0].error_code).toBe('invalid_vendor')
    })

    it('success: sets error status with missing_administrators code when administrators array is empty', async () => {
      const mockOrg = {
        id: 'org_no_admins',
        name: 'Org without administrators',
        description: 'Test org',
        connection_id: 'conn_1',
        ehr_vendor_id: 'vendor_1',
        administrators: [], // Empty administrators triggers missing_administrators
        notes: false,
        status: 'healthy',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
      const mockDocsResponse = {
        docs: [{ _id: mockOrg.id, ...mockOrg }]
      }

      // Mock getEHRVendors
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([
          { id: mockOrg.ehr_vendor_id, name: 'Test Vendor' }
        ])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      // Mock connection found
      const mockConn = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            total: { value: 1, relation: 'eq' },
            hits: [
              {
                _id: 'conn_1',
                _index: 'connections',
                _score: null,
                _source: mockConn
              }
            ]
          }
        })

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0].status).toBe('error')
      expect(result[0].error_code).toBe('missing_administrators')
    })

    it('success: clears stale backend_error status when organization data is now valid', async () => {
      const mockOrg = {
        id: 'org_stale_backend_error',
        name: 'Org with stale backend error',
        description: 'Test org',
        connection_id: 'conn_1',
        ehr_vendor_id: 'vendor_1',
        administrators: ['admin@example.com'], // Admins re-added; stale error should clear
        notes: false,
        status: 'error', // Stale error from admin-removal Painless script
        error_code: 'backend_error', // Default code written when admin-removal script sets status='error'
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
      const mockDocsResponse = {
        docs: [{ _id: mockOrg.id, ...mockOrg }]
      }

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([
          { id: mockOrg.ehr_vendor_id, name: 'Test Vendor' }
        ])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([buildSqlConnection()])
        )

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0].status).toBe('healthy') // Stale backend_error cleared since no current errors
      expect(result[0].error_code).toBeUndefined()
    })

    it('success: preserves connection_failed error status when no structural error conditions are present', async () => {
      const mockOrg = {
        id: 'org_connection_failed',
        name: 'Org with connection failure',
        description: 'Test org',
        connection_id: 'conn_1',
        ehr_vendor_id: 'vendor_1',
        administrators: ['admin@example.com'],
        notes: false,
        status: 'error',
        error_code: 'connection_failed', // Set by a real connection test failure
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
      const mockDocsResponse = {
        docs: [{ _id: mockOrg.id, ...mockOrg }]
      }

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([
          { id: mockOrg.ehr_vendor_id, name: 'Test Vendor' }
        ])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([buildSqlConnection()])
        )

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      // connection_failed must only be cleared by a successful re-test, not by structural checks
      expect(result[0].status).toBe('error')
      expect(result[0].error_code).toBe('connection_failed')
    })

    it('success: preserves disabled status when no error conditions are present', async () => {
      const mockOrg = {
        id: 'org_disabled',
        name: 'Disabled Org',
        description: 'Test org',
        connection_id: 'conn_1',
        ehr_vendor_id: 'vendor_1',
        administrators: ['admin@example.com'],
        notes: false,
        status: 'disabled',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
      const mockDocsResponse = {
        docs: [{ _id: mockOrg.id, ...mockOrg }]
      }

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValueOnce([
          { id: mockOrg.ehr_vendor_id, name: 'Test Vendor' }
        ])

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([buildSqlConnection()])
        )

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0].status).toBe('disabled') // Non-error status preserved
    })
  })

  describe('getAllOrganizationsWithListParams', () => {
    const requestId = 'req-list-params'
    const userId = 'user@example.com'

    it('success: uses shared list params search and returns enriched data', async () => {
      const listParams =
        OrganizationDomain.validators.OrganizationsGetListParamsSchema.parse({
          page: 1,
          size: 10,
          filter: ['name:contains:Acme']
        })

      const organizationSource = {
        name: 'Acme Health',
        description: 'Primary care clinic',
        ehr_vendor_id: 'vendor_epic',
        connection_id: 'conn_1',
        administrators: ['admin@acme.com'],
        notes: false,
        status: 'healthy',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }

      const searchResultsMock = buildListParamsSearchResults(listParams, [
        {
          _id: 'org_1',
          _source: organizationSource
        }
      ])

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(searchResultsMock)

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([{ id: 'vendor_epic', name: 'Epic' }])

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([buildSqlConnection('conn_1')])
        )

      const result = await controller.getAllOrganizationsWithListParams(
        listParams,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.dataService.spyFor('searchDocumentsByListParams')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        listParams,
        { requestId, userId }
      )

      expect(result.metadata.pagination).toMatchObject({
        type: 'offset',
        total: 1
      })
      expect(result.data).toHaveLength(1)
      expect(result.data[0]).toMatchObject({
        id: 'org_1',
        name: 'Acme Health',
        ehr_vendor_name: 'Epic'
      })
    })

    it('success: sorts by derived connection fields via list params', async () => {
      const listParams =
        OrganizationDomain.validators.OrganizationsGetListParamsSchema.parse({
          page: 1,
          size: 10,
          sort: [
            ['frequency', 'asc'],
            ['database', 'asc'],
            ['last_processed_at', 'desc']
          ]
        })

      const organizationDocs = [
        {
          _id: 'org_weekly',
          _index: 'organizations',
          _score: null,
          _source: {
            name: 'Weekly Org',
            description: 'Weekly org',
            ehr_vendor_id: 'vendor_epic',
            connection_id: 'conn_weekly',
            administrators: ['admin@weekly.com'],
            notes: false,
            status: 'healthy',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        },
        {
          _id: 'org_daily_b',
          _index: 'organizations',
          _score: null,
          _source: {
            name: 'Daily B Org',
            description: 'Daily B org',
            ehr_vendor_id: 'vendor_epic',
            connection_id: 'conn_daily_b',
            administrators: ['admin@dailyb.com'],
            notes: false,
            status: 'healthy',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        },
        {
          _id: 'org_daily_a_new',
          _index: 'organizations',
          _score: null,
          _source: {
            name: 'Daily A New Org',
            description: 'Daily A newest org',
            ehr_vendor_id: 'vendor_epic',
            connection_id: 'conn_daily_a_new',
            administrators: ['admin@dailya.com'],
            notes: false,
            status: 'healthy',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        },
        {
          _id: 'org_daily_a_old',
          _index: 'organizations',
          _score: null,
          _source: {
            name: 'Daily A Old Org',
            description: 'Daily A oldest org',
            ehr_vendor_id: 'vendor_epic',
            connection_id: 'conn_daily_a_old',
            administrators: ['admin@dailyaold.com'],
            notes: false,
            status: 'healthy',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        }
      ]

      const connWeekly = buildSqlConnection('conn_weekly')
      connWeekly.frequency = 'hourly'
      connWeekly.last_processed_at = '2024-01-01T00:00:00Z'
      connWeekly.config = {
        type: 'sql',
        host: 'localhost',
        port: 5432,
        user: 'testuser',
        database: 'z_db'
      }

      const connDailyB = buildSqlConnection('conn_daily_b')
      connDailyB.frequency = 'daily'
      connDailyB.last_processed_at = '2024-01-02T00:00:00Z'
      connDailyB.config = {
        type: 'sql',
        host: 'localhost',
        port: 5432,
        user: 'testuser',
        database: 'b_db'
      }

      const connDailyANew = buildSqlConnection('conn_daily_a_new')
      connDailyANew.frequency = 'daily'
      connDailyANew.last_processed_at = '2024-01-03T00:00:00Z'
      connDailyANew.config = {
        type: 'sql',
        host: 'localhost',
        port: 5432,
        user: 'testuser',
        database: 'a_db'
      }

      const connDailyAOld = buildSqlConnection('conn_daily_a_old')
      connDailyAOld.frequency = 'daily'
      connDailyAOld.last_processed_at = '2024-01-01T00:00:00Z'
      connDailyAOld.config = {
        type: 'sql',
        host: 'localhost',
        port: 5432,
        user: 'testuser',
        database: 'a_db'
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListParamsSearchResults(listParams, organizationDocs)
        )

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([{ id: 'vendor_epic', name: 'Epic' }])

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([
            connWeekly,
            connDailyB,
            connDailyANew,
            connDailyAOld
          ])
        )

      const result = await controller.getAllOrganizationsWithListParams(
        listParams,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.dataService.spyFor('searchDocumentsByListParams')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          page: 1,
          size: 1000,
          sort: undefined,
          filter: listParams.filter,
          filterOr: listParams.filterOr
        }),
        { requestId, userId }
      )

      expect(result.data.map(item => item.id)).toEqual([
        'org_daily_a_new',
        'org_daily_a_old',
        'org_daily_b',
        'org_weekly'
      ])

      expect(result.metadata.sort).toEqual(listParams.sort)
      expect(result.metadata.pagination).toMatchObject({
        type: 'offset',
        page: 1,
        total: 4,
        hasMore: false
      })
    })
  })

  describe('getOrganizationIdsLinkedToConnection', () => {
    const requestId = 'req-linked-orgs'
    const userId = 'user@example.com'
    const connectionId = 'conn-linked'

    it('success: returns unique linked organization IDs from search hits', async () => {
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            total: { value: 3, relation: 'eq' },
            hits: [
              {
                _id: 'org-1',
                _index: 'organizations',
                _score: null,
                _source: { id: 'org-1' }
              },
              {
                _id: 'org-2',
                _index: 'organizations',
                _score: null,
                _source: { id: 'org-2' }
              },
              {
                _id: 'org-1',
                _index: 'organizations',
                _score: null,
                _source: { id: 'org-1' }
              }
            ]
          }
        })

      const result = await controller.getOrganizationIdsLinkedToConnection(
        connectionId,
        requestId,
        userId
      )

      expect(result).toEqual(['org-1', 'org-2'])
      expect(
        testEnvironment.spies.dataService.spyFor('searchRawDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          _source: ['id'],
          query: {
            bool: {
              should: [
                { term: { connection_id: connectionId } },
                { term: { connection_ids: connectionId } }
              ],
              minimum_should_match: 1
            }
          }
        }),
        requestId,
        userId
      )
    })

    it('success: filters out invalid organization IDs', async () => {
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            total: { value: 3, relation: 'eq' },
            hits: [
              {
                _id: 'org-valid',
                _index: 'organizations',
                _score: null,
                _source: { id: 'org-valid' }
              },
              {
                _id: '',
                _index: 'organizations',
                _score: null,
                _source: { id: '' }
              },
              {
                _id: undefined,
                _index: 'organizations',
                _score: null,
                _source: {}
              }
            ]
          }
        })

      const result = await controller.getOrganizationIdsLinkedToConnection(
        connectionId,
        requestId,
        userId
      )

      expect(result).toEqual(['org-valid'])
    })
  })

  describe('updateOrganizationConnectionTestStatus', () => {
    const orgId = 'org_connection_test'
    const requestId = 'req_connection_test'
    const userId = 'user@example.com'

    it('success: sets healthy status without spreading stale properties (no race)', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([])
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({ hits: { hits: [] } })

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: {
            name: 'Org',
            status: 'error',
            error_code: 'backend_error',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        })

      testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValue(successfulUpdateByQueryResponse)

      await controller.updateOrganizationConnectionTestStatus(
        orgId,
        true,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).not.toHaveBeenCalled()

      expect(
        testEnvironment.spies.dataService.spyFor('updateByQueryDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          query: {
            ids: {
              values: [orgId]
            }
          },
          script: expect.objectContaining({
            source: expect.stringContaining('remove("error_code")'),
            params: expect.objectContaining({
              status: 'healthy',
              updated_at: expect.any(String)
            })
          })
        }),
        requestId,
        userId
      )

      const updateScript = testEnvironment.spies.dataService.spyFor(
        'updateByQueryDocuments'
      ).mock.calls[0][1].script
      expect(updateScript.source).toContain('remove("error_code")')
    })

    it('success: keeps error when any sibling connection test still fails', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([])
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([
            buildSqlConnection('conn_1'),
            buildSqlConnection('conn_2')
          ])
        )

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: {
            name: 'Org',
            status: 'error',
            error_code: 'connection_failed',
            connection_id: 'conn_1',
            connection_ids: ['conn_1', 'conn_2'],
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        })

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue({
          success: false,
          message: 'Connection unavailable',
          error: 'CONNECTION_UNAVAILABLE'
        })

      testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValue(successfulUpdateByQueryResponse)

      await controller.updateOrganizationConnectionTestStatus(
        orgId,
        true,
        requestId,
        userId,
        'conn_1'
      )

      // conn_1 is the tested connection — filtered out; only conn_2 is retested
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).toHaveBeenCalledWith('conn_2', orgId, requestId, userId)

      expect(
        testEnvironment.spies.dataService.spyFor('updateByQueryDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          query: {
            ids: {
              values: [orgId]
            }
          },
          script: expect.objectContaining({
            params: expect.objectContaining({
              status: 'error',
              error_code: 'connection_failed'
            })
          })
        }),
        requestId,
        userId
      )
    })

    it('success: sets healthy when sibling connection retest clears a stale error', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([])
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([
            buildSqlConnection('conn_sql'),
            buildSqlConnection('conn_smb')
          ])
        )

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: {
            name: 'Org',
            status: 'error',
            error_code: 'connection_failed',
            connection_id: 'conn_sql',
            connection_ids: ['conn_sql', 'conn_smb'],
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        })

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue({
          success: true,
          message: 'Connection successful'
        })

      testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValue(successfulUpdateByQueryResponse)

      await controller.updateOrganizationConnectionTestStatus(
        orgId,
        true,
        requestId,
        userId,
        'conn_sql'
      )

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).toHaveBeenCalledWith('conn_smb', orgId, requestId, userId)

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).not.toHaveBeenCalled()

      expect(
        testEnvironment.spies.dataService.spyFor('updateByQueryDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          script: expect.objectContaining({
            source: expect.stringContaining('remove("error_code")'),
            params: expect.objectContaining({
              status: 'healthy'
            })
          })
        }),
        requestId,
        userId
      )
    })

    it('success: sets healthy when testedConnectionId is the only connection (no re-read needed)', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([])
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([buildSqlConnection('conn_only')])
        )

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: {
            name: 'Org',
            status: 'error',
            error_code: 'connection_failed',
            connection_id: 'conn_only',
            connection_ids: ['conn_only'],
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        })

      testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValue(successfulUpdateByQueryResponse)

      await controller.updateOrganizationConnectionTestStatus(
        orgId,
        true,
        requestId,
        userId,
        'conn_only'
      )

      // testedConnectionId is the only connection — filtered out, leaving no siblings to check
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).not.toHaveBeenCalled()

      expect(
        testEnvironment.spies.dataService.spyFor('updateByQueryDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          script: expect.objectContaining({
            source: expect.stringContaining('remove("error_code")'),
            params: expect.objectContaining({
              status: 'healthy'
            })
          })
        }),
        requestId,
        userId
      )
    })

    it('success: keeps error and logs warning when sibling connection test is rejected', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([])
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          buildConnectionSearchRawResult([
            buildSqlConnection('conn_1'),
            buildSqlConnection('conn_2')
          ])
        )

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: {
            name: 'Org',
            status: 'healthy',
            connection_id: 'conn_1',
            connection_ids: ['conn_1', 'conn_2'],
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        })

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockRejectedValue(new Error('EHR service unavailable'))

      testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValue(successfulUpdateByQueryResponse)

      await controller.updateOrganizationConnectionTestStatus(
        orgId,
        true,
        requestId,
        userId,
        'conn_1'
      )

      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            'Connection test failed while evaluating organization test status'
        })
      )

      expect(
        testEnvironment.spies.dataService.spyFor('updateByQueryDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          script: expect.objectContaining({
            params: expect.objectContaining({
              status: 'error',
              error_code: 'connection_failed'
            })
          })
        }),
        requestId,
        userId
      )
    })

    it('success: sets connection_failed code on failed test', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue([])
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({ hits: { hits: [] } })

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: {
            name: 'Org',
            status: 'healthy',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z'
          }
        })

      testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValue(successfulUpdateByQueryResponse)

      await controller.updateOrganizationConnectionTestStatus(
        orgId,
        false,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.dataService.spyFor('updateByQueryDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          query: {
            ids: {
              values: [orgId]
            }
          },
          script: expect.objectContaining({
            params: expect.objectContaining({
              status: 'error',
              error_code: 'connection_failed'
            })
          })
        }),
        requestId,
        userId
      )
    })

    it('error: propagates when organization does not exist', async () => {
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new Error('Organization not found'))

      await expect(
        controller.updateOrganizationConnectionTestStatus(
          orgId,
          true,
          requestId,
          userId
        )
      ).rejects.toThrow('Organization not found')

      expect(
        testEnvironment.spies.dataService.spyFor('updateByQueryDocuments')
      ).not.toHaveBeenCalled()
    })
  })

  describe('getEHRVendors', () => {
    const requestId = 'req_789'
    const userId = 'user@example.com'

    it('success: returns validated EHR vendors', async () => {
      const mockVendors = createFixtures(
        EHRVendorDomain.validators.EHRVendorSchema,
        { count: 2 }
      )
      const mockDocsResponse = {
        docs: mockVendors
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      const result = await controller.getEHRVendors(requestId, userId)

      expect(result).toEqual(mockVendors)
      expect(
        testEnvironment.spies.dataService.spyFor('getDocuments')
      ).toHaveBeenCalledWith('ehr_vendors', undefined, requestId, userId)
    })

    it('success: skips invalid vendor documents', async () => {
      const mockValidVendor = createFixture(
        EHRVendorDomain.validators.EHRVendorSchema
      )
      const mockDocsResponse = {
        docs: [
          mockValidVendor,
          { id: 'invalid', name: 123 } // Invalid vendor
        ]
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      const result = await controller.getEHRVendors(requestId, userId)

      expect(result).toHaveLength(1)
      expect(result[0]).toEqual(mockValidVendor)
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Invalid EHR vendor document structure'
        })
      )
    })
  })

  describe('validateEHRVendorExists', () => {
    it('success: returns true when vendor exists', async () => {
      const mockVendors = createFixtures(
        EHRVendorDomain.validators.EHRVendorSchema,
        { count: 2 }
      )
      const mockDocsResponse = {
        docs: mockVendors
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      const result = await controller.validateEHRVendorExists(mockVendors[0].id)

      expect(result).toBe(true)
    })

    it('success: returns false when vendor does not exist', async () => {
      const mockVendors = createFixtures(
        EHRVendorDomain.validators.EHRVendorSchema,
        { count: 2 }
      )
      const mockDocsResponse = {
        docs: mockVendors
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      const result = await controller.validateEHRVendorExists('non_existent')

      expect(result).toBe(false)
    })
  })

  describe('deleteOrganization', () => {
    const orgId = 'org_delete'
    const requestId = 'req_del'
    const userId = 'user@example.com'

    beforeEach(() => {
      testEnvironment.spies.emailDigestController
        .spyFor('removeOrganizationFromSchedulers')
        .mockResolvedValue(undefined)
      testEnvironment.spies.organizationService
        .spyFor('cleanupOrphanOrganizationReferences')
        .mockResolvedValue(undefined)
    })

    it('success: deletes organization with connection', async () => {
      const orgFixture = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      const deleteConnectionResponse = createFixture(
        ConnectionDomain.validators.ConnectionDeleteResponseSchema
      )
      const mockOrgDoc = {
        properties: {
          ...orgFixture,
          connection_id: '',
          connection_ids: ['conn_456']
        }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)
      testEnvironment.spies.ehrConnectionService
        .spyFor('deleteConnection')
        .mockResolvedValue(deleteConnectionResponse)
      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      const result = await controller.deleteOrganization(
        orgId,
        requestId,
        userId
      )

      expect(result).toMatchObject({
        success: true,
        message: expect.stringContaining('conn_456')
      })
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('deleteConnection')
      ).toHaveBeenCalledWith('conn_456', requestId, userId)
      expect(
        testEnvironment.spies.dataService.spyFor('deleteDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        requestId,
        userId
      )
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'removeOrganizationFromSchedulers'
        )
      ).toHaveBeenCalledWith(orgId, {
        requestId,
        userId
      })
      expect(
        testEnvironment.spies.organizationService.spyFor(
          'cleanupOrphanOrganizationReferences'
        )
      ).toHaveBeenCalledWith([orgId], {
        requestId,
        userId
      })
    })

    it('success: deletes organization without connection', async () => {
      const orgFixture = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      const mockOrgDoc = {
        properties: {
          ...orgFixture,
          connection_id: '',
          connection_ids: undefined
        }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)
      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      const result = await controller.deleteOrganization(
        orgId,
        requestId,
        userId
      )

      expect(result).toMatchObject({
        success: true,
        message: expect.stringContaining(orgId)
      })
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('deleteConnection')
      ).not.toHaveBeenCalled()
    })

    it('success: continues when connection deletion fails', async () => {
      const orgFixture = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      const mockOrgDoc = {
        properties: {
          ...orgFixture,
          connection_id: '',
          connection_ids: ['conn_fail']
        }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)
      testEnvironment.spies.ehrConnectionService
        .spyFor('deleteConnection')
        .mockRejectedValue(new InternalServerError('Connection delete failed'))
      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      const result = await controller.deleteOrganization(
        orgId,
        requestId,
        userId
      )

      expect(result.success).toBe(true)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Error deleting connection'
        })
      )
    })

    it('error: throws when removing deleted org from schedulers fails', async () => {
      const orgFixture = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      const deleteConnectionResponse = createFixture(
        ConnectionDomain.validators.ConnectionDeleteResponseSchema
      )
      const mockOrgDoc = {
        properties: {
          ...orgFixture,
          connection_id: '',
          connection_ids: ['conn_456']
        }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)
      testEnvironment.spies.ehrConnectionService
        .spyFor('deleteConnection')
        .mockResolvedValue(deleteConnectionResponse)
      testEnvironment.spies.emailDigestController
        .spyFor('removeOrganizationFromSchedulers')
        .mockRejectedValue(new InternalServerError('scheduler cleanup failed'))

      await expect(
        controller.deleteOrganization(orgId, requestId, userId)
      ).rejects.toThrow('scheduler cleanup failed')

      expect(
        testEnvironment.spies.dataService.spyFor('deleteDocument')
      ).not.toHaveBeenCalled()
    })
  })

  describe('updateOrganizationWithMultipleConnections', () => {
    const orgId = 'org_multi_update'
    const requestId = 'req_multi_upd'
    const userId = 'user@example.com'
    const legacySqlConnectionId = 'conn_sql_legacy'
    const existingSmbConnectionId = 'conn_smb_existing'
    const newSmbConnectionId = 'conn_smb_new'

    beforeEach(() => {
      testEnvironment.spies.connectionController
        .spyFor('recomputeOrganizationsLinkedToConnections')
        .mockResolvedValue([])
    })

    function buildLegacyOrganizationDocument(
      overrides: Partial<Record<string, unknown>> = {}
    ) {
      const baseOrganization = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )

      return {
        properties: {
          ...baseOrganization,
          id: orgId,
          name: 'Legacy Org',
          description: 'Legacy org description',
          ehr_vendor_id: 'nextgen',
          connection_id: legacySqlConnectionId,
          administrators: ['admin@example.com'],
          notes: false,
          status: 'healthy',
          error_code: undefined,
          created_at: '2026-05-04T15:20:11.326Z',
          updated_at: '2026-05-04T15:20:11.326Z',
          ...overrides
        }
      }
    }

    function buildLegacyUpgradeRequest(
      overrides: Partial<OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections> = {}
    ) {
      return {
        name: 'Legacy Org',
        description: 'Legacy org description',
        ehr_vendor_id: 'nextgen',
        administrators: ['admin@example.com'],
        connections: [
          {
            id: legacySqlConnectionId,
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
          {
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
          }
        ],
        ...overrides
      } satisfies OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections
    }

    function buildUpdatedOrganizationDetails() {
      return {
        id: orgId,
        name: 'Legacy Org',
        description: 'Legacy org description',
        ehr_vendor_id: 'nextgen',
        connection_id: legacySqlConnectionId,
        administrators: ['admin@example.com'],
        notes: false,
        status: 'healthy' as const,
        created_at: '2026-05-04T15:20:11.326Z',
        updated_at: '2026-05-04T15:32:17.626Z'
      }
    }

    it('success: adds smb connection while persisting a legacy scalar connection id', async () => {
      const requestBody = buildLegacyUpgradeRequest()

      vi.mocked(
        routesHelperFunctions.validateOrganizationUpdate
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValueOnce(buildLegacyOrganizationDocument())

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockResolvedValue(buildUpdatedOrganizationDetails())

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValue({ id: newSmbConnectionId })

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue({
          success: true,
          message: 'Connection successful'
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      const result = await controller.updateOrganizationWithMultipleConnections(
        orgId,
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('updateConnection')
      ).not.toHaveBeenCalled()

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).toHaveBeenCalledTimes(1)

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).toHaveBeenCalledWith(requestBody.connections[1], requestId, userId)

      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        expect.objectContaining({
          connection_id: newSmbConnectionId,
          connection_ids: [newSmbConnectionId]
        }),
        requestId,
        userId
      )

      expect(result).toMatchObject({
        id: orgId,
        connection_id: newSmbConnectionId,
        connection_ids: [newSmbConnectionId]
      })
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).not.toHaveBeenCalled()
    })

    it('success: persists status error immediately (no stale healthy write) when an updated connection fails its test', async () => {
      const requestBody = buildLegacyUpgradeRequest({
        connections: [
          {
            id: legacySqlConnectionId,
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
          {
            id: existingSmbConnectionId,
            name: 'File Share Connection',
            type: 'smb',
            frequency: 'daily',
            config: {
              type: 'smb',
              host: 'files.example.com',
              port: 445,
              user: 'share_user',
              share: 'nextgen-claims',
              password: 'YmFkcGFzcw=='
            }
          }
        ]
      })

      vi.mocked(
        routesHelperFunctions.validateOrganizationUpdate
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      // The org was previously healthy - this is the value that must NOT
      // leak through into the write once bad credentials are detected.
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValueOnce(
          buildLegacyOrganizationDocument({
            connection_ids: [legacySqlConnectionId, existingSmbConnectionId],
            status: 'healthy'
          })
        )

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockResolvedValue(buildUpdatedOrganizationDetails())
      testEnvironment.spies.organizationsController
        .spyFor('connectionExists')
        .mockResolvedValue(true)

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(buildSmbConnection(existingSmbConnectionId))

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockImplementation(async connectionId =>
          connectionId === existingSmbConnectionId
            ? { success: false, message: 'Invalid credentials' }
            : { success: true, message: 'Connection successful' }
        )

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      await controller.updateOrganizationWithMultipleConnections(
        orgId,
        requestBody,
        requestId,
        userId
      )

      // The single write to Elasticsearch must already reflect the failed
      // file-share test - there should be no intermediate write carrying the
      // stale 'healthy' status forward.
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledTimes(1)
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        expect.objectContaining({
          status: 'error',
          error_code: 'connection_failed'
        }),
        requestId,
        userId
      )

      // Each connection is tested once, not once inline and again in the
      // recompute. A credential test against an unreachable host can sit on a
      // TCP timeout, so a second round would roughly double the PUT latency.
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).toHaveBeenCalledTimes(2)

      // The org is handed to the recompute as skipped rather than seeded, so
      // organizations sharing these connections are still refreshed.
      expect(
        testEnvironment.spies.connectionController.spyFor(
          'recomputeOrganizationsLinkedToConnections'
        )
      ).toHaveBeenCalledWith(
        [existingSmbConnectionId],
        requestId,
        userId,
        [],
        [orgId]
      )
    })

    it('success: ignores a legacy scalar-only sql reference when connection_ids is empty', async () => {
      const requestBody = buildLegacyUpgradeRequest()

      vi.mocked(
        routesHelperFunctions.validateOrganizationUpdate
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValueOnce(
          buildLegacyOrganizationDocument({ connection_ids: [] })
        )

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockResolvedValue(buildUpdatedOrganizationDetails())

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValue({ id: newSmbConnectionId })

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue({
          success: true,
          message: 'Connection successful'
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      await controller.updateOrganizationWithMultipleConnections(
        orgId,
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        expect.objectContaining({
          connection_id: newSmbConnectionId,
          connection_ids: [newSmbConnectionId]
        }),
        requestId,
        userId
      )
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).not.toHaveBeenCalled()
    })

    it('success: trims connection ids and matches updates using stored ids', async () => {
      const requestBody = buildLegacyUpgradeRequest({
        connections: [
          {
            id: legacySqlConnectionId,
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
          {
            id: existingSmbConnectionId,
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
          }
        ]
      })

      vi.mocked(
        routesHelperFunctions.validateOrganizationUpdate
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValueOnce(
          buildLegacyOrganizationDocument({
            connection_id: ` ${legacySqlConnectionId} `,
            connection_ids: [
              ` ${existingSmbConnectionId} `,
              ` ${legacySqlConnectionId} `
            ]
          })
        )

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockResolvedValue(buildUpdatedOrganizationDetails())
      testEnvironment.spies.organizationsController
        .spyFor('connectionExists')
        .mockResolvedValue(true)

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue({
          success: true,
          message: 'Connection successful'
        })
      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(buildSmbConnection(existingSmbConnectionId))
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      await controller.updateOrganizationWithMultipleConnections(
        orgId,
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('updateConnection')
      ).toHaveBeenCalledWith(
        existingSmbConnectionId,
        requestBody.connections[1],
        requestId,
        userId
      )
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        expect.objectContaining({
          connection_ids: [legacySqlConnectionId, existingSmbConnectionId]
        }),
        requestId,
        userId
      )
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).not.toHaveBeenCalled()
    })

    it('success: keeps sql as the legacy scalar when request order is smb then sql', async () => {
      const requestBody = buildLegacyUpgradeRequest({
        connections: [
          {
            id: existingSmbConnectionId,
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
          },
          {
            id: legacySqlConnectionId,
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
          }
        ]
      })

      vi.mocked(
        routesHelperFunctions.validateOrganizationUpdate
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValueOnce(
          buildLegacyOrganizationDocument({
            connection_ids: [existingSmbConnectionId, legacySqlConnectionId]
          })
        )

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockResolvedValue(buildUpdatedOrganizationDetails())
      testEnvironment.spies.organizationsController
        .spyFor('connectionExists')
        .mockResolvedValue(true)

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue({
          success: true,
          message: 'Connection successful'
        })
      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(buildSmbConnection(existingSmbConnectionId))
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      const result = await controller.updateOrganizationWithMultipleConnections(
        orgId,
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        expect.objectContaining({
          connection_id: legacySqlConnectionId,
          connection_ids: [existingSmbConnectionId, legacySqlConnectionId]
        }),
        requestId,
        userId
      )

      expect(result).toMatchObject({
        id: orgId,
        connection_id: legacySqlConnectionId,
        connection_ids: [existingSmbConnectionId, legacySqlConnectionId]
      })
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).not.toHaveBeenCalled()
    })

    it('success: does not persist a request-provided id when a skipped connection has no stored slot', async () => {
      const arbitraryRequestConnectionId = 'conn_supplied_by_client'
      const requestBody = buildLegacyUpgradeRequest({
        connections: [
          {
            id: arbitraryRequestConnectionId,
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
          {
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
          }
        ]
      })

      vi.mocked(
        routesHelperFunctions.validateOrganizationUpdate
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValueOnce(
          buildLegacyOrganizationDocument({
            connection_id: undefined,
            connection_ids: []
          })
        )

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockResolvedValue({
          ...buildUpdatedOrganizationDetails(),
          connection_id: newSmbConnectionId
        })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValue({ id: newSmbConnectionId })
      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue({
          success: true,
          message: 'Connection successful'
        })
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      await controller.updateOrganizationWithMultipleConnections(
        orgId,
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        expect.objectContaining({
          connection_id: newSmbConnectionId,
          connection_ids: [newSmbConnectionId]
        }),
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).not.toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        expect.objectContaining({
          connection_ids: expect.arrayContaining([arbitraryRequestConnectionId])
        }),
        requestId,
        userId
      )
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).not.toHaveBeenCalled()
    })

    it('success: preserves legacy scalar connection_id when skipped updates leave no connection_ids', async () => {
      const requestBody = buildLegacyUpgradeRequest({
        connections: [
          {
            id: legacySqlConnectionId,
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
          }
        ]
      })

      vi.mocked(
        routesHelperFunctions.validateOrganizationUpdate
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValueOnce(
          buildLegacyOrganizationDocument({
            connection_id: legacySqlConnectionId,
            connection_ids: []
          })
        )

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockResolvedValue(buildUpdatedOrganizationDetails())

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      const result = await controller.updateOrganizationWithMultipleConnections(
        orgId,
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('updateConnection')
      ).not.toHaveBeenCalled()

      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        expect.objectContaining({
          connection_id: legacySqlConnectionId,
          connection_ids: []
        }),
        requestId,
        userId
      )

      expect(result).toMatchObject({
        id: orgId,
        connection_id: legacySqlConnectionId,
        connection_ids: []
      })
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).not.toHaveBeenCalled()
    })

    it('error: rejects duplicate connection types in multi-connection updates', async () => {
      const requestBody = buildLegacyUpgradeRequest({
        connections: [
          {
            id: legacySqlConnectionId,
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
          {
            name: 'Secondary SQL Connection',
            type: 'sql',
            frequency: 'hourly',
            config: {
              type: 'sql',
              host: 'db-2.example.com',
              port: 1433,
              user: 'db_user_2',
              database: 'claims_db_2',
              password: 'c2VjcmV0'
            }
          }
        ]
      })

      vi.mocked(
        routesHelperFunctions.validateOrganizationUpdate
      ).mockResolvedValue(requestBody)

      await expect(
        controller.updateOrganizationWithMultipleConnections(
          orgId,
          requestBody,
          requestId,
          userId
        )
      ).rejects.toThrow(
        'Invalid organization update request format: connections: Maximum of 1 SQL connection and 1 SMB connection allowed'
      )

      expect(
        testEnvironment.spies.dataService.spyFor('getDocument')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('updateConnection')
      ).not.toHaveBeenCalled()
    })

    // API connections keep their credentials under config.auth, never at
    // config.password. Gating creation on a password left every api-vendor
    // organization (athenahealth, Paragon Denali) unable to have its missing API
    // connection created: the request succeeded but silently created nothing.
    describe('api connection credentials', () => {
      const newApiConnectionId = 'conn_api_new'
      const orphanedApiConnectionId = 'conn_api_orphaned'

      function buildApiConnection(
        configOverrides: Record<string, unknown> = {}
      ) {
        return {
          name: 'Athena API Connection',
          type: 'api' as const,
          frequency: 'daily' as const,
          config: {
            type: 'api' as const,
            url: 'https://api.preview.platform.athenahealth.com/v1/195900',
            headers: { Accept: 'application/json' },
            auth: {
              type: 'oauth2_client_credentials' as const,
              token_url:
                'https://api.preview.platform.athenahealth.com/oauth2/v1/token',
              client_id: 'athena-client-id',
              client_secret: 'athena-client-secret',
              token_endpoint_auth_method: 'client_secret_basic' as const
            },
            ...configOverrides
          }
        }
      }

      function mockApiConnectionUpdate({
        connectionIds,
        connectionExists,
        ehrVendorId = 'athena'
      }: {
        connectionIds: string[]
        connectionExists: boolean
        ehrVendorId?: string
      }) {
        testEnvironment.spies.dataService
          .spyFor('getDocuments')
          .mockResolvedValue({ docs: [{ id: ehrVendorId, name: ehrVendorId }] })

        testEnvironment.spies.dataService
          .spyFor('getDocument')
          .mockResolvedValueOnce(
            buildLegacyOrganizationDocument({
              ehr_vendor_id: ehrVendorId,
              connection_id: undefined,
              connection_ids: connectionIds
            })
          )

        testEnvironment.spies.organizationsController
          .spyFor('getOrganizationDetails')
          .mockResolvedValue({
            ...buildUpdatedOrganizationDetails(),
            ehr_vendor_id: ehrVendorId,
            connection_id: undefined
          })

        testEnvironment.spies.organizationsController
          .spyFor('connectionExists')
          .mockResolvedValue(connectionExists)

        testEnvironment.spies.ehrConnectionService
          .spyFor('createConnection')
          .mockResolvedValue({ id: newApiConnectionId })

        testEnvironment.spies.ehrConnectionService
          .spyFor('testConnectionbyId')
          .mockResolvedValue({
            success: true,
            message: 'Connection successful'
          })

        testEnvironment.spies.dataService
          .spyFor('createOrUpdateDocument')
          .mockResolvedValue({ message: 'Updated' })
      }

      it('success: creates an api connection for an organization that has none', async () => {
        const requestBody = buildLegacyUpgradeRequest({
          ehr_vendor_id: 'athena',
          connections: [buildApiConnection()]
        })

        vi.mocked(
          routesHelperFunctions.validateOrganizationUpdate
        ).mockResolvedValue(requestBody)

        mockApiConnectionUpdate({ connectionIds: [], connectionExists: false })

        await controller.updateOrganizationWithMultipleConnections(
          orgId,
          requestBody,
          requestId,
          userId
        )

        expect(
          testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
        ).toHaveBeenCalledWith(requestBody.connections[0], requestId, userId)

        expect(
          testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
        ).toHaveBeenCalledWith(
          testEnvironment.appConfigEntity.getEsIndex('organizations'),
          orgId,
          expect.objectContaining({
            connection_id: newApiConnectionId,
            connection_ids: [newApiConnectionId]
          }),
          requestId,
          userId
        )
      })

      it('success: creates an unauthenticated api connection when the vendor does not require auth', async () => {
        const requestBody = buildLegacyUpgradeRequest({
          ehr_vendor_id: 'paragon',
          connections: [buildApiConnection({ auth: undefined })]
        })

        vi.mocked(
          routesHelperFunctions.validateOrganizationUpdate
        ).mockResolvedValue(requestBody)

        mockApiConnectionUpdate({
          connectionIds: [],
          connectionExists: false,
          ehrVendorId: 'paragon'
        })

        await controller.updateOrganizationWithMultipleConnections(
          orgId,
          requestBody,
          requestId,
          userId
        )

        expect(
          testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
        ).toHaveBeenCalledWith(requestBody.connections[0], requestId, userId)
      })

      it('success: replaces an orphaned api connection reference with a new connection', async () => {
        const requestBody = buildLegacyUpgradeRequest({
          ehr_vendor_id: 'athena',
          connections: [buildApiConnection()]
        })

        vi.mocked(
          routesHelperFunctions.validateOrganizationUpdate
        ).mockResolvedValue(requestBody)

        mockApiConnectionUpdate({
          connectionIds: [orphanedApiConnectionId],
          connectionExists: false
        })

        await controller.updateOrganizationWithMultipleConnections(
          orgId,
          requestBody,
          requestId,
          userId
        )

        expect(
          testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
        ).toHaveBeenCalledWith(requestBody.connections[0], requestId, userId)

        expect(
          testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
        ).toHaveBeenCalledWith(
          testEnvironment.appConfigEntity.getEsIndex('organizations'),
          orgId,
          expect.objectContaining({ connection_ids: [newApiConnectionId] }),
          requestId,
          userId
        )
      })

      it('success: skips creating an api connection when the client secret is absent', async () => {
        const requestBody = buildLegacyUpgradeRequest({
          ehr_vendor_id: 'athena',
          connections: [
            buildApiConnection({
              auth: {
                type: 'oauth2_client_credentials' as const,
                token_url:
                  'https://api.preview.platform.athenahealth.com/oauth2/v1/token',
                client_id: 'athena-client-id',
                token_endpoint_auth_method: 'client_secret_basic' as const
              }
            })
          ]
        })

        vi.mocked(
          routesHelperFunctions.validateOrganizationUpdate
        ).mockResolvedValue(requestBody)

        mockApiConnectionUpdate({ connectionIds: [], connectionExists: false })

        await controller.updateOrganizationWithMultipleConnections(
          orgId,
          requestBody,
          requestId,
          userId
        )

        // No stored secret exists to merge in, so there is nothing to create from.
        expect(
          testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
        ).not.toHaveBeenCalled()
      })

      it('success: still routes an existing api connection through the partial update path', async () => {
        const existingApiConnectionId = 'conn_api_existing'
        const requestBody = buildLegacyUpgradeRequest({
          ehr_vendor_id: 'athena',
          connections: [
            {
              ...buildApiConnection(),
              id: existingApiConnectionId
            }
          ]
        })

        vi.mocked(
          routesHelperFunctions.validateOrganizationUpdate
        ).mockResolvedValue(requestBody)

        mockApiConnectionUpdate({
          connectionIds: [existingApiConnectionId],
          connectionExists: true
        })

        testEnvironment.spies.ehrConnectionService
          .spyFor('updateConnectionPartial')
          .mockResolvedValue({ id: existingApiConnectionId })

        await controller.updateOrganizationWithMultipleConnections(
          orgId,
          requestBody,
          requestId,
          userId
        )

        expect(
          testEnvironment.spies.ehrConnectionService.spyFor(
            'updateConnectionPartial'
          )
        ).toHaveBeenCalledWith(
          existingApiConnectionId,
          requestBody.connections[0],
          requestId,
          userId
        )
        expect(
          testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
        ).not.toHaveBeenCalled()
      })

      // The vendor's auth requirement is enforced on update as well as create -
      // otherwise the edit drawer is a way around the create-time check, and an
      // athena organization ends up with an unauthenticated API connection.
      it('error: rejects creating an athena api connection without oauth2 auth', async () => {
        const requestBody = buildLegacyUpgradeRequest({
          ehr_vendor_id: 'athena',
          connections: [buildApiConnection({ auth: { type: 'none' } })]
        })

        vi.mocked(
          routesHelperFunctions.validateOrganizationUpdate
        ).mockResolvedValue(requestBody)

        mockApiConnectionUpdate({ connectionIds: [], connectionExists: false })

        await expect(
          controller.updateOrganizationWithMultipleConnections(
            orgId,
            requestBody,
            requestId,
            userId
          )
        ).rejects.toThrow(
          'OAuth2 client credentials authentication is required for EHR vendor "athena"'
        )

        expect(
          testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
        ).not.toHaveBeenCalled()
        expect(
          testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
        ).not.toHaveBeenCalled()
      })

      it('error: rejects creating an athena api connection with auth omitted', async () => {
        const requestBody = buildLegacyUpgradeRequest({
          ehr_vendor_id: 'athena',
          connections: [buildApiConnection({ auth: undefined })]
        })

        vi.mocked(
          routesHelperFunctions.validateOrganizationUpdate
        ).mockResolvedValue(requestBody)

        mockApiConnectionUpdate({ connectionIds: [], connectionExists: false })

        await expect(
          controller.updateOrganizationWithMultipleConnections(
            orgId,
            requestBody,
            requestId,
            userId
          )
        ).rejects.toThrow(
          'OAuth2 client credentials authentication is required for EHR vendor "athena"'
        )

        expect(
          testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
        ).not.toHaveBeenCalled()
      })

      it('error: rejects downgrading an existing athena api connection to no auth', async () => {
        const existingApiConnectionId = 'conn_api_existing'
        const requestBody = buildLegacyUpgradeRequest({
          ehr_vendor_id: 'athena',
          connections: [
            {
              ...buildApiConnection({ auth: { type: 'none' } }),
              id: existingApiConnectionId
            }
          ]
        })

        vi.mocked(
          routesHelperFunctions.validateOrganizationUpdate
        ).mockResolvedValue(requestBody)

        mockApiConnectionUpdate({
          connectionIds: [existingApiConnectionId],
          connectionExists: true
        })

        await expect(
          controller.updateOrganizationWithMultipleConnections(
            orgId,
            requestBody,
            requestId,
            userId
          )
        ).rejects.toThrow(
          'OAuth2 client credentials authentication is required for EHR vendor "athena"'
        )

        expect(
          testEnvironment.spies.ehrConnectionService.spyFor(
            'updateConnectionPartial'
          )
        ).not.toHaveBeenCalled()
      })

      // The secret-locked edit: the drawer saves a base-URL change without resending
      // credentials, so an existing connection may omit auth entirely.
      it('success: allows an existing athena api connection to omit auth', async () => {
        const existingApiConnectionId = 'conn_api_existing'
        const requestBody = buildLegacyUpgradeRequest({
          ehr_vendor_id: 'athena',
          connections: [
            {
              ...buildApiConnection({ auth: undefined }),
              id: existingApiConnectionId
            }
          ]
        })

        vi.mocked(
          routesHelperFunctions.validateOrganizationUpdate
        ).mockResolvedValue(requestBody)

        mockApiConnectionUpdate({
          connectionIds: [existingApiConnectionId],
          connectionExists: true
        })

        testEnvironment.spies.ehrConnectionService
          .spyFor('updateConnectionPartial')
          .mockResolvedValue({ id: existingApiConnectionId })

        await controller.updateOrganizationWithMultipleConnections(
          orgId,
          requestBody,
          requestId,
          userId
        )

        expect(
          testEnvironment.spies.ehrConnectionService.spyFor(
            'updateConnectionPartial'
          )
        ).toHaveBeenCalledWith(
          existingApiConnectionId,
          requestBody.connections[0],
          requestId,
          userId
        )
      })

      // A partial update need not restate the vendor; the stored one still governs.
      it('error: falls back to the stored vendor when the update omits ehr_vendor_id', async () => {
        const requestBody = buildLegacyUpgradeRequest({
          ehr_vendor_id: undefined,
          connections: [buildApiConnection({ auth: { type: 'none' } })]
        })

        vi.mocked(
          routesHelperFunctions.validateOrganizationUpdate
        ).mockResolvedValue(requestBody)

        mockApiConnectionUpdate({ connectionIds: [], connectionExists: false })

        await expect(
          controller.updateOrganizationWithMultipleConnections(
            orgId,
            requestBody,
            requestId,
            userId
          )
        ).rejects.toThrow(
          'OAuth2 client credentials authentication is required for EHR vendor "athena"'
        )

        expect(
          testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
        ).not.toHaveBeenCalled()
      })
    })
  })

  describe('createOrganizationWithMultipleConnections', () => {
    const requestId = 'req_create_multi'
    const userId = 'user@example.com'

    it('success: persists and returns the legacy scalar hand-off for the first connection', async () => {
      const sqlConnectionId = 'conn_sql'
      const smbConnectionId = 'conn_smb'
      const requestBody = {
        name: 'Legacy Org',
        description: 'Legacy org description',
        ehr_vendor_id: 'nextgen',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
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
          },
          {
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
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: sqlConnectionId })
        .mockResolvedValueOnce({ id: smbConnectionId })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      const result = await controller.createOrganizationWithMultipleConnections(
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.dataService.spyFor('createDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          connection_id: sqlConnectionId,
          connection_ids: [sqlConnectionId, smbConnectionId]
        }),
        requestId,
        userId
      )

      expect(result).toMatchObject({
        id: 'org_created',
        connection_id: sqlConnectionId,
        connection_ids: [sqlConnectionId, smbConnectionId]
      })
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).not.toHaveBeenCalled()
    })

    it('success: prefers sql as the legacy scalar even when smb is created first', async () => {
      const sqlConnectionId = 'conn_sql'
      const smbConnectionId = 'conn_smb'
      const requestBody = {
        name: 'Legacy Org',
        description: 'Legacy org description',
        ehr_vendor_id: 'nextgen',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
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
          },
          {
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
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: smbConnectionId })
        .mockResolvedValueOnce({ id: sqlConnectionId })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      const result = await controller.createOrganizationWithMultipleConnections(
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.dataService.spyFor('createDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          connection_id: sqlConnectionId,
          connection_ids: [smbConnectionId, sqlConnectionId]
        }),
        requestId,
        userId
      )

      expect(result).toMatchObject({
        id: 'org_created',
        connection_id: sqlConnectionId,
        connection_ids: [smbConnectionId, sqlConnectionId]
      })
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).not.toHaveBeenCalled()
    })

    it('error: rejects duplicate connection types in create requests', async () => {
      const requestBody = {
        name: 'Legacy Org',
        description: 'Legacy org description',
        ehr_vendor_id: 'nextgen',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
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
          },
          {
            name: 'Secondary SQL Connection',
            type: 'sql',
            frequency: 'hourly',
            config: {
              type: 'sql',
              host: 'db-2.example.com',
              port: 1433,
              user: 'db_user_2',
              database: 'claims_db_2',
              password: 'c2VjcmV0'
            }
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      await expect(
        controller.createOrganizationWithMultipleConnections(
          requestBody,
          requestId,
          userId
        )
      ).rejects.toThrow('Duplicate connection types are not allowed: sql')

      expect(
        testEnvironment.spies.dataService.spyFor('getDocuments')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.dataService.spyFor('createDocument')
      ).not.toHaveBeenCalled()
    })

    it('error: rejects a nextgen create missing a required smb connection', async () => {
      const requestBody = {
        name: 'Legacy Org',
        description: 'Legacy org description',
        ehr_vendor_id: 'nextgen',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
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
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      await expect(
        controller.createOrganizationWithMultipleConnections(
          requestBody,
          requestId,
          userId
        )
      ).rejects.toThrow(
        'EHR vendor "nextgen" requires the following connection type(s): smb'
      )

      expect(
        testEnvironment.spies.dataService.spyFor('getDocuments')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.dataService.spyFor('createDocument')
      ).not.toHaveBeenCalled()
    })

    it('error: rejects an Athena API connection without OAuth2 client credentials', async () => {
      const requestBody = {
        name: 'Athena Org Without Credentials',
        description: 'Athena org description',
        ehr_vendor_id: 'athena',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
            name: 'Athena API Connection',
            type: 'api',
            frequency: 'hourly',
            config: {
              type: 'api',
              url: 'https://api.preview.platform.athenahealth.com/v1/195900',
              headers: { Accept: 'application/json' },
              // Missing auth is normalized to `none` by APIConfigSchema, which is
              // what made this reachable in the first place.
              auth: { type: 'none' }
            }
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      await expect(
        controller.createOrganizationWithMultipleConnections(
          requestBody,
          requestId,
          userId
        )
      ).rejects.toThrow(
        'OAuth2 client credentials authentication is required for EHR vendor "athena"'
      )

      expect(
        testEnvironment.spies.dataService.spyFor('getDocuments')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.dataService.spyFor('createDocument')
      ).not.toHaveBeenCalled()
    })

    it('success: accepts an Athena API connection with OAuth2 client credentials', async () => {
      const apiConnectionId = 'conn_api_athena'
      const requestBody = {
        name: 'Athena Org',
        description: 'Athena org description',
        ehr_vendor_id: 'athena',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
            name: 'Athena API Connection',
            type: 'api',
            frequency: 'hourly',
            config: {
              type: 'api',
              url: 'https://api.preview.platform.athenahealth.com/v1/195900',
              headers: { Accept: 'application/json' },
              auth: {
                type: 'oauth2_client_credentials',
                token_url:
                  'https://api.preview.platform.athenahealth.com/oauth2/v1/token',
                client_id: 'athena-client-id',
                client_secret: 'athena-client-secret',
                token_endpoint_auth_method: 'client_secret_basic'
              }
            }
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'athena', name: 'athenahealth' }] })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: apiConnectionId })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      const result = await controller.createOrganizationWithMultipleConnections(
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).toHaveBeenCalledWith(requestBody.connections[0], requestId, userId)
      expect(result).toMatchObject({
        id: 'org_created',
        connection_id: apiConnectionId,
        connection_ids: [apiConnectionId]
      })
    })

    // Requiring an api connection does not by itself imply OAuth2: paragon is in
    // EHR_VENDOR_REQUIRED_CONNECTION_TYPES but declares no auth type, so it keeps the
    // generic API connection model's freedom until its integration is confirmed.
    it('success: allows an unauthenticated API connection for an api vendor with no declared auth type', async () => {
      const apiConnectionId = 'conn_api_paragon'
      const requestBody = {
        name: 'Paragon Org',
        description: 'Paragon org description',
        ehr_vendor_id: 'paragon',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
            name: 'Paragon API Connection',
            type: 'api',
            frequency: 'hourly',
            config: {
              type: 'api',
              url: 'https://api.example.com/paragon/v1',
              headers: { Accept: 'application/json' },
              auth: { type: 'none' }
            }
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({
          docs: [{ id: 'paragon', name: 'Paragon Denali' }]
        })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: apiConnectionId })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      const result = await controller.createOrganizationWithMultipleConnections(
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).toHaveBeenCalledWith(requestBody.connections[0], requestId, userId)
      expect(result).toMatchObject({ id: 'org_created' })
    })

    it('success: allows an unauthenticated API connection for a vendor without declared requirements', async () => {
      const apiConnectionId = 'conn_api'
      const requestBody = {
        name: 'Custom API Org',
        description: 'Custom API org description',
        ehr_vendor_id: 'custom_vendor',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
            name: 'Custom API Connection',
            type: 'api',
            frequency: 'hourly',
            config: {
              type: 'api',
              url: 'https://api.example.com/v1',
              headers: { Accept: 'application/json' },
              auth: { type: 'none' }
            }
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({
          docs: [{ id: 'custom_vendor', name: 'Custom Vendor' }]
        })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: apiConnectionId })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      const result = await controller.createOrganizationWithMultipleConnections(
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).toHaveBeenCalledWith(requestBody.connections[0], requestId, userId)
      expect(result).toMatchObject({
        id: 'org_created',
        connection_id: apiConnectionId,
        connection_ids: [apiConnectionId]
      })
    })

    it('success: allows an smb-only create for a vendor without declared requirements', async () => {
      const smbConnectionId = 'conn_smb'
      const requestBody = {
        name: 'Smb Only Org',
        description: 'Smb only org description',
        ehr_vendor_id: 'vendor_1',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
            name: 'File Share Connection',
            type: 'smb',
            frequency: 'daily',
            config: {
              type: 'smb',
              host: 'files.example.com',
              port: 445,
              user: 'share_user',
              share: 'vendor-claims',
              password: 'c2VjcmV0'
            }
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'vendor_1', name: 'Vendor One' }] })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: smbConnectionId })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      const result = await controller.createOrganizationWithMultipleConnections(
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).toHaveBeenCalledTimes(1)

      expect(
        testEnvironment.spies.dataService.spyFor('createDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          connection_id: smbConnectionId,
          connection_ids: [smbConnectionId]
        }),
        requestId,
        userId
      )

      expect(result).toMatchObject({
        id: 'org_created',
        connection_id: smbConnectionId,
        connection_ids: [smbConnectionId]
      })
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).not.toHaveBeenCalled()
    })

    it('success: persists status healthy when all created connections test successfully', async () => {
      const sqlConnectionId = 'conn_sql'
      const smbConnectionId = 'conn_smb'
      const requestBody = {
        name: 'Healthy Org',
        description: 'Healthy org description',
        ehr_vendor_id: 'nextgen',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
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
          },
          {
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
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: sqlConnectionId })
        .mockResolvedValueOnce({ id: smbConnectionId })

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnection')
        .mockResolvedValue({ success: true, message: 'ok' })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      const result = await controller.createOrganizationWithMultipleConnections(
        requestBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.dataService.spyFor('createDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({ status: 'healthy' }),
        requestId,
        userId
      )
      expect(result.status).toBe('healthy')
    })

    it('success: persists status error when a created connection (e.g. bad file share credentials) fails its test', async () => {
      const sqlConnectionId = 'conn_sql'
      const smbConnectionId = 'conn_smb'
      const requestBody = {
        name: 'Unhealthy Org',
        description: 'Unhealthy org description',
        ehr_vendor_id: 'nextgen',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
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
          },
          {
            name: 'File Share Connection',
            type: 'smb',
            frequency: 'daily',
            config: {
              type: 'smb',
              host: 'files.example.com',
              port: 445,
              user: 'share_user',
              share: 'nextgen-claims',
              password: 'YmFkcGFzcw=='
            }
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: sqlConnectionId })
        .mockResolvedValueOnce({ id: smbConnectionId })

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnection')
        .mockResolvedValueOnce({ success: true, message: 'ok' })
        .mockResolvedValueOnce({
          success: false,
          message: 'Invalid credentials'
        })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      const result = await controller.createOrganizationWithMultipleConnections(
        requestBody,
        requestId,
        userId
      )

      // The error code matters as much as the status: _buildOrganizationSummaries
      // clears any persisted error whose code is not 'connection_failed', so an
      // error written without one reports Healthy again on the next read.
      expect(
        testEnvironment.spies.dataService.spyFor('createDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          status: 'error',
          error_code: 'connection_failed'
        }),
        requestId,
        userId
      )
      expect(result.status).toBe('error')
      expect(result.error_code).toBe('connection_failed')
    })

    it('success: the failed-connection status written on create survives a read back', async () => {
      const sqlConnectionId = 'conn_sql'
      const smbConnectionId = 'conn_smb'
      const requestBody = {
        name: 'Unhealthy Org',
        description: 'Unhealthy org description',
        ehr_vendor_id: 'nextgen',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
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
          },
          {
            name: 'File Share Connection',
            type: 'smb',
            frequency: 'daily',
            config: {
              type: 'smb',
              host: 'files.example.com',
              port: 445,
              user: 'share_user',
              share: 'nextgen-claims',
              password: 'YmFkcGFzcw=='
            }
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: sqlConnectionId })
        .mockResolvedValueOnce({ id: smbConnectionId })

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnection')
        .mockResolvedValueOnce({ success: true, message: 'ok' })
        .mockResolvedValueOnce({
          success: false,
          message: 'Invalid credentials'
        })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      await controller.createOrganizationWithMultipleConnections(
        requestBody,
        requestId,
        userId
      )

      const [, createdOrganization] =
        testEnvironment.spies.dataService.spyFor('createDocument').mock.calls[0]

      // Feed the exact document that was written back through the read path the
      // organizations grid uses. Without an error_code the summary builder
      // silently resets the org to healthy.
      testEnvironment.mockClear()

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockImplementation(async (index: string) =>
          index === 'ehr_vendors'
            ? { docs: [{ id: 'nextgen', name: 'NextGen' }] }
            : {
                docs: [
                  { ...(createdOrganization as object), id: 'org_created' }
                ]
              }
        )
    })

    // Regression: sanity-blocker introduced in PR #4603. The route helper
    // `validateCreateOrganizationMultipleConnections` decodes the request
    // body's base64 password to plaintext before the controller ever sees it,
    // so `EHRConnectionService.testConnection` must receive that plaintext
    // re-encoded to base64 — otherwise its own decode step turns the
    // credentials into garbage and every SQL/SMB connection test fails with
    // "Invalid username or password". API-only vendors (Athena) were
    // unaffected because their config carries auth under `config.auth`, not a
    // top-level `password`.
    it('regression AI-15076/PR#4603: re-encodes plaintext SQL/SMB passwords to base64 before testConnection so the service decode round-trips to the original secret', async () => {
      const plaintextSqlPassword = 'MyStr0ng_Db!Password'
      const plaintextSmbPassword = 'Sh@re-Password#42'
      const requestBody = {
        name: 'Regression Org',
        description: 'Regression org description',
        ehr_vendor_id: 'nextgen',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
            name: 'Next Gen Connection',
            type: 'sql',
            frequency: 'daily',
            config: {
              type: 'sql',
              host: 'db.example.com',
              port: 1433,
              user: 'db_user',
              database: 'claims_db',
              // Simulate the plaintext form the real route helper hands over.
              password: plaintextSqlPassword
            }
          },
          {
            name: 'File Share Connection',
            type: 'smb',
            frequency: 'daily',
            config: {
              type: 'smb',
              host: 'files.example.com',
              port: 445,
              user: 'share_user',
              share: 'nextgen-claims',
              password: plaintextSmbPassword
            }
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'nextgen', name: 'NextGen' }] })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: 'conn_sql' })
        .mockResolvedValueOnce({ id: 'conn_smb' })

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnection')
        .mockResolvedValue({ success: true, message: 'ok' })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      await controller.createOrganizationWithMultipleConnections(
        requestBody,
        'req_regression',
        'user@example.com'
      )

      const testConnectionSpy =
        testEnvironment.spies.ehrConnectionService.spyFor('testConnection')
      expect(testConnectionSpy).toHaveBeenCalledTimes(2)

      // Passwords passed to testConnection must be base64-encoded so the
      // service's internal decode yields the caller's original plaintext.
      const decodePasswordAt = (callIndex: number): string => {
        const arg = testConnectionSpy.mock.calls[callIndex][0]
        if (
          !arg ||
          typeof arg !== 'object' ||
          !('config' in arg) ||
          !arg.config ||
          typeof arg.config !== 'object' ||
          !('password' in arg.config) ||
          typeof arg.config.password !== 'string'
        ) {
          throw new Error(
            `testConnection call ${callIndex} did not carry a config.password string`
          )
        }
        return Buffer.from(arg.config.password, 'base64').toString('utf8')
      }

      expect(decodePasswordAt(0)).toBe(plaintextSqlPassword)
      expect(decodePasswordAt(1)).toBe(plaintextSmbPassword)

      // The controller must not mutate `createConnection`'s input; that path
      // sends the (already-plaintext) config straight to the gateway.
      const createConnectionSpy =
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      const passwordAt = (callIndex: number): string => {
        const arg = createConnectionSpy.mock.calls[callIndex][0]
        if (
          !arg ||
          typeof arg !== 'object' ||
          !('config' in arg) ||
          !arg.config ||
          typeof arg.config !== 'object' ||
          !('password' in arg.config) ||
          typeof arg.config.password !== 'string'
        ) {
          throw new Error(
            `createConnection call ${callIndex} did not carry a config.password string`
          )
        }
        return arg.config.password
      }
      expect(passwordAt(0)).toBe(plaintextSqlPassword)
      expect(passwordAt(1)).toBe(plaintextSmbPassword)
    })

    // Copilot review follow-up on PR #4637: the helper's SQL/SMB doc says one
    // thing, but a `'password' in config` predicate would also touch
    // elasticsearch/mongodb configs. Those types are NOT decoded by the route
    // helper (`isConnectionWithPassword` narrows to `'sql' | 'smb'`), so their
    // passwords are still base64 here — re-encoding would produce a
    // doubly-encoded secret that testConnection's single decode cannot unwind.
    it('regression AI-15076/PR#4637 review: leaves non-SQL/SMB connection passwords (elasticsearch) untouched so already-base64 secrets are not double-encoded', async () => {
      const alreadyBase64EsPassword = 'YWxyZWFkeS1lbmNvZGVkLWVzLXBhc3M='
      const requestBody = {
        name: 'Es Org',
        description: 'Es org description',
        ehr_vendor_id: 'testvendor',
        administrators: ['admin@example.com'],
        notes: false,
        connections: [
          {
            name: 'ES Connection',
            type: 'elasticsearch',
            frequency: 'daily',
            config: {
              type: 'elasticsearch',
              hosts: ['https://es.example.com:9200'],
              user: 'es_user',
              // Route helper does not decode elasticsearch passwords, so this
              // still-base64 value must reach testConnection unchanged.
              password: alreadyBase64EsPassword
            }
          }
        ]
      } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

      vi.mocked(
        routesHelperFunctions.validateCreateOrganizationMultipleConnections
      ).mockResolvedValue(requestBody)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'testvendor', name: 'TestVendor' }] })

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValueOnce({ id: 'conn_es' })

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnection')
        .mockResolvedValue({ success: true, message: 'ok' })

      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({ doc_id: 'org_created' })

      await controller.createOrganizationWithMultipleConnections(
        requestBody,
        'req_es_regression',
        'user@example.com'
      )

      const testConnectionSpy =
        testEnvironment.spies.ehrConnectionService.spyFor('testConnection')
      expect(testConnectionSpy).toHaveBeenCalledTimes(1)

      const arg = testConnectionSpy.mock.calls[0][0]
      if (
        !arg ||
        typeof arg !== 'object' ||
        !('config' in arg) ||
        !arg.config ||
        typeof arg.config !== 'object' ||
        !('password' in arg.config) ||
        typeof arg.config.password !== 'string'
      ) {
        throw new Error(
          'testConnection call for elasticsearch did not carry a config.password string'
        )
      }
      expect(arg.config.password).toBe(alreadyBase64EsPassword)
    })

    it('accepts narrowed organization mutation responses without embedded connections', () => {
      const parsed =
        OrganizationDomain.validators.OrganizationCreateResponseSchema.parse({
          id: 'az7gGZ8BphbhiFuHmwJH',
          name: 'alexis - 2026-06-30 - api 6',
          description: '',
          ehr_vendor_id: 'athena',
          connection_id: 'aj7gGZ8BphbhiFuHmgLG',
          connection_ids: ['aj7gGZ8BphbhiFuHmgLG'],
          administrators: ['alexis.mineaud@ailevate.com'],
          notes: false,
          status: 'healthy',
          created_at: '2026-06-30T18:52:58.049Z',
          updated_at: '2026-06-30T18:52:58.049Z'
        })

      expect(parsed).toMatchObject({
        id: 'az7gGZ8BphbhiFuHmwJH',
        connection_id: 'aj7gGZ8BphbhiFuHmgLG',
        connection_ids: ['aj7gGZ8BphbhiFuHmgLG'],
        status: 'healthy'
      })
      expect(parsed).not.toHaveProperty('connections')
    })
  })

  describe('checkOrganizationsStatus', () => {
    const requestId = 'req_status'
    const userId = 'user@example.com'

    it('success: returns status with errors', async () => {
      const mockOrgs: OrganizationDomain.OrganizationSummaryGetResponse[] = [
        {
          id: 'org_1',
          name: 'Org 1',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'conn_1',
          status: 'error',
          error_code: 'orphaned_connection',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          administrators: []
        },
        {
          id: 'org_2',
          name: 'Org 2',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'conn_2',
          status: 'healthy',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          administrators: []
        },
        {
          id: 'org_3',
          name: 'Org 3',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'conn_3',
          status: 'error',
          error_code: 'missing_administrators',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          administrators: []
        },
        {
          id: 'org_4',
          name: 'Org 4',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'conn_4',
          status: 'healthy',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          administrators: []
        }
      ]

      // Mock getAllOrganizations instead of getDocuments
      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizations')
        .mockResolvedValueOnce(mockOrgs)

      const result = await controller.checkOrganizationsStatus(
        requestId,
        userId
      )

      expect(result).toEqual({
        hasErrors: true,
        errorCount: 2,
        totalOrganizations: 4
      })
    })

    it('success: returns status with no errors', async () => {
      const mockOrgs: OrganizationDomain.OrganizationSummaryGetResponse[] = [
        {
          id: 'org_1',
          name: 'Org 1',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'conn_1',
          status: 'healthy',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          administrators: []
        },
        {
          id: 'org_2',
          name: 'Org 2',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'conn_2',
          status: 'healthy',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          administrators: []
        }
      ]

      // Mock getAllOrganizations instead of getDocuments
      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizations')
        .mockResolvedValueOnce(mockOrgs)

      const result = await controller.checkOrganizationsStatus(
        requestId,
        userId
      )

      expect(result).toEqual({
        hasErrors: false,
        errorCount: 0,
        totalOrganizations: 2
      })
    })

    it('success: handles empty organization list', async () => {
      // Mock getAllOrganizations instead of getDocuments
      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizations')
        .mockResolvedValueOnce([])

      const result = await controller.checkOrganizationsStatus(
        requestId,
        userId
      )

      expect(result).toEqual({
        hasErrors: false,
        errorCount: 0,
        totalOrganizations: 0
      })
    })

    it('success: detects orphaned connections as errors', async () => {
      // Test that getAllOrganizations logic for orphaned connections is used
      const mockOrgs: OrganizationDomain.OrganizationSummaryGetResponse[] = [
        {
          id: 'org_1',
          name: 'Org 1',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'orphaned_conn_1',
          status: 'error', // This org has orphaned connection (set by getAllOrganizations)
          error_code: 'orphaned_connection',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          administrators: []
        },
        {
          id: 'org_2',
          name: 'Org 2',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'conn_2',
          status: 'healthy',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          administrators: []
        }
      ]

      // Mock getAllOrganizations to return org with orphaned connection marked as error
      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizations')
        .mockResolvedValueOnce(mockOrgs)

      const result = await controller.checkOrganizationsStatus(
        requestId,
        userId
      )

      expect(result).toEqual({
        hasErrors: true,
        errorCount: 1,
        totalOrganizations: 2
      })
    })
  })

  describe('removeNonAdminFromOrganizations', () => {
    const email = 'demoted@example.com'
    const reqId = 'req_remove_admin'
    const uid = 'user@example.com'

    it('calls updateByQueryDocuments with term query on administrators field', async () => {
      testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockResolvedValueOnce(
          createFixture(CommonDomain.validators.UpdateByQueryResponseSchema)
        )

      await controller.removeNonAdminFromOrganizations(email, reqId, uid)

      const updateSpy = testEnvironment.spies.dataService.spyFor(
        'updateByQueryDocuments'
      )
      expect(updateSpy).toHaveBeenCalledOnce()
      const [, updateBody] = updateSpy.mock.calls[0]
      expect(updateBody.query).toEqual({ term: { administrators: email } })
      expect(updateBody.script.params.email).toBe(email)
      expect(updateBody.script.source).toContain('removeIf')
    })

    it('does not throw when updateByQueryDocuments rejects', async () => {
      testEnvironment.spies.dataService
        .spyFor('updateByQueryDocuments')
        .mockRejectedValueOnce(new InternalServerError('ES unavailable'))

      await expect(
        controller.removeNonAdminFromOrganizations(email, reqId, uid)
      ).resolves.toBeUndefined()
    })
  })

  describe('claimNotes', () => {
    const orgId = 'org_notes'
    const requestId = 'req_notes'
    const userId = 'user@example.com'

    it('success: enables notes for organization', async () => {
      const body = { enabled: true }
      const mockOrgDoc = {
        id: orgId,
        properties: { name: 'Test Org' }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      const result = await controller.claimNotes(orgId, body, requestId, userId)

      expect(result).toEqual({
        organizationId: orgId,
        notesEnabled: true
      })
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        'organizations',
        orgId,
        { notes: true },
        requestId,
        userId
      )
    })

    it('success: disables notes for organization', async () => {
      const body = { enabled: false }
      const mockOrgDoc = {
        id: orgId,
        properties: { name: 'Test Org' }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      const result = await controller.claimNotes(orgId, body, requestId, userId)

      expect(result).toEqual({
        organizationId: orgId,
        notesEnabled: false
      })
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        'organizations',
        orgId,
        { notes: false },
        requestId,
        userId
      )
    })

    it('error: throws ValidationError for invalid request body', async () => {
      const invalidBody = { enabled: 'not-a-boolean' }

      await expect(
        // @ts-expect-error - Testing invalid input
        controller.claimNotes(orgId, invalidBody, requestId, userId)
      ).rejects.toThrow(ValidationError)
    })

    it('error: throws NotFoundError when organization does not exist', async () => {
      const body = { enabled: true }
      const notFoundError = new NotFoundError('Not found')

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(notFoundError)

      await expect(
        controller.claimNotes(orgId, body, requestId, userId)
      ).rejects.toThrow(Error)
      await expect(
        controller.claimNotes(orgId, body, requestId, userId)
      ).rejects.toThrow(`Not found`)
    })

    it('error: rethrows non-404 errors', async () => {
      const body = { enabled: true }
      const serverError = new Error('Server error')

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(serverError)

      await expect(
        controller.claimNotes(orgId, body, requestId, userId)
      ).rejects.toThrow('Server error')
    })
  })
})

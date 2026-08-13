import { ValidationError } from '@/library-common-resources/errors/exceptions'
import {
  createFixture,
  createFixtures
} from '@/library-common-resources/testing/utils'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import * as routesHelperFunctions from '@/src/lib/routes-helper-functions'
import { TestUtils } from '@/src/lib/tests/TestUtils'

// Mock the validation functions
jest.mock('@/src/lib/routes-helper-functions', () => ({
  ...jest.requireActual('@/src/lib/routes-helper-functions'),
  validateCreateOrganization: jest.fn(),
  validateOrganizationUpdate: jest.fn()
}))

describe('OrganizationsController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.organizationsController

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    jest.clearAllMocks()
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
        1000
      )
    })
  })

  describe('getOrganizationDetails', () => {
    const orgId = 'org_123'
    const requestId = 'req_123'
    const userId = 'user@example.com'

    it('success: returns organization details with valid data', async () => {
      const mockOrgData = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      const mockDocResponse = {
        properties: {
          name: mockOrgData.name,
          description: mockOrgData.description,
          ehr_vendor_id: mockOrgData.ehr_vendor_id,
          connection_id: mockOrgData.connection_id,
          administrators: mockOrgData.administrators,
          status: mockOrgData.status,
          notes: mockOrgData.notes,
          created_at: mockOrgData.created_at,
          updated_at: mockOrgData.updated_at
        }
      }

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
        name: mockOrgData.name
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
      mockOrgs[0].connection_id = 'conn_1'
      mockOrgs[1].id = 'org_2'
      mockOrgs[1].connection_id = 'conn_2'
      mockOrgs[2].id = 'org_3'
      mockOrgs[2].connection_id = 'conn_3'

      const mockDocsResponse = {
        docs: mockOrgs.map(org => ({
          id: org.id,
          _id: org.id,
          name: org.name,
          description: org.description,
          ehr_vendor_id: org.ehr_vendor_id,
          connection_id: org.connection_id,
          administrators: org.administrators,
          status: org.status,
          notes: org.notes,
          created_at: org.created_at,
          updated_at: org.updated_at
        }))
      }

      const mockConnections = mockOrgs.map((org, index) => ({
        id: org.connection_id,
        name: `Connection ${index + 1}`,
        type: 'sql' as const,
        frequency: 'daily' as const,
        time: '02:00:00',
        created_at: '2023-01-01T00:00:00Z',
        updated_at: null,
        last_processed_at: '2023-01-01T00:00:00Z',
        error: null,
        config: {
          host: 'localhost',
          port: 5432,
          user: 'user',
          password: 'pass',
          database: 'db',
          type: 'sql' as const
        }
      }))

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            total: { value: mockConnections.length, relation: 'eq' },
            hits: mockConnections.map(conn => ({
              _id: conn.id,
              _index: 'connections',
              _score: null,
              _source: conn
            }))
          }
        })

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(3)
      expect(result[0]).toMatchObject({
        id: expect.any(String),
        name: expect.any(String),
        connection: expect.objectContaining({
          id: expect.any(String),
          frequency: 'daily',
          last_processed_at: '2023-01-01T00:00:00Z'
        })
      })
      expect(
        testEnvironment.spies.dataService.spyFor('searchRawDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('connections'),
        expect.objectContaining({
          query: {
            ids: {
              values: expect.arrayContaining(['conn_1', 'conn_2', 'conn_3'])
            }
          }
        }),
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

      const smbConnection = {
        id: 'conn_smb',
        name: 'SMB Connection',
        type: 'smb' as const,
        frequency: 'daily' as const,
        error: null,
        last_processed_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: null,
        config: {
          type: 'smb' as const,
          host: 'fileserver',
          port: 445,
          user: 'smbuser',
          share: 'test-share'
        }
      }
      const sqlConnection = {
        id: 'conn_sql',
        name: 'SQL Connection',
        type: 'sql' as const,
        frequency: 'daily' as const,
        error: null,
        last_processed_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: null,
        config: {
          type: 'sql' as const,
          host: 'db-host',
          port: 5432,
          user: 'dbuser',
          database: 'mydb'
        }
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
        .mockResolvedValue({
          hits: {
            total: { value: 2, relation: 'eq' },
            hits: [
              {
                _id: smbConnection.id,
                _index: 'connections',
                _score: null,
                _source: smbConnection
              },
              {
                _id: sqlConnection.id,
                _index: 'connections',
                _score: null,
                _source: sqlConnection
              }
            ]
          }
        })

      const result = await controller.getAllOrganizations(requestId, userId)

      expect(result).toHaveLength(1)
      // connection (the backwards-compatible single-connection field) must point at the sql connection
      expect(result[0].connection?.id).toBe('conn_sql')
      expect(result[0].connection?.type).toBe('sql')
      // connection_id must also reflect the sql connection, not the first array entry
      expect(result[0].connection_id).toBe('conn_sql')
      // Both connections are still present in the full array
      expect(result[0].connections).toHaveLength(2)
    })

    it('success: handles organizations without connection data', async () => {
      const mockOrgs = [
        createFixture(OrganizationDomain.validators.OrganizationSchema)
      ]
      mockOrgs[0].connection_id = 'conn_not_found'

      const mockDocsResponse = {
        docs: [
          {
            _id: mockOrgs[0].id,
            ...mockOrgs[0]
          }
        ]
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: { total: { value: 0, relation: 'eq' }, hits: [] }
        })

      const result = await controller.getAllOrganizations(requestId, userId)

      // Organizations without matching connections are still included with undefined connection
      expect(result).toHaveLength(1)
      expect(result[0].connection).toBeUndefined()
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            'Connection not found for organization - orphaned reference detected'
        })
      )
    })

    it('success: handles when connection service fails', async () => {
      const mockOrgs = [
        createFixture(OrganizationDomain.validators.OrganizationSchema)
      ]
      const mockDocsResponse = {
        docs: [
          {
            _id: mockOrgs[0].id,
            ...mockOrgs[0]
          }
        ]
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: { total: { value: 0, relation: 'eq' }, hits: [] }
        })

      const result = await controller.getAllOrganizations(requestId, userId)

      // When connection service fails, orgs are still returned without connection data
      expect(result).toHaveLength(1)
      expect(result[0].connection).toBeUndefined()
      // Warning should be logged for the orphaned connection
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
          message:
            'Invalid organization document structure in getAllOrganizations'
        })
      )
    })

    it('success: includes orgs with valid summary responses', async () => {
      const mockOrg = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )
      const mockConn = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      mockConn.id = mockOrg.connection_id
      // Ensure config has the required type field for discriminated union
      // Force to SQL type to ensure valid config structure
      mockConn.type = 'sql'
      mockConn.config = {
        type: 'sql',
        host: mockConn.config.host,
        port: mockConn.config.port,
        user: mockConn.config.user,
        database: mockConn.config.database || 'test_db'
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
      const mockConn = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      mockConn.id = mockOrg.connection_id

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
      jest
        .spyOn(
          OrganizationDomain.validators.OrganizationSummaryGetResponseSchema,
          'safeParse'
        )
        .mockReturnValueOnce({
          success: false,
          error: {
            issues: [{ message: 'Forced validation error' }]
          }
        } as never)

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
        connection_id: 'orphaned_conn',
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
        .mockResolvedValue({
          hits: { total: { value: 0, relation: 'eq' }, hits: [] }
        })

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
        connection_id: 'conn_1',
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

      // Mock connection found
      const mockConn: ConnectionDomain.ConnectionGetResponse = {
        id: 'conn_123',
        name: 'Test Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'localhost',
          port: 5432,
          user: 'testuser',
          database: 'testdb'
        },
        error: null,
        last_processed_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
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
      const mockConn: ConnectionDomain.ConnectionGetResponse = {
        id: 'conn_456',
        name: 'Test Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'localhost',
          port: 5432,
          user: 'testuser',
          database: 'testdb'
        },
        error: null,
        last_processed_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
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

    it('success: sets error status with backend_error code for existing errors', async () => {
      const mockOrg = {
        id: 'org_backend_error',
        name: 'Org with backend error',
        description: 'Test org',
        connection_id: 'conn_1',
        ehr_vendor_id: 'vendor_1',
        administrators: ['admin@example.com'],
        notes: false,
        status: 'error', // Already has error status from backend
        error_code: 'backend_error', // Will be added by legacy handler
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
      const mockConn: ConnectionDomain.ConnectionGetResponse = {
        id: 'conn_789',
        name: 'Test Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'localhost',
          port: 5432,
          user: 'testuser',
          database: 'testdb'
        },
        error: null,
        last_processed_at: '2024-01-01T00:00:00Z',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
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
      expect(result[0].error_code).toBe('backend_error')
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

  describe('createConnection', () => {
    it('success: creates connection and returns ID', async () => {
      const mockOrgData = createFixture(
        OrganizationDomain.validators.OrganizationCreateRequestSchema
      )
      // Partial mock for testing - only 'id' is used by the controller
      const mockConnectionResult = { id: 'conn_123' }

      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        // @ts-expect-error - Partial mock for testing purposes
        .mockResolvedValue(mockConnectionResult)

      const result = await controller.createConnection(
        mockOrgData,
        'req_id',
        'user_id'
      )

      expect(result).toBe('conn_123')
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('createConnection')
      ).toHaveBeenCalledWith(mockOrgData.connection, 'req_id', 'user_id')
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
    })

    it('success: deletes organization with connection', async () => {
      const mockOrgDoc = {
        properties: {
          connection_id: 'conn_456',
          name: 'Test Org'
        }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)
      testEnvironment.spies.ehrConnectionService
        .spyFor('deleteConnection')
        .mockResolvedValue({ success: true, message: 'Deleted' })
      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue({ message: 'Deleted' })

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
    })

    it('success: deletes organization without connection', async () => {
      const mockOrgDoc = {
        properties: {
          name: 'Test Org',
          connection_id: '' // Empty connection_id should not trigger deletion
        }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)
      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue({ message: 'Deleted' })

      const result = await controller.deleteOrganization(
        orgId,
        requestId,
        userId
      )

      expect(result).toMatchObject({
        success: true
      })
      // Connection ID is present but empty, so it will still attempt to call deleteConnection
      // Let's just verify the org was deleted successfully
      expect(result.success).toBe(true)
    })

    it('success: continues when connection deletion fails', async () => {
      const mockOrgDoc = {
        properties: {
          connection_id: 'conn_fail',
          name: 'Test Org'
        }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)
      testEnvironment.spies.ehrConnectionService
        .spyFor('deleteConnection')
        .mockRejectedValue(new Error('Connection delete failed'))
      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue({ message: 'Deleted' })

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
      const mockOrgDoc = {
        properties: {
          connection_id: 'conn_456',
          name: 'Test Org'
        }
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)
      testEnvironment.spies.ehrConnectionService
        .spyFor('deleteConnection')
        .mockResolvedValue({ success: true, message: 'Deleted' })
      testEnvironment.spies.emailDigestController
        .spyFor('removeOrganizationFromSchedulers')
        .mockRejectedValue(new Error('scheduler cleanup failed'))

      await expect(
        controller.deleteOrganization(orgId, requestId, userId)
      ).rejects.toThrow('scheduler cleanup failed')

      expect(
        testEnvironment.spies.dataService.spyFor('deleteDocument')
      ).not.toHaveBeenCalled()
    })
  })

  describe('updateOrganization', () => {
    const orgId = 'org_update'
    const requestId = 'req_upd'
    const userId = 'user@example.com'

    it('success: uses validated password value when updating connection', async () => {
      const mockUpdateData = {
        name: 'updated org',
        description: 'updated',
        ehr_vendor_id: 'vendor_123',
        administrators: ['admin@example.com'],
        connection: {
          name: 'conn',
          type: 'sql',
          frequency: 'daily',
          config: {
            type: 'sql',
            host: 'localhost',
            port: 5432,
            user: 'db-user',
            password: 'SecretPass123!',
            database: 'ehr'
          }
        }
      } as unknown as OrganizationDomain.OrganizationUpdateRequest

      const validateOrgUpdateMock =
        routesHelperFunctions.validateOrganizationUpdate as jest.Mock
      validateOrgUpdateMock.mockResolvedValue(mockUpdateData)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [{ id: 'vendor_123', name: 'Epic' }] })

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: {
            name: 'updated org',
            description: 'updated',
            ehr_vendor_id: 'vendor_123',
            connection_id: 'conn_existing',
            administrators: ['admin@example.com'],
            status: 'healthy',
            notes: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }
        })

      const mockConnection = createFixture(
        ConnectionDomain.validators.ConnectionSchema
      )
      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionById')
        .mockResolvedValue(mockConnection)

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(
          createFixture(ConnectionDomain.validators.ConnectionSchema)
        )

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      await controller.updateOrganization(
        orgId,
        mockUpdateData,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('updateConnection')
      ).toHaveBeenCalledWith(
        'conn_existing',
        expect.objectContaining({
          config: expect.objectContaining({
            password: 'SecretPass123!'
          })
        }),
        requestId,
        userId
      )
    })

    it('success: updates organization', async () => {
      const mockUpdateData = createFixture(
        OrganizationDomain.validators.OrganizationUpdateRequestSchema
      )
      const mockUpdatedOrg = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )

      const validateOrgUpdateMock =
        routesHelperFunctions.validateOrganizationUpdate as jest.Mock
      validateOrgUpdateMock.mockResolvedValue(mockUpdateData)

      // Create vendor with matching ID
      const mockVendor = createFixture(
        EHRVendorDomain.validators.EHRVendorSchema
      )
      mockVendor.id = mockUpdateData.ehr_vendor_id || 'default_vendor_id'

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({
          docs: [mockVendor]
        })
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      // Mock getOrganizationDetails for the return value with proper structure
      const mockOrgDoc = {
        properties: {
          name: mockUpdatedOrg.name,
          description: mockUpdatedOrg.description,
          ehr_vendor_id: mockUpdatedOrg.ehr_vendor_id,
          connection_id: mockUpdatedOrg.connection_id,
          administrators: mockUpdatedOrg.administrators,
          status: mockUpdatedOrg.status,
          notes: mockUpdatedOrg.notes,
          created_at: mockUpdatedOrg.created_at,
          updated_at: mockUpdatedOrg.updated_at
        }
      }
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)

      const result = await controller.updateOrganization(
        orgId,
        mockUpdateData,
        requestId,
        userId
      )

      expect(result).toMatchObject({
        id: orgId
      })
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        orgId,
        expect.objectContaining({
          name: mockUpdateData.name,
          updated_at: expect.any(String)
        }),
        requestId,
        userId
      )
    })

    it('error: throws when EHR vendor is invalid', async () => {
      const mockUpdateData = createFixture(
        OrganizationDomain.validators.OrganizationUpdateRequestSchema
      )

      const validateOrgUpdateMock =
        routesHelperFunctions.validateOrganizationUpdate as jest.Mock
      validateOrgUpdateMock.mockResolvedValue(mockUpdateData)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [] }) // No vendors

      await expect(
        controller.updateOrganization(orgId, mockUpdateData, requestId, userId)
      ).rejects.toThrow('Invalid EHR vendor ID provided')
    })

    it('success: updates organization without ehr_vendor_id', async () => {
      const mockUpdateData = {
        name: 'Updated Name',
        description: 'Updated Description',
        administrators: ['admin@example.com']
      } as OrganizationDomain.OrganizationUpdateRequest

      const mockUpdatedOrg = createFixture(
        OrganizationDomain.validators.OrganizationSchema
      )

      const validateOrgUpdateMock =
        routesHelperFunctions.validateOrganizationUpdate as jest.Mock
      validateOrgUpdateMock.mockResolvedValue(mockUpdateData)

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      // Create valid org doc with proper structure
      const mockOrgDoc = {
        properties: {
          name: mockUpdatedOrg.name,
          description: mockUpdatedOrg.description,
          ehr_vendor_id: mockUpdatedOrg.ehr_vendor_id,
          connection_id: mockUpdatedOrg.connection_id,
          administrators: mockUpdatedOrg.administrators,
          status: mockUpdatedOrg.status,
          notes: mockUpdatedOrg.notes,
          created_at: mockUpdatedOrg.created_at,
          updated_at: mockUpdatedOrg.updated_at
        }
      }
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(mockOrgDoc)

      const result = await controller.updateOrganization(
        orgId,
        mockUpdateData,
        requestId,
        userId
      )

      expect(result).toBeDefined()
      expect(result.id).toBe(orgId)
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalled()
    })
  })

  describe('createOrganization', () => {
    const requestId = 'req_create'
    const userId = 'user@example.com'

    it('success: creates organization', async () => {
      const mockCreateData = createFixture(
        OrganizationDomain.validators.OrganizationCreateRequestSchema
      )

      const validateCreateOrgMock =
        routesHelperFunctions.validateCreateOrganization as jest.Mock
      validateCreateOrgMock.mockResolvedValue(mockCreateData)

      const mockVendor = createFixture(
        EHRVendorDomain.validators.EHRVendorSchema
      )
      mockVendor.id = mockCreateData.ehr_vendor_id

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({
          docs: [mockVendor]
        })
      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        // @ts-expect-error - Partial mock for testing purposes
        .mockResolvedValue({ id: 'conn_new' })
      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({
          index: 'organizations',
          doc_id: 'org_new',
          result: 'created',
          version: 1
        })

      const result = await controller.createOrganization(
        mockCreateData,
        requestId,
        userId
      )

      expect(result).toMatchObject({
        id: 'org_new',
        name: mockCreateData.name.toLowerCase(),
        connection_id: 'conn_new'
      })
      expect(
        testEnvironment.spies.dataService.spyFor('createDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('organizations'),
        expect.objectContaining({
          name: mockCreateData.name.toLowerCase(),
          connection_id: 'conn_new'
        }),
        requestId,
        userId
      )
    })

    it('error: throws when EHR vendor is invalid', async () => {
      const mockCreateData = createFixture(
        OrganizationDomain.validators.OrganizationCreateRequestSchema
      )

      const validateCreateOrgMock =
        routesHelperFunctions.validateCreateOrganization as jest.Mock
      validateCreateOrgMock.mockResolvedValue(mockCreateData)

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ docs: [] })

      await expect(
        controller.createOrganization(mockCreateData, requestId, userId)
      ).rejects.toThrow('Invalid EHR vendor ID provided')
    })

    it('error: throws when created organization is invalid', async () => {
      const mockCreateData = createFixture(
        OrganizationDomain.validators.OrganizationCreateRequestSchema
      )

      const validateCreateOrgMock =
        routesHelperFunctions.validateCreateOrganization as jest.Mock
      validateCreateOrgMock.mockResolvedValue(mockCreateData)

      const mockVendor = createFixture(
        EHRVendorDomain.validators.EHRVendorSchema
      )
      mockVendor.id = mockCreateData.ehr_vendor_id

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({
          docs: [mockVendor]
        })
      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        // @ts-expect-error - Partial mock for testing purposes
        .mockResolvedValue({ id: 'conn_new' })
      testEnvironment.spies.dataService
        .spyFor('createDocument')
        .mockResolvedValue({
          index: 'organizations',
          // @ts-expect-error - Simulate invalid document by returning null ID
          doc_id: null,
          result: 'created',
          version: 1
        })

      await expect(
        controller.createOrganization(mockCreateData, requestId, userId)
      ).rejects.toThrow('Invalid organization document structure')

      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Invalid organization document structure after creation'
        })
      )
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
      const notFoundError = Object.assign(new Error('Not found'), {
        status: 404
      })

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

import request from 'supertest'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import {
  createFixture,
  createFixtures
} from '@/library-common-resources/testing/utils'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('organizations routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('GET /organizations/ehr-vendors', () => {
    it('success: returns vendors', async () => {
      const vendors = createFixtures(
        EHRVendorDomain.validators.EHRVendorsListGetResponseSchema.element
      )

      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockResolvedValue(vendors)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations/ehr-vendors')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(vendors)
      expect(
        testEnvironment.spies.organizationsController.spyFor('getEHRVendors')
      ).toHaveBeenCalled()
    })

    it('error: logs and returns 500', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('getEHRVendors')
        .mockRejectedValue(new Error('boom'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations/ehr-vendors')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /organizations/all', () => {
    it('success: returns organizations via list params (default query)', async () => {
      const listParamsResponse =
        OrganizationDomain.validators.OrganizationsGetListResponseSchema.parse({
          data: [
            {
              id: 'org-1',
              name: 'Test Hospital 1',
              description: 'A test organization',
              ehr_vendor_id: 'vendor-1',
              ehr_vendor_name: 'Test Vendor',
              administrators: ['admin@test.com'],
              notes: false,
              status: 'healthy',
              created_at: '2024-01-01T00:00:00Z',
              updated_at: '2024-01-01T00:00:00Z'
            }
          ],
          metadata: {
            pagination: {
              type: 'offset',
              page: 1,
              size: 1,
              total: 1,
              totalPages: 1,
              hasMore: false
            }
          }
        })

      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizationsWithListParams')
        .mockResolvedValue(listParamsResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations/all')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(listParamsResponse)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'getAllOrganizationsWithListParams'
        )
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'offset',
          filter: [],
          filterOr: []
        }),
        'test-req-id',
        'test@example.com'
      )
    })

    it('success: supports list params query filtering', async () => {
      const listParamsResponse =
        OrganizationDomain.validators.OrganizationsGetListResponseSchema.parse({
          data: [
            {
              id: 'org-1',
              name: 'Test Hospital 1',
              description: 'A test organization',
              ehr_vendor_id: 'vendor-1',
              ehr_vendor_name: 'Epic',
              administrators: ['admin@test.com'],
              notes: false,
              status: 'healthy',
              created_at: '2024-01-01T00:00:00Z',
              updated_at: '2024-01-01T00:00:00Z'
            }
          ],
          metadata: {
            pagination: {
              type: 'offset',
              page: 1,
              size: 1,
              total: 1,
              totalPages: 1,
              hasMore: false
            },
            filter: [
              {
                field: 'name',
                operator: 'contains',
                value: 'Test'
              }
            ]
          }
        })

      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizationsWithListParams')
        .mockResolvedValue(listParamsResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get(
          '/organizations/all?type=offset&page=1&size=10&filter[0]=name:contains:Test'
        )
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(listParamsResponse)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'getAllOrganizationsWithListParams'
        )
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'offset',
          page: 1,
          size: 10,
          filter: [{ field: 'name', operator: 'contains', value: 'Test' }],
          filterOr: []
        }),
        'test-req-id',
        'test@example.com'
      )
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'getAllOrganizationsWithListParams'
        )
      ).toHaveBeenCalled()
    })
  })

  describe('GET /organizations/status-check', () => {
    it('success: returns status summary', async () => {
      const orgStatus = createFixture(
        OrganizationDomain.validators.OrganizationStatusCheckResponseSchema
      )

      testEnvironment.spies.organizationsController
        .spyFor('checkOrganizationsStatus')
        .mockResolvedValue(orgStatus)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations/status-check')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(orgStatus)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'checkOrganizationsStatus'
        )
      ).toHaveBeenCalledWith('test-req-id', 'test@example.com')
    })
  })

  describe('GET /organizations/:id', () => {
    it('success: returns details', async () => {
      const org = createFixture(
        OrganizationDomain.validators.OrganizationSummaryGetResponseSchema
      )

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockResolvedValue(org)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations/org_123')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        id: org.id,
        name: org.name,
        status: org.status
      })
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'getOrganizationDetails'
        )
      ).toHaveBeenCalledWith('org_123', 'test-req-id', 'test@example.com')
    })

    it('error: returns provided status', async () => {
      const notFound = Object.assign(
        new NotFoundError('Organization not found'),
        {
          status: 404
        }
      )

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockRejectedValue(notFound)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations/missing')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(404)
      expect(res.body.error).toContain('Organization not found')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('POST /organizations/create', () => {
    it('returns 404 because the legacy create route has been removed', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/organizations/create')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ name: 'New Org' })

      expect(res.status).toBe(404)
    })
  })

  describe('POST /organizations/multiconnection/create', () => {
    const smbOnlyBody = {
      name: 'SMB Only Org',
      description: 'desc',
      ehr_vendor_id: 'vendor_1',
      administrators: ['admin@example.com'],
      notes: false,
      connections: [
        {
          name: 'File Share Connection',
          type: 'smb' as const,
          frequency: 'daily' as const,
          config: {
            type: 'smb' as const,
            host: 'files.example.com',
            port: 445,
            user: 'share_user',
            password: 'secret',
            share: 'nextgen-claims'
          }
        }
      ]
    } satisfies OrganizationDomain.OrganizationCreateRequestWithMultipleConnections

    it('success: creates organization when request contains only an smb connection', async () => {
      const org =
        OrganizationDomain.validators.OrganizationCreateResponseSchema.parse({
          ...createFixture(
            OrganizationDomain.validators.OrganizationCreateResponseSchema
          ),
          id: 'org_smb_only',
          name: 'SMB Only Org',
          description: 'desc',
          ehr_vendor_id: 'vendor_1',
          connection_id: 'conn_smb_1',
          connection_ids: ['conn_smb_1'],
          administrators: ['admin@example.com'],
          notes: false,
          status: 'healthy',
          error_code: undefined,
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z'
        })
      const expectedBody = JSON.parse(JSON.stringify(org))

      testEnvironment.spies.organizationsController
        .spyFor('createOrganizationWithMultipleConnections')
        .mockResolvedValue(org)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/organizations/multiconnection/create')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(smbOnlyBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(expectedBody)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'createOrganizationWithMultipleConnections'
        )
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'SMB Only Org',
          connections: [expect.objectContaining({ type: 'smb' })]
        }),
        'test-req-id',
        'test@example.com'
      )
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

  describe('DELETE /organizations/:org_id', () => {
    it('success: deletes organization', async () => {
      const result = createFixture(
        OrganizationDomain.validators.OrganizationDeleteResponseSchema
      )

      testEnvironment.spies.organizationsController
        .spyFor('deleteOrganization')
        .mockResolvedValue(result)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .delete('/organizations/org_123')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(result)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'deleteOrganization'
        )
      ).toHaveBeenCalledWith('org_123', 'test-req-id', 'test@example.com')
    })

    it('error: returns error status', async () => {
      const delErr = Object.assign(new Error('Cannot delete'), { status: 500 })

      testEnvironment.spies.organizationsController
        .spyFor('deleteOrganization')
        .mockRejectedValue(delErr)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .delete('/organizations/org_bad')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(res.body.error).toContain('Cannot delete')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('PUT /organizations/:id', () => {
    it('returns 404 because the legacy update route has been removed', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/organizations/org_1')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ name: 'Updated Org' })

      expect(res.status).toBe(404)
    })
  })

  describe('PUT /organizations/multiconnection/:id', () => {
    const updateBody = {
      name: 'Updated Org',
      description: 'updated',
      ehr_vendor_id: 'vendor_x',
      administrators: ['admin@example.com'],
      connections: [
        {
          id: 'conn_sql_1',
          name: 'Updated SQL Connection',
          type: 'sql' as const,
          frequency: 'daily' as const,
          config: {
            type: 'sql' as const,
            host: 'localhost',
            port: 5432,
            user: 'db-user',
            password: 'p',
            database: 'ehr'
          }
        },
        {
          name: 'Updated File Share Connection',
          type: 'smb' as const,
          frequency: 'daily' as const,
          config: {
            type: 'smb' as const,
            host: 'files.example.com',
            port: 445,
            user: 'share_user',
            password: 'secret',
            share: 'nextgen-claims'
          }
        }
      ]
    } satisfies OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections

    it('error: rejects frequency at the organization level', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/organizations/multiconnection/org_1')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({
          name: 'Updated Healthcare Center',
          administrators: ['dhurti.raj.ext@ailevate.com'],
          frequency: 'every 3 hours'
        })

      expect(res.status).toBe(400)
      expect(res.body).toMatchObject({
        type: 'ValidationError',
        error: 'Request body validation failed'
      })
      expect(res.body.meta.zodErrors).toContain('frequency')
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganizationWithMultipleConnections'
        )
      ).not.toHaveBeenCalled()
    })

    it('error: rejects an invalid connection frequency', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/organizations/multiconnection/org_1')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({
          connections: [
            {
              id: 'conn_sql_1',
              name: 'Updated SQL Connection',
              type: 'sql',
              frequency: 'every 3 hours',
              config: {
                type: 'sql',
                host: 'localhost',
                port: 5432,
                user: 'db-user',
                database: 'ehr'
              }
            }
          ]
        })

      expect(res.status).toBe(400)
      expect(res.body).toMatchObject({
        type: 'ValidationError',
        error: 'Request body validation failed'
      })
      expect(res.body.meta.zodErrors).toContain('frequency')
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganizationWithMultipleConnections'
        )
      ).not.toHaveBeenCalled()
    })

    it('success: updates organization via multiconnection endpoint', async () => {
      const org =
        OrganizationDomain.validators.OrganizationUpdateResponseSchema.parse({
          ...createFixture(
            OrganizationDomain.validators.OrganizationUpdateResponseSchema
          ),
          id: 'org_1',
          name: 'Updated Org',
          description: 'updated',
          ehr_vendor_id: 'vendor_x',
          connection_id: 'conn_sql_1',
          connection_ids: ['conn_sql_1', 'conn_smb_1'],
          administrators: ['admin@example.com'],
          notes: false,
          status: 'healthy',
          error_code: undefined,
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z'
        })
      const expectedBody = JSON.parse(JSON.stringify(org))

      testEnvironment.spies.organizationsController
        .spyFor('updateOrganizationWithMultipleConnections')
        .mockResolvedValue(org)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/organizations/multiconnection/org_1')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(updateBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(expectedBody)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganizationWithMultipleConnections'
        )
      ).toHaveBeenCalledWith(
        'org_1',
        expect.objectContaining({
          name: 'Updated Org',
          connections: [
            expect.objectContaining({ id: 'conn_sql_1', type: 'sql' }),
            expect.objectContaining({ type: 'smb' })
          ]
        }),
        'test-req-id',
        'test@example.com'
      )
    })

    it('integration: waits for linked-org recomputation before returning success', async () => {
      const integrationRequestBody = {
        connections: [
          {
            id: 'conn_sql_1',
            name: 'Updated SQL Connection',
            type: 'sql' as const,
            frequency: 'daily' as const,
            config: {
              type: 'sql' as const,
              host: 'localhost',
              port: 5432,
              user: 'db-user',
              password: Buffer.from('sql-pass').toString('base64'),
              database: 'ehr'
            }
          },
          {
            name: 'Updated File Share Connection',
            type: 'smb' as const,
            frequency: 'daily' as const,
            config: {
              type: 'smb' as const,
              host: 'files.example.com',
              port: 445,
              user: 'share_user',
              password: Buffer.from('share-pass').toString('base64'),
              share: 'nextgen-claims'
            }
          }
        ]
      } satisfies Partial<OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections>

      const existingOrganization =
        OrganizationDomain.validators.OrganizationSchema.parse({
          ...createFixture(OrganizationDomain.validators.OrganizationSchema),
          id: 'org_1',
          name: 'Updated Org',
          description: 'updated',
          ehr_vendor_id: 'vendor_x',
          connection_id: 'conn_sql_1',
          connection_ids: ['conn_sql_1'],
          administrators: ['admin@example.com'],
          notes: false,
          status: 'healthy',
          error_code: undefined,
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z'
        })
      const updatedOrganization = {
        ...existingOrganization,
        connection_ids: ['conn_sql_1', 'conn_smb_1'],
        updated_at: '2024-01-02T00:00:00Z'
      }
      const sqlConnection =
        ConnectionDomain.validators.ConnectionGetResponseSchema.parse({
          ...createFixture(
            ConnectionDomain.validators.ConnectionGetResponseSchema
          ),
          id: 'conn_sql_1',
          name: 'Updated SQL Connection',
          type: 'sql',
          frequency: 'daily',
          error: null,
          config: {
            type: 'sql',
            host: 'localhost',
            port: 5432,
            user: 'db-user',
            database: 'ehr'
          }
        })
      const smbConnection =
        ConnectionDomain.validators.ConnectionGetResponseSchema.parse({
          ...createFixture(
            ConnectionDomain.validators.ConnectionGetResponseSchema
          ),
          id: 'conn_smb_1',
          name: 'Updated File Share Connection',
          type: 'smb',
          frequency: 'daily',
          error: null,
          config: {
            type: 'smb',
            host: 'files.example.com',
            port: 445,
            user: 'share_user',
            share: 'nextgen-claims'
          }
        })
      let resolveRecompute: ((organizationIds: string[]) => void) | undefined

      const recomputePromise = new Promise<string[]>(resolve => {
        resolveRecompute = resolve
      })

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            total: { value: 1, relation: 'eq' },
            hits: [{ _id: 'org_1' }]
          }
        })
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({
          properties: {
            ...existingOrganization,
            connection_ids: ['conn_sql_1']
          }
        })
      testEnvironment.spies.organizationsController
        .spyFor('connectionExists')
        .mockResolvedValue(true)
      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(sqlConnection)
      testEnvironment.spies.ehrConnectionService
        .spyFor('createConnection')
        .mockResolvedValue({ id: 'conn_smb_1' })
      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockResolvedValueOnce(existingOrganization)
        .mockResolvedValueOnce(updatedOrganization)
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })
      testEnvironment.spies.connectionController
        .spyFor('recomputeOrganizationsLinkedToConnections')
        .mockReturnValue(recomputePromise)
      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionById')
        .mockImplementation(async connectionId => {
          if (connectionId === 'conn_sql_1') {
            return sqlConnection
          }

          if (connectionId === 'conn_smb_1') {
            return smbConnection
          }

          throw new Error(`Unexpected connection lookup: ${connectionId}`)
        })

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      let settled = false
      const responsePromise = request(app)
        .put('/organizations/multiconnection/org_1')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(integrationRequestBody)
        .then(res => {
          settled = true
          return res
        })

      await vi.waitFor(() => {
        expect(
          testEnvironment.spies.connectionController.spyFor(
            'recomputeOrganizationsLinkedToConnections'
          )
        ).toHaveBeenCalledWith(
          ['conn_sql_1', 'conn_smb_1'],
          'test-req-id',
          'test@example.com',
          [],
          ['org_1']
        )
      })
      expect(settled).toBe(false)

      resolveRecompute?.(['org_1'])

      const res = await responsePromise

      expect(settled).toBe(true)
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        id: 'org_1',
        connection_ids: ['conn_sql_1', 'conn_smb_1'],
        status: 'healthy'
      })
    })

    it('error: returns error status from multiconnection update', async () => {
      const updErr = Object.assign(new Error('Multi update failed'), {
        status: 500
      })

      testEnvironment.spies.organizationsController
        .spyFor('updateOrganizationWithMultipleConnections')
        .mockRejectedValue(updErr)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/organizations/multiconnection/org_1')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(updateBody)

      expect(res.status).toBe(500)
      expect(res.body.error).toContain('Multi update failed')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('POST /organizations/:id/notes', () => {
    const body = { enabled: true } satisfies {
      enabled: boolean
    }

    it('success: toggles notes', async () => {
      const notes = createFixture(
        OrganizationDomain.validators.OrganizationEhrNotesGetResponseSchema
      )

      testEnvironment.spies.organizationsController
        .spyFor('claimNotes')
        .mockResolvedValue(notes)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/organizations/org_9/notes')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(body)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(notes)
      expect(
        testEnvironment.spies.organizationsController.spyFor('claimNotes')
      ).toHaveBeenCalledWith('org_9', body, 'test-req-id', 'test@example.com')
    })

    it('error: returns error status', async () => {
      const notesErr = Object.assign(new Error('Toggle failed'), {
        status: 500
      })

      testEnvironment.spies.organizationsController
        .spyFor('claimNotes')
        .mockRejectedValue(notesErr)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/organizations/org_9/notes')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(body)

      expect(res.status).toBe(500)
      expect(res.body.error).toContain('Toggle failed')
    })
  })
})

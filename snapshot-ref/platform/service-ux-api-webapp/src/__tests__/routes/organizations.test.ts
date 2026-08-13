import request from 'supertest'
import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import {
  createFixture,
  createFixtures
} from '@/library-common-resources/testing/utils'
import { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('organizations routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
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
    it('success: returns enriched organizations', async () => {
      // Create valid test data that respects the discriminated union schema
      const orgsSummary: OrganizationDomain.OrganizationSummaryGetResponse[] = [
        {
          id: 'org-1',
          name: 'Test Hospital 1',
          description: 'A test organization',
          ehr_vendor_id: 'vendor-1',
          ehr_vendor_name: 'Test Vendor',
          connection_id: 'conn-1',
          administrators: ['admin@test.com'],
          notes: false,
          status: 'healthy',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          connection: {
            id: 'conn-1',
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
        },
        {
          id: 'org-2',
          name: 'Test Hospital 2',
          description: 'Another test organization',
          ehr_vendor_id: 'vendor-2',
          connection_id: 'conn-2',
          administrators: ['admin2@test.com'],
          notes: true,
          status: 'error',
          error_code: 'orphaned_connection',
          created_at: '2024-01-02T00:00:00Z',
          updated_at: '2024-01-02T00:00:00Z'
        }
      ]

      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizations')
        .mockResolvedValue(orgsSummary)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations/all')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(orgsSummary)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'getAllOrganizations'
        )
      ).toHaveBeenCalledWith('test-req-id', 'test@example.com')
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
        OrganizationDomain.validators.OrganizationSchema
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
    const validBody = {
      name: 'New Org',
      description: 'desc',
      ehr_vendor_id: 'vendor_1',
      administrators: ['admin@example.com'],
      notes: false,
      connection: {
        name: 'Conn',
        type: 'sql',
        frequency: 'daily',
        config: {
          type: 'sql',
          host: 'h',
          port: 5432,
          user: 'u',
          password: 'p',
          database: 'd'
        }
      }
    } satisfies OrganizationDomain.OrganizationCreateRequest

    it('success: creates organization', async () => {
      const rawOrg = createFixture(
        OrganizationDomain.validators.OrganizationCreateResponseSchema
      )
      // Parse through schema to apply preprocessing (connection normalization)
      const org =
        OrganizationDomain.validators.OrganizationCreateResponseSchema.parse(
          rawOrg
        )

      testEnvironment.spies.organizationsController
        .spyFor('createOrganization')
        .mockResolvedValue(org)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/organizations/create')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(org)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'createOrganization'
        )
      ).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'New Org' }),
        'test-req-id',
        'test@example.com'
      )
    })

    it('error: returns propagated status', async () => {
      const badReq = Object.assign(new ValidationError('Invalid data'), {
        status: 400
      })

      testEnvironment.spies.organizationsController
        .spyFor('createOrganization')
        .mockRejectedValue(badReq)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/organizations/create')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(400)
      expect(res.body.error).toContain('Invalid data')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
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
    const updateBody = {
      name: 'Updated Org',
      description: 'updated',
      ehr_vendor_id: 'vendor_x',
      administrators: ['admin@example.com'],
      connection: {
        name: 'Updated Connection',
        type: 'sql' as const,
        frequency: 'daily' as const,
        config: {
          type: 'sql',
          host: 'localhost',
          port: 5432,
          user: 'u',
          password: 'p',
          database: 'd'
        }
      }
    } satisfies OrganizationDomain.OrganizationUpdateRequest

    it('success: updates organization', async () => {
      const rawOrg = createFixture(
        OrganizationDomain.validators.OrganizationUpdateResponseSchema
      )
      // Parse through schema to apply preprocessing (connection normalization)
      const org =
        OrganizationDomain.validators.OrganizationUpdateResponseSchema.parse(
          rawOrg
        )

      testEnvironment.spies.organizationsController
        .spyFor('updateOrganization')
        .mockResolvedValue(org)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/organizations/org_1')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(updateBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(org)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganization'
        )
      ).toHaveBeenCalledWith(
        'org_1',
        expect.objectContaining({ name: 'Updated Org' }),
        'test-req-id',
        'test@example.com'
      )
    })

    it('error: returns error status', async () => {
      const updErr = Object.assign(new Error('Update failed'), { status: 500 })

      testEnvironment.spies.organizationsController
        .spyFor('updateOrganization')
        .mockRejectedValue(updErr)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/organizations/org_1')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(updateBody)

      expect(res.status).toBe(500)
      expect(res.body.error).toContain('Update failed')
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

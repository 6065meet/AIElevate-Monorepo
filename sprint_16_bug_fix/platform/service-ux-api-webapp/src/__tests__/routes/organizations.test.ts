import request from 'supertest'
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

  describe('GET /organizations', () => {
    it('success: returns organization list', async () => {
      const orgsList = createFixture(
        OrganizationDomain.validators.OrganizationListSchema
      )

      testEnvironment.spies.organizationService
        .spyFor('getOrganizationList')
        .mockResolvedValue(orgsList)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(orgsList)
      expect(
        testEnvironment.spies.organizationService.spyFor('getOrganizationList')
      ).toHaveBeenCalled()
      expect(
        testEnvironment.spies.logger.spyFor('info')
      ).toHaveBeenLastCalledWith(
        expect.objectContaining({
          message: 'Obtained hospital list',
          requestId: 'test-req-id',
          userId: 'test@example.com'
        })
      )
    })
  })

  describe('GET /organizations/ehr-vendors', () => {
    it('success: returns vendors', async () => {
      const vendors = createFixtures(
        EHRVendorDomain.validators.EHRVendorsListGetResponseSchema.element
      )

      testEnvironment.spies.organizationsManager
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
        testEnvironment.spies.organizationsManager.spyFor('getEHRVendors')
      ).toHaveBeenCalledWith('test-req-id', 'test@example.com')
    })

    it('error: logs and returns 500', async () => {
      testEnvironment.spies.organizationsManager
        .spyFor('getEHRVendors')
        .mockRejectedValue(new Error('boom'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations/ehr-vendors')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(res.body).toEqual({
        error: 'Error while getting EHR vendor details'
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /organizations/all', () => {
    it('success: returns enriched organizations', async () => {
      const orgsSummary = createFixtures(
        OrganizationDomain.validators.OrganizationSummaryGetResponseSchema
      )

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

    it('error: returns 500', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizations')
        .mockRejectedValue(new Error('fail'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations/all')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(res.body).toEqual({
        error: 'Error while getting all organizations'
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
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

    it('error: returns 500', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('checkOrganizationsStatus')
        .mockRejectedValue(new Error('oops'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/organizations/status-check')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(res.body).toEqual({
        error: 'Error while checking organizations status'
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /organizations/:org_id', () => {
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
      expect(res.body).toEqual(org)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'getOrganizationDetails'
        )
      ).toHaveBeenCalledWith('org_123', 'test-req-id', 'test@example.com')
    })

    it('error: returns provided status', async () => {
      const notFound = Object.assign(new Error('Organization not found'), {
        status: 404
      })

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
        time: '02:00:00',
        config: {
          host: 'h',
          port: 5432,
          user: 'u',
          password: 'p',
          database: 'd'
        }
      }
    } satisfies OrganizationDomain.OrganizationCreateRequest

    it('success: creates organization', async () => {
      const org = createFixture(
        OrganizationDomain.validators.OrganizationSchema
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
      const badReq = Object.assign(new Error('Invalid data'), { status: 400 })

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
      connection_id: 'conn_x',
      administrators: ['admin@example.com'],
      notes: true
    } satisfies OrganizationDomain.OrganizationUpdateRequest

    it('success: updates organization', async () => {
      const org = createFixture(
        OrganizationDomain.validators.OrganizationUpdateResponseSchema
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

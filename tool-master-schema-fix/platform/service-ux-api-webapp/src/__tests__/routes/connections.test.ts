import request from 'supertest'
import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('connections routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('GET /connections', () => {
    it('success: returns list params response', async () => {
      const response =
        ConnectionDomain.validators.ConnectionGetListParamsResponseSchema.parse(
          {
            data: [],
            metadata: {
              pagination: {
                type: 'offset',
                page: 1,
                size: 25,
                total: 0,
                totalPages: 0,
                hasMore: false
              },
              filter: [],
              filterOr: [],
              sort: [['updated_at', 'asc']]
            }
          }
        )

      testEnvironment.spies.connectionController
        .spyFor('getConnections')
        .mockResolvedValue(response)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/connections?page=1&size=25')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.connectionController.spyFor('getConnections')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          size: 25
        }),
        expect.objectContaining({
          requestId: 'test-req-id',
          userId: 'test@example.com'
        })
      )
    })
  })

  describe('POST /connections/test-connection', () => {
    const validBody: ConnectionDomain.ConnectionData = {
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      config: {
        type: 'sql',
        host: 'localhost',
        port: 5432,
        user: 'testuser',
        password: 'testpass',
        database: 'testdb'
      }
    }

    it('success: tests connection and returns success', async () => {
      const testResponse = createFixture(
        ConnectionDomain.validators.ConnectionTestResponseSchema
      )

      testEnvironment.spies.connectionController
        .spyFor('testConnection')
        .mockResolvedValue(testResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/connections/test-connection')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(testResponse)
      expect(
        testEnvironment.spies.connectionController.spyFor('testConnection')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Connection',
          type: 'sql'
        }),
        'test-req-id',
        'test@example.com'
      )
    })

    it('error: logs and returns 500 on controller error', async () => {
      testEnvironment.spies.connectionController
        .spyFor('testConnection')
        .mockRejectedValue(new Error('Connection failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/connections/test-connection')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })

    it('error: rejects unsupported connection type values', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/connections/test-connection')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({
          ...validBody,
          type: 'api',
          config: {
            ...validBody.config,
            type: 'api'
          }
        })

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.connectionController.spyFor('testConnection')
      ).not.toHaveBeenCalled()
    })
  })

  describe('GET /connections/test-connection/:orgId/:connectionId', () => {
    it('success: tests connection by ID and returns success', async () => {
      const testResponse = createFixture(
        ConnectionDomain.validators.ConnectionTestResponseSchema
      )

      testEnvironment.spies.connectionController
        .spyFor('testConnectionById')
        .mockResolvedValue(testResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/connections/test-connection/org_123/conn_456')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(testResponse)
      expect(
        testEnvironment.spies.connectionController.spyFor('testConnectionById')
      ).toHaveBeenCalledWith(
        'conn_456',
        'org_123',
        'test-req-id',
        'test@example.com'
      )
    })

    it('error: returns 404 when connection not found', async () => {
      const notFound = Object.assign(
        new NotFoundError('Connection not found'),
        {
          status: 404
        }
      )

      testEnvironment.spies.connectionController
        .spyFor('testConnectionById')
        .mockRejectedValue(notFound)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/connections/test-connection/org_123/missing')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(404)
      expect(res.body.error).toContain('Connection not found')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })

    it('error: returns 500 on controller error', async () => {
      testEnvironment.spies.connectionController
        .spyFor('testConnectionById')
        .mockRejectedValue(new Error('Test connection failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/connections/test-connection/org_123/conn_456')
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

  describe('PATCH /connections/test-connection/:connectionId', () => {
    const partialTestBody: ConnectionDomain.ConnectionPartialTestBody = {
      config: {
        type: 'smb',
        host: 'nextgenclaimpdf.file.core.windows.net',
        share: 'nextgen-claims',
        port: 445,
        user: 'azure-user'
      }
    }

    it('success: tests connection with partial SMB updates', async () => {
      const testResponse = createFixture(
        ConnectionDomain.validators.ConnectionTestResponseSchema
      )

      testEnvironment.spies.connectionController
        .spyFor('testConnectionWithPartialUpdate')
        .mockResolvedValue(testResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .patch('/connections/test-connection/conn_456')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(partialTestBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(testResponse)
      expect(
        testEnvironment.spies.connectionController.spyFor(
          'testConnectionWithPartialUpdate'
        )
      ).toHaveBeenCalledWith(
        'conn_456',
        expect.objectContaining({
          config: expect.objectContaining({
            type: 'smb',
            host: 'nextgenclaimpdf.file.core.windows.net'
          })
        }),
        'test-req-id',
        'test@example.com',
        undefined
      )
    })

    it('error: returns 500 on controller error', async () => {
      testEnvironment.spies.connectionController
        .spyFor('testConnectionWithPartialUpdate')
        .mockRejectedValue(new Error('Partial test failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .patch('/connections/test-connection/conn_456')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(partialTestBody)

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
    })

    it('success: forwards orgId to partial update controller call', async () => {
      const testResponse = createFixture(
        ConnectionDomain.validators.ConnectionTestResponseSchema
      )

      testEnvironment.spies.connectionController
        .spyFor('testConnectionWithPartialUpdate')
        .mockResolvedValue(testResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .patch('/connections/test-connection/conn_456')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({
          ...partialTestBody,
          orgId: 'org_123'
        })

      expect(res.status).toBe(200)
      expect(
        testEnvironment.spies.connectionController.spyFor(
          'testConnectionWithPartialUpdate'
        )
      ).toHaveBeenCalledWith(
        'conn_456',
        expect.objectContaining({
          config: expect.objectContaining({
            type: 'smb',
            host: 'nextgenclaimpdf.file.core.windows.net'
          })
        }),
        'test-req-id',
        'test@example.com',
        'org_123'
      )
    })
  })

  describe('GET /connections/:connectionId', () => {
    it('success: returns connection details', async () => {
      const connection = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )

      testEnvironment.spies.connectionController
        .spyFor('getConnectionById')
        .mockResolvedValue(connection)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/connections/conn_123')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(connection)
      expect(
        testEnvironment.spies.connectionController.spyFor('getConnectionById')
      ).toHaveBeenCalledWith('conn_123', 'test-req-id', 'test@example.com')
    })

    it('error: returns 404 when connection not found', async () => {
      const notFound = Object.assign(
        new NotFoundError('Connection not found'),
        {
          status: 404
        }
      )

      testEnvironment.spies.connectionController
        .spyFor('getConnectionById')
        .mockRejectedValue(notFound)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/connections/missing')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(404)
      expect(res.body.error).toContain('Connection not found')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })

    it('error: returns 500 on controller error', async () => {
      testEnvironment.spies.connectionController
        .spyFor('getConnectionById')
        .mockRejectedValue(new Error('Database error'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/connections/conn_123')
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

  describe('PUT /connections/:connectionId', () => {
    const updateBody: ConnectionDomain.ConnectionData = {
      name: 'Updated Connection',
      type: 'sql',
      frequency: 'daily',
      config: {
        type: 'sql',
        host: 'updated-host',
        port: 5432,
        user: 'updateduser',
        password: 'updatedpass',
        database: 'updateddb'
      }
    }

    it('success: updates connection', async () => {
      const updatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionResponseSchema
      )

      testEnvironment.spies.connectionController
        .spyFor('updateConnection')
        .mockResolvedValue(updatedConnection)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/connections/conn_123')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(updateBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(updatedConnection)
      expect(
        testEnvironment.spies.connectionController.spyFor('updateConnection')
      ).toHaveBeenCalledWith(
        'conn_123',
        expect.objectContaining({
          name: 'Updated Connection',
          type: 'sql'
        }),
        'test-req-id',
        'test@example.com'
      )
    })

    it('error: returns 404 when connection not found', async () => {
      const notFound = Object.assign(
        new NotFoundError('Connection not found'),
        {
          status: 404
        }
      )

      testEnvironment.spies.connectionController
        .spyFor('updateConnection')
        .mockRejectedValue(notFound)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/connections/missing')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(updateBody)

      expect(res.status).toBe(404)
      expect(res.body.error).toContain('Connection not found')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })

    it('error: returns 500 on controller error', async () => {
      testEnvironment.spies.connectionController
        .spyFor('updateConnection')
        .mockRejectedValue(new Error('Update failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/connections/conn_123')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(updateBody)

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('PATCH /connections/:connectionId', () => {
    const partialUpdateBody: ConnectionDomain.ConnectionUpdateRequest = {
      name: 'Updated File Share Connection',
      type: 'smb',
      frequency: 'daily',
      config: {
        type: 'smb',
        host: 'nextgenclaimpdf.file.core.windows.net',
        share: 'nextgen-claims',
        port: 445,
        user: 'azure-user'
      }
    }

    it('success: partially updates SMB connection', async () => {
      const updatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionUpdateResponseSchema
      )

      testEnvironment.spies.connectionController
        .spyFor('updateConnectionPartial')
        .mockResolvedValue(updatedConnection)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .patch('/connections/conn_123')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(partialUpdateBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(updatedConnection)
      expect(
        testEnvironment.spies.connectionController.spyFor(
          'updateConnectionPartial'
        )
      ).toHaveBeenCalledWith(
        'conn_123',
        expect.objectContaining({
          type: 'smb',
          config: expect.objectContaining({
            type: 'smb',
            host: 'nextgenclaimpdf.file.core.windows.net'
          })
        }),
        'test-req-id',
        'test@example.com',
        undefined
      )
    })

    it('success: forwards orgId separately from the connection update payload', async () => {
      const updatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionUpdateResponseSchema
      )

      testEnvironment.spies.connectionController
        .spyFor('updateConnectionPartial')
        .mockResolvedValue(updatedConnection)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .patch('/connections/conn_123')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ ...partialUpdateBody, orgId: 'org_123' })

      expect(res.status).toBe(200)
      expect(
        testEnvironment.spies.connectionController.spyFor(
          'updateConnectionPartial'
        )
      ).toHaveBeenCalledWith(
        'conn_123',
        expect.not.objectContaining({ orgId: expect.anything() }),
        'test-req-id',
        'test@example.com',
        'org_123'
      )
    })

    it('error: returns 404 when orgId does not exist', async () => {
      testEnvironment.spies.connectionController
        .spyFor('updateConnectionPartial')
        .mockRejectedValue(
          new NotFoundError("Document 'invalid-org' not found")
        )

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .patch('/connections/conn_123')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ ...partialUpdateBody, orgId: 'invalid-org' })

      expect(res.status).toBe(404)
      expect(res.body.error).toContain("Document 'invalid-org' not found")
    })

    it('error: returns 400 when the connection is not linked to orgId', async () => {
      testEnvironment.spies.connectionController
        .spyFor('updateConnectionPartial')
        .mockRejectedValue(
          new ValidationError(
            'Provided Connection ID conn_123 does not match organization org_123'
          )
        )

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .patch('/connections/conn_123')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ ...partialUpdateBody, orgId: 'org_123' })

      expect(res.status).toBe(400)
      expect(res.body.error).toContain(
        'Provided Connection ID conn_123 does not match organization org_123'
      )
    })

    it('error: returns 500 on controller error', async () => {
      testEnvironment.spies.connectionController
        .spyFor('updateConnectionPartial')
        .mockRejectedValue(new Error('Partial update failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .patch('/connections/conn_123')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(partialUpdateBody)

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
    })
  })
})

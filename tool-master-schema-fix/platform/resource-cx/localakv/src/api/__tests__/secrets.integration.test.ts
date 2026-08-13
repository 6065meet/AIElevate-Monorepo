import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { createTestEnvironment } from '@/api/environment/createTestEnvironment'

/**
 * Integration tests for core secrets API behavior.
 */
describe('LocalAKV secrets API', () => {
  /**
   * Verifies health endpoint envelope shape.
   */
  it('returns service health envelope', async () => {
    const environment = createTestEnvironment()

    const response = await request(environment.app).get('/api/health')

    expect(response.status).toBe(200)
    expect(response.body.data.status).toBe('ok')
    expect(response.body.data.service).toBe('localakv')
    expect(response.body.meta.requestId).toBeTypeOf('string')
    expect(response.body.error).toBeNull()
  })

  /**
   * Verifies create, read, list, and delete flow.
   */
  it('supports a minimal CRUD flow', async () => {
    const environment = createTestEnvironment()

    const putResponse = await request(environment.app)
      .put('/api/secrets/integ.secret')
      .send({
        value: 'abc123',
        contentType: 'text/plain'
      })

    expect(putResponse.status).toBe(200)
    expect(putResponse.body.data.secret.name).toBe('integ.secret')

    const getResponse = await request(environment.app).get(
      '/api/secrets/integ.secret'
    )

    expect(getResponse.status).toBe(200)
    expect(getResponse.body.data.secret.value).toBe('abc123')

    const headExistingResponse = await request(environment.app).head(
      '/api/secrets/integ.secret'
    )

    expect(headExistingResponse.status).toBe(200)
    expect(headExistingResponse.text).toBeUndefined()
    expect(headExistingResponse.headers['content-type']).toContain('text/plain')

    const listResponse = await request(environment.app).get('/api/secrets')

    expect(listResponse.status).toBe(200)
    expect(listResponse.body.data.items).toHaveLength(1)

    const deleteResponse = await request(environment.app).delete(
      '/api/secrets/integ.secret'
    )

    expect(deleteResponse.status).toBe(200)
    expect(deleteResponse.body.data.deleted).toBe(true)

    const headMissingResponse = await request(environment.app).head(
      '/api/secrets/integ.secret'
    )

    expect(headMissingResponse.status).toBe(404)
    expect(headMissingResponse.text).toBeUndefined()
    expect(headMissingResponse.headers['content-type']).toContain('text/plain')

    const listAfterDeleteResponse = await request(environment.app).get(
      '/api/secrets'
    )

    expect(listAfterDeleteResponse.status).toBe(200)
    expect(listAfterDeleteResponse.body.data.items).toHaveLength(0)
  })

  /**
   * Verifies API supports empty string secret values.
   */
  it('allows saving and reading empty secret values', async () => {
    const environment = createTestEnvironment()

    const putResponse = await request(environment.app)
      .put('/api/secrets/empty.secret')
      .send({
        value: '',
        contentType: 'text/plain'
      })

    expect(putResponse.status).toBe(200)
    expect(putResponse.body.data.secret.value).toBe('')

    const getResponse = await request(environment.app).get(
      '/api/secrets/empty.secret?includeValue=true'
    )

    expect(getResponse.status).toBe(200)
    expect(getResponse.body.data.secret.value).toBe('')
  })

  /**
   * Verifies request validation and logger stubbing.
   */
  it('validates request body and supports stubbed logger', async () => {
    const logger = {
      info: vi.fn(),
      error: vi.fn()
    }
    const environment = createTestEnvironment({ logger })

    const response = await request(environment.app)
      .put('/api/secrets/bad.secret')
      .send({ contentType: 'text/plain' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('BAD_BODY')
    expect(logger.info).toHaveBeenCalled()
    expect(logger.error).not.toHaveBeenCalled()
  })
})

import request from 'supertest'
import { createTestApp } from '@/src/App/createTestApp'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('App Integration', () => {
  const testEnvironment = createTestEnvironment()

  const buildApp = () => createTestApp(testEnvironment).expressApp

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('GET /', () => {
    it('should redirect to /api-docs', async () => {
      const app = buildApp()
      const res = await request(app).get('/')

      expect(res.status).toBe(302)
      expect(res.headers.location).toBe('/api-docs')
    })
  })

  describe('GET /health', () => {
    it('should return service health status', async () => {
      const app = buildApp()
      const res = await request(app).get('/health')

      expect(res.status).toBe(200)
      expect(res.body).toEqual({
        status: 'healthy',
        service: 'service-ux-report-generator'
      })
    })
  })

  describe('GET /metrics', () => {
    it('should return prometheus metrics', async () => {
      const app = buildApp()
      const res = await request(app).get('/metrics')

      expect(res.status).toBe(200)
      expect(res.headers['content-type']).toContain('text/plain')
      expect(res.text).toContain('http_requests_total')
      expect(res.text).toContain('http_request_duration_seconds')
    })
  })

  describe('GET /api-docs', () => {
    it('should serve swagger documentation', async () => {
      const app = buildApp()
      const res = await request(app).get('/api-docs/')

      expect(res.status).toBe(200)
      expect(res.text).toContain('Swagger')
    })
  })

  describe('GET /swagger.json', () => {
    it('should return OpenAPI specification', async () => {
      const app = buildApp()
      const res = await request(app).get('/swagger.json')

      expect(res.status).toBe(200)
      expect(res.headers['content-type']).toContain('application/json')
      expect(res.body).toHaveProperty('openapi')
      expect(res.body).toHaveProperty('info')
      expect(res.body).toHaveProperty('paths')
    })
  })

  describe('CORS configuration', () => {
    it('should have CORS enabled', async () => {
      const app = buildApp()
      const res = await request(app)
        .options('/health')
        .set('Origin', 'https://example.com')

      expect(res.headers['access-control-allow-origin']).toBeDefined()
    })
  })

  describe('Trust proxy', () => {
    it('should have trust proxy enabled', async () => {
      const app = buildApp()

      expect(app.get('trust proxy')).toBeTruthy()
    })
  })
})

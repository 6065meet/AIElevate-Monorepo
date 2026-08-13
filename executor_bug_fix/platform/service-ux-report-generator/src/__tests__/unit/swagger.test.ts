import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { swaggerSpec } from '../../swagger'

describe('Swagger Specification', () => {
  it('should have correct OpenAPI version', () => {
    expect((swaggerSpec as any).openapi).toBe('3.0.0')
  })

  it('should have the service title', () => {
    expect((swaggerSpec as any).info.title).toBe('UX Report Generator API')
  })

  it('should have the correct version from package.json', () => {
    const packageJson = JSON.parse(
      readFileSync(join(__dirname, '../../../package.json'), 'utf8')
    )

    expect((swaggerSpec as any).info.version).toBe(packageJson.version)
  })

  it('should have defined components', () => {
    expect((swaggerSpec as any).components).toBeDefined()
    expect((swaggerSpec as any).components.schemas).toBeDefined()
    expect(
      (swaggerSpec as any).components.schemas.GeneratePdfRequest
    ).toBeDefined()
    expect((swaggerSpec as any).components.schemas.ErrorResponse).toBeDefined()
  })

  it('should have defined security schemes', () => {
    expect((swaggerSpec as any).components.securitySchemes).toBeDefined()
    expect(
      (swaggerSpec as any).components.securitySchemes.cookieAuth
    ).toBeDefined()
    expect(
      (swaggerSpec as any).components.securitySchemes.cookieAuth.type
    ).toBe('apiKey')
    expect((swaggerSpec as any).components.securitySchemes.cookieAuth.in).toBe(
      'cookie'
    )
  })

  it('should have defined API paths', () => {
    expect((swaggerSpec as any).paths).toBeDefined()
  })
})

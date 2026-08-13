// __tests__/config/swagger.test.ts
describe('Swagger Config', () => {
  const originalEnv = process.env

  function expectDefined<T>(value: T | undefined, message: string): T {
    expect(value, message).toBeDefined()

    if (value === undefined) {
      throw new Error(message)
    }

    return value
  }

  beforeEach(() => {
    vi.resetModules()
    process.env = { ...originalEnv }
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it.each([
    ['local', 'http://localhost:3000'],
    ['dev', 'https://app.dev-env.eng.ailevate.com/api'],
    ['test', 'https://app.test-env.eng.ailevate.com/api'],
    ['staging', 'https://app.staging-env.eng.ailevate.com/api'],
    [undefined, 'https://app.dev-env.eng.ailevate.com/api'],
    ['prod', 'http://localhost:3000']
  ])('should set server URL correctly for %s environment', async (env, expectedUrl) => {
    vi.resetModules()

    vi.doMock('../../config', () => ({
      appConfig: { nodeEnv: env }
    }))

    const mockSwaggerJSDoc = vi.fn().mockReturnValue({ mocked: true })
    vi.doMock('swagger-jsdoc', () => ({ default: mockSwaggerJSDoc }))

    const { swaggerSpec } = await import('../../config/swagger')

    expect(mockSwaggerJSDoc).toHaveBeenCalledWith(
      expect.objectContaining({
        definition: expect.objectContaining({
          servers: [
            expect.objectContaining({
              url: expectedUrl,
              description: `${(env || 'dev').toUpperCase()} Environment`
            })
          ],
          info: expect.objectContaining({
            title: 'UX API Service',
            version: '1.0.0',
            description: 'API Documentation for UX API Service'
          }),
          components: expect.objectContaining({
            securitySchemes: {
              apiWebappKey: {
                type: 'apiKey',
                in: 'header',
                name: 'x-api-webapp-key',
                description:
                  'Internal API webapp key for protected internal endpoints'
              },
              bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT'
              },
              cookieAuth: {
                type: 'apiKey',
                in: 'cookie',
                name: 'connect.sid',
                description: 'Session ID for cookie-based authentication'
              }
            }
          }),
          security: [
            {
              bearerAuth: []
            },
            {
              cookieAuth: []
            }
          ]
        }),
        apis: ['src/**/*.ts']
      })
    )

    expect(swaggerSpec).toEqual({ mocked: true })
  })

  it('should inject ListParams refs for offset and cursor routes', async () => {
    vi.resetModules()

    vi.doMock('../../config', () => ({
      appConfig: { nodeEnv: 'dev' }
    }))

    const generatedSpec = {
      paths: {
        '/true-pay/contracts': {
          get: {
            parameters: []
          }
        },
        '/beta/encounters/{encounterId}/claims': {
          get: {
            parameters: []
          }
        },
        '/beta/claims/{id}/services': {
          get: {
            parameters: [
              { in: 'path', name: 'id', required: true },
              { in: 'query', name: 'filter[]' },
              { in: 'query', name: 'sort[]' }
            ]
          }
        },
        '/users/list': {
          get: {
            parameters: []
          }
        }
      }
    }

    vi.doMock('swagger-jsdoc', () => ({
      default: vi.fn().mockReturnValue(generatedSpec)
    }))

    const { swaggerSpec } = await import('../../config/swagger')

    const contractsGetOperation = expectDefined(
      swaggerSpec.paths['/true-pay/contracts']?.get,
      'Expected GET operation for /true-pay/contracts in mocked spec'
    )
    const usersListGetOperation = expectDefined(
      swaggerSpec.paths['/users/list']?.get,
      'Expected GET operation for /users/list in mocked spec'
    )
    const encounterClaimsGetOperation = expectDefined(
      swaggerSpec.paths['/beta/encounters/{encounterId}/claims']?.get,
      'Expected GET operation for /beta/encounters/{encounterId}/claims in mocked spec'
    )
    const claimServicesGetOperation = expectDefined(
      swaggerSpec.paths['/beta/claims/{id}/services']?.get,
      'Expected GET operation for /beta/claims/{id}/services in mocked spec'
    )

    const offsetRefs = (
      contractsGetOperation.parameters as Array<{ $ref?: string }>
    )
      .map(param => param.$ref)
      .filter((ref): ref is string => typeof ref === 'string')

    const encounterClaimsRefs = (
      encounterClaimsGetOperation.parameters as Array<{ $ref?: string }>
    )
      .map(param => param.$ref)
      .filter((ref): ref is string => typeof ref === 'string')

    const claimServicesParameters =
      claimServicesGetOperation.parameters as Array<{
        $ref?: string
        in?: string
        name?: string
      }>
    const claimServicesRefs = claimServicesParameters
      .map(param => param.$ref)
      .filter((ref): ref is string => typeof ref === 'string')
    const claimServicesQueryNames = claimServicesParameters
      .filter(param => param.in === 'query')
      .map(param => param.name)

    const cursorRefs = (
      usersListGetOperation.parameters as Array<{ $ref?: string }>
    )
      .map(param => param.$ref)
      .filter((ref): ref is string => typeof ref === 'string')

    expect(offsetRefs).toContain(
      '#/components/parameters/ListParamsTypeOffsetOnly'
    )
    expect(offsetRefs).toContain(
      '#/components/parameters/ListParamsFilterGroups'
    )
    expect(offsetRefs).not.toContain(
      '#/components/parameters/ListParamsTypeOffsetOrCursor'
    )
    expect(offsetRefs).not.toContain('#/components/parameters/ListParamsCursor')

    expect(encounterClaimsRefs).toContain(
      '#/components/parameters/ListParamsTypeOffsetOnly'
    )
    expect(encounterClaimsRefs).toContain(
      '#/components/parameters/ListParamsFilterGroups'
    )
    expect(encounterClaimsRefs).not.toContain(
      '#/components/parameters/ListParamsTypeOffsetOrCursor'
    )
    expect(encounterClaimsRefs).not.toContain(
      '#/components/parameters/ListParamsCursor'
    )

    expect(claimServicesRefs).toContain(
      '#/components/parameters/ListParamsTypeOffsetOnly'
    )
    expect(claimServicesRefs).toContain(
      '#/components/parameters/ListParamsFilterGroups'
    )
    expect(claimServicesRefs).toContain(
      '#/components/parameters/ListParamsFilterOr'
    )
    expect(claimServicesRefs).not.toContain(
      '#/components/parameters/ListParamsTypeOffsetOrCursor'
    )
    expect(claimServicesRefs).not.toContain(
      '#/components/parameters/ListParamsCursor'
    )
    expect(claimServicesQueryNames).not.toContain('filter[]')
    expect(claimServicesQueryNames).not.toContain('sort[]')
    expect(claimServicesQueryNames).toEqual([])

    expect(cursorRefs).toContain(
      '#/components/parameters/ListParamsTypeOffsetOrCursor'
    )
    expect(cursorRefs).toContain(
      '#/components/parameters/ListParamsFilterGroups'
    )
    expect(cursorRefs).toContain('#/components/parameters/ListParamsCursor')

    expect(new Set(offsetRefs).size).toBe(offsetRefs.length)
    expect(new Set(encounterClaimsRefs).size).toBe(encounterClaimsRefs.length)
    expect(new Set(claimServicesRefs).size).toBe(claimServicesRefs.length)
    expect(new Set(cursorRefs).size).toBe(cursorRefs.length)
  })

  it('should document filterGroups with form-style indexed bracket notation', async () => {
    vi.resetModules()

    vi.doMock('../../config', () => ({
      appConfig: { nodeEnv: 'dev' }
    }))

    const mockSwaggerJSDoc = vi.fn().mockReturnValue({ paths: {} })

    const generatedSpec = {
      paths: {}
    }

    vi.doMock('swagger-jsdoc', () => ({
      default: mockSwaggerJSDoc
    }))

    await import('../../config/swagger')

    const filterGroupsParam = expectDefined(
      mockSwaggerJSDoc.mock.calls[0]?.[0]?.definition?.components?.parameters
        ?.ListParamsFilterGroups as
        | {
            style?: string
            explode?: boolean
            description?: string
          }
        | undefined,
      'Expected ListParamsFilterGroups parameter definition in Swagger components'
    )

    expect(filterGroupsParam.style).toBe('form')
    expect(filterGroupsParam.explode).toBe(true)
    expect(filterGroupsParam.description).toContain(
      'filterGroups[groupIndex][alternativeIndex][filterIndex]'
    )
    expect(filterGroupsParam.description).toContain('indexed bracket notation')
  })

  it('should replace inline managed ListParams query params with shared refs', async () => {
    vi.resetModules()

    vi.doMock('../../config', () => ({
      appConfig: { nodeEnv: 'dev' }
    }))

    const generatedSpec = {
      paths: {
        '/email-digest/schedulers': {
          get: {
            parameters: [
              { in: 'query', name: 'page' },
              { in: 'query', name: 'size' },
              { in: 'query', name: 'filter[]' },
              { in: 'query', name: 'filterGroups[]' },
              { in: 'query', name: 'tenantId' },
              { in: 'path', name: 'schedulerId', required: false },
              { $ref: '#/components/parameters/ListParamsSize' }
            ]
          }
        }
      }
    }

    vi.doMock('swagger-jsdoc', () => ({
      default: vi.fn().mockReturnValue(generatedSpec)
    }))

    const { swaggerSpec } = await import('../../config/swagger')

    const schedulersGetOperation = expectDefined(
      swaggerSpec.paths['/email-digest/schedulers']?.get,
      'Expected GET operation for /email-digest/schedulers in mocked spec'
    )

    const parameters = schedulersGetOperation.parameters as Array<{
      $ref?: string
      in?: string
      name?: string
    }>

    const queryNames = parameters
      .filter(param => param.in === 'query')
      .map(param => param.name)

    const refs = parameters
      .map(param => param.$ref)
      .filter((ref): ref is string => typeof ref === 'string')

    expect(queryNames).toContain('tenantId')
    expect(queryNames).not.toContain('page')
    expect(queryNames).not.toContain('size')
    expect(queryNames).not.toContain('filter[]')
    expect(queryNames).not.toContain('filterGroups[]')

    expect(refs).toContain('#/components/parameters/ListParamsTypeOffsetOnly')
    expect(refs).toContain('#/components/parameters/ListParamsPage')
    expect(refs).toContain('#/components/parameters/ListParamsSize')
    expect(refs).toContain('#/components/parameters/ListParamsFilter')
    expect(refs).toContain('#/components/parameters/ListParamsFilterGroups')
    expect(new Set(refs).size).toBe(refs.length)
  })
})

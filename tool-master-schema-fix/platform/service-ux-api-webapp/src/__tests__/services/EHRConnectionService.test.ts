import { vi } from 'vitest'
import { InternalServerError } from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { ATHENA_OAUTH_SCOPES } from '@/src/constants/athenaOauthScopes'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('EHRConnectionService', () => {
  const testEnvironment = createTestEnvironment()
  const service = testEnvironment.ehrConnectionService

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  describe('getConnectionsByIds', () => {
    it('returns an empty array without calling the gateway when no IDs are provided', async () => {
      const result = await service.getConnectionsByIds([])

      expect(result).toEqual([])
      expect(
        testEnvironment.spies.fetchClient.spyFor('post')
      ).not.toHaveBeenCalled()
    })

    it('de-duplicates and trims IDs, posts a single batch, and strips the time field', async () => {
      testEnvironment.spies.fetchClient.spyFor('post').mockResolvedValue({
        data: {
          connections: [
            { id: 'conn_1', type: 'sql', time: '00:00:00', config: {} },
            { id: 'conn_2', type: 'api', time: '00:00:00', config: {} }
          ]
        }
      })

      const result = await service.getConnectionsByIds([
        'conn_1',
        'conn_2',
        'conn_1',
        ''
      ])

      expect(
        testEnvironment.spies.fetchClient.spyFor('post')
      ).toHaveBeenCalledTimes(1)
      expect(
        testEnvironment.spies.fetchClient.spyFor('post')
      ).toHaveBeenCalledWith(
        expect.stringContaining(
          '/connection-manager/api/v1/connections/batch-get'
        ),
        { ids: ['conn_1', 'conn_2'] }
      )
      expect(result).toEqual([
        { id: 'conn_1', type: 'sql', config: {} },
        { id: 'conn_2', type: 'api', config: {} }
      ])
    })

    it('splits large ID sets into capped batches and aggregates the results', async () => {
      const ids = Array.from({ length: 1500 }, (_, index) => `conn_${index}`)

      testEnvironment.spies.fetchClient
        .spyFor('post')
        .mockResolvedValueOnce({
          data: { connections: [{ id: 'conn_0', type: 'sql', config: {} }] }
        })
        .mockResolvedValueOnce({
          data: { connections: [{ id: 'conn_1000', type: 'sql', config: {} }] }
        })

      const result = await service.getConnectionsByIds(ids)

      const postSpy = testEnvironment.spies.fetchClient.spyFor('post')
      expect(postSpy).toHaveBeenCalledTimes(2)
      expect(postSpy.mock.calls[0][1].ids).toHaveLength(1000)
      expect(postSpy.mock.calls[1][1].ids).toHaveLength(500)
      expect(result).toHaveLength(2)
    })

    it('throws when the gateway call fails', async () => {
      testEnvironment.spies.fetchClient
        .spyFor('post')
        .mockRejectedValue(new InternalServerError('gateway down'))

      await expect(service.getConnectionsByIds(['conn_1'])).rejects.toThrow(
        'gateway down'
      )
    })
  })

  describe('Athena OAuth2 scopes', () => {
    const baseConnection = createFixture(
      ConnectionDomain.validators.ConnectionDataSchema,
      { seed: 15101 }
    )

    const ATHENA_CONNECTION = {
      ...baseConnection,
      name: 'Athena API Connection',
      type: 'api',
      frequency: 'daily',
      config: {
        type: 'api',
        url: 'https://api.preview.platform.athenahealth.com/v1/195900',
        auth: {
          type: 'oauth2_client_credentials',
          token_url:
            'https://api.preview.platform.athenahealth.com/oauth2/v1/token',
          client_id: 'client-id',
          client_secret: 'client-secret',
          token_endpoint_auth_method: 'client_secret_basic',
          scopes: ['caller-supplied-scope']
        }
      }
    } satisfies ConnectionDomain.ConnectionData

    it('replaces caller-supplied scopes when creating an Athena connection', async () => {
      const connectionResponse = createFixture(
        ConnectionDomain.validators.ConnectionCreateResponseSchema,
        { seed: 15102 }
      )

      testEnvironment.spies.fetchClient.spyFor('post').mockResolvedValue({
        data: connectionResponse
      })

      await service.createConnection(ATHENA_CONNECTION)

      const [, body] =
        testEnvironment.spies.fetchClient.spyFor('post').mock.calls[0]

      expect(body.config.auth.scopes).toEqual(ATHENA_OAUTH_SCOPES)
    })

    it('applies the canonical scopes when testing an unsaved Athena connection', async () => {
      const testResponse = createFixture(
        ConnectionDomain.validators.ConnectionTestResponseSchema,
        { seed: 15103 }
      )

      testEnvironment.spies.fetchClient.spyFor('post').mockResolvedValue({
        data: testResponse
      })

      await service.testConnection({
        ...ATHENA_CONNECTION,
        config: {
          ...ATHENA_CONNECTION.config,
          auth: {
            ...ATHENA_CONNECTION.config.auth,
            scopes: undefined
          }
        }
      })

      const [, body] =
        testEnvironment.spies.fetchClient.spyFor('post').mock.calls[0]

      expect(body.config.auth.scopes).toEqual(ATHENA_OAUTH_SCOPES)
    })

    it('preserves scopes for non-Athena OAuth2 connections', async () => {
      const testResponse = createFixture(
        ConnectionDomain.validators.ConnectionTestResponseSchema,
        { seed: 15104 }
      )

      testEnvironment.spies.fetchClient.spyFor('post').mockResolvedValue({
        data: testResponse
      })

      const customScopes = ['custom/resource.read']

      await service.testConnection({
        ...ATHENA_CONNECTION,
        name: 'Custom API Connection',
        config: {
          ...ATHENA_CONNECTION.config,
          url: 'https://api.example.com/v1',
          auth: {
            ...ATHENA_CONNECTION.config.auth,
            token_url: 'https://auth.example.com/oauth/token',
            scopes: customScopes
          }
        }
      })

      const [, body] =
        testEnvironment.spies.fetchClient.spyFor('post').mock.calls[0]

      expect(body.config.auth.scopes).toEqual(customScopes)
    })
  })

  // -------------------------------------------------------------------------
  // API auth secret preservation — an update/test that sends an auth object
  // without its secret must have the stored secret merged back in, the same
  // way stored SQL/SMB passwords are preserved on partial updates.
  // -------------------------------------------------------------------------

  describe('API auth secret preservation', () => {
    const CONNECTION_ID = 'conn_api_1'
    const STORED_AUTH = {
      type: 'oauth2_client_credentials',
      token_url:
        'https://api.preview.platform.athenahealth.com/oauth2/v1/token',
      client_id: 'stored-client-id',
      client_secret: 'stored-secret',
      token_endpoint_auth_method: 'client_secret_basic'
    }
    const EXISTING_API_CONNECTION = {
      id: CONNECTION_ID,
      name: 'Athena API Connection',
      type: 'api',
      frequency: 'daily',
      config: {
        type: 'api',
        url: 'https://api.preview.platform.athenahealth.com/v1/195900',
        headers: { Accept: 'application/json' },
        auth: STORED_AUTH
      }
    }
    const UPDATED_AUTH_WITHOUT_SECRET = {
      type: 'oauth2_client_credentials' as const,
      token_url: 'https://api.platform.athenahealth.com/oauth2/v1/token',
      client_id: 'new-client-id',
      token_endpoint_auth_method: 'client_secret_basic' as const
    }

    function mockExistingConnection(connection: Record<string, unknown>) {
      testEnvironment.spies.fetchClient
        .spyFor('get')
        .mockResolvedValue({ data: connection })
    }

    describe('updateConnectionPartial', () => {
      it('carries the stored client_secret forward when the update auth omits it', async () => {
        mockExistingConnection(EXISTING_API_CONNECTION)
        testEnvironment.spies.fetchClient
          .spyFor('put')
          .mockResolvedValue({ data: EXISTING_API_CONNECTION })

        await service.updateConnectionPartial(CONNECTION_ID, {
          name: 'Athena API Connection',
          type: 'api',
          frequency: 'daily',
          config: {
            type: 'api',
            url: 'https://api.platform.athenahealth.com/v1/195900',
            auth: UPDATED_AUTH_WITHOUT_SECRET
          }
        })

        const putSpy = testEnvironment.spies.fetchClient.spyFor('put')
        expect(putSpy).toHaveBeenCalledTimes(1)
        const [, body] = putSpy.mock.calls[0]
        expect(body.config.auth).toEqual({
          ...UPDATED_AUTH_WITHOUT_SECRET,
          client_secret: 'stored-secret',
          scopes: ATHENA_OAUTH_SCOPES
        })
        expect(body.config.url).toBe(
          'https://api.platform.athenahealth.com/v1/195900'
        )
      })

      it('uses the client_secret from the update when one is provided', async () => {
        mockExistingConnection(EXISTING_API_CONNECTION)
        testEnvironment.spies.fetchClient
          .spyFor('put')
          .mockResolvedValue({ data: EXISTING_API_CONNECTION })

        await service.updateConnectionPartial(CONNECTION_ID, {
          name: 'Athena API Connection',
          type: 'api',
          frequency: 'daily',
          config: {
            type: 'api',
            url: 'https://api.platform.athenahealth.com/v1/195900',
            auth: {
              ...UPDATED_AUTH_WITHOUT_SECRET,
              client_secret: 'brand-new-secret'
            }
          }
        })

        const [, body] =
          testEnvironment.spies.fetchClient.spyFor('put').mock.calls[0]
        expect(body.config.auth.client_secret).toBe('brand-new-secret')
      })

      it('does not inject a stored secret when the auth type differs', async () => {
        mockExistingConnection({
          ...EXISTING_API_CONNECTION,
          config: {
            ...EXISTING_API_CONNECTION.config,
            auth: { type: 'bearer', token: 'legacy-token' }
          }
        })
        testEnvironment.spies.fetchClient
          .spyFor('put')
          .mockResolvedValue({ data: EXISTING_API_CONNECTION })

        await service.updateConnectionPartial(CONNECTION_ID, {
          name: 'Athena API Connection',
          type: 'api',
          frequency: 'daily',
          config: {
            type: 'api',
            url: 'https://api.platform.athenahealth.com/v1/195900',
            auth: UPDATED_AUTH_WITHOUT_SECRET
          }
        })

        const [, body] =
          testEnvironment.spies.fetchClient.spyFor('put').mock.calls[0]
        expect(body.config.auth).toEqual({
          ...UPDATED_AUTH_WITHOUT_SECRET,
          scopes: ATHENA_OAUTH_SCOPES
        })
      })

      it('keeps the stored auth object untouched when the update omits auth entirely', async () => {
        mockExistingConnection(EXISTING_API_CONNECTION)
        testEnvironment.spies.fetchClient
          .spyFor('put')
          .mockResolvedValue({ data: EXISTING_API_CONNECTION })

        await service.updateConnectionPartial(CONNECTION_ID, {
          name: 'Athena API Connection',
          type: 'api',
          frequency: 'daily',
          config: {
            type: 'api',
            url: 'https://api.platform.athenahealth.com/v1/195900'
          }
        })

        const [, body] =
          testEnvironment.spies.fetchClient.spyFor('put').mock.calls[0]
        expect(body.config.auth).toEqual({
          ...STORED_AUTH,
          scopes: ATHENA_OAUTH_SCOPES
        })
      })
    })

    describe('testConnectionWithPartialUpdate', () => {
      it('merges the stored client_secret into the tested config when the update auth omits it', async () => {
        mockExistingConnection(EXISTING_API_CONNECTION)
        testEnvironment.spies.fetchClient
          .spyFor('post')
          .mockResolvedValue({ data: { success: true, message: '' } })

        await service.testConnectionWithPartialUpdate(CONNECTION_ID, {
          config: {
            type: 'api',
            url: 'https://api.platform.athenahealth.com/v1/195900',
            auth: UPDATED_AUTH_WITHOUT_SECRET
          }
        })

        const postSpy = testEnvironment.spies.fetchClient.spyFor('post')
        expect(postSpy).toHaveBeenCalledTimes(1)
        const [url, body] = postSpy.mock.calls[0]
        expect(url).toContain('/connection-manager/api/v1/test-connection')
        expect(body.config.auth).toEqual({
          ...UPDATED_AUTH_WITHOUT_SECRET,
          client_secret: 'stored-secret',
          scopes: ATHENA_OAUTH_SCOPES
        })
      })
    })
  })
})

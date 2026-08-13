import { describe, expect, it } from 'vitest'
import { ConnectionResponseSchema } from '../entities'

// Regression: PATCH /api/connections/:id returned 500 "Response payload validation
// failed" because the connection-manager (Pydantic) serializes unset optional
// test-config fields as explicit null, and the response schema only allowed
// undefined for query/headers/assertions. The response schema must tolerate null.
const connectionManagerResponse = {
  id: 'DjBhI58Bk5ksxmNp8T8n',
  name: 'Athena API Connection',
  type: 'api',
  frequency: 'daily',
  created_at: '2026-07-01T10:00:00Z',
  updated_at: '2026-07-02T15:30:00Z',
  last_processed_at: null,
  error: null,
  config: {
    type: 'api',
    url: 'https://api.preview.platform.athenahealth.com/v1/195900',
    headers: { Accept: 'application/json' },
    auth: { type: 'none' },
    test: {
      method: 'GET',
      path: 'ping',
      query: null,
      headers: null,
      body: null,
      timeout_seconds: 10,
      expected_statuses: [200, 201, 202, 204],
      assertions: null
    }
  }
}

// oauth2 client-credentials auth: the connection-manager serializes its unset
// optional fields as null too. Not yet supported end-to-end, but the response
// schema must tolerate it for the roadmap.
const oauth2ConnectionManagerResponse = {
  id: 'DjBhI58Bk5ksxmNp8T8n',
  name: 'OAuth2 API Connection',
  type: 'api',
  frequency: 'daily',
  created_at: '2026-07-01T10:00:00Z',
  updated_at: '2026-07-02T15:30:00Z',
  last_processed_at: null,
  error: null,
  config: {
    type: 'api',
    url: 'https://api.example.com/v1',
    headers: null,
    auth: {
      type: 'oauth2_client_credentials',
      token_url: 'https://api.example.com/oauth2/token',
      client_id: 'client-123',
      client_secret: 'secret-456',
      token_endpoint_auth_method: 'client_secret_basic',
      scopes: null,
      audience: null,
      token_request_headers: null,
      token_request_fields: null
    },
    test: null
  }
}

describe('ConnectionResponseSchema — API test config null tolerance', () => {
  it('parses a connection-manager response with null test.query/headers/assertions', () => {
    const result = ConnectionResponseSchema.safeParse(connectionManagerResponse)
    expect(result.success).toBe(true)
  })

  it('parses an oauth2 response with null scopes/audience/token_request_* fields', () => {
    const result = ConnectionResponseSchema.safeParse(
      oauth2ConnectionManagerResponse
    )
    expect(result.success).toBe(true)
  })
})

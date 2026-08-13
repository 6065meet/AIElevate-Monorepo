import { describe, expect, it } from 'vitest'
import { getUpstreamValidationErrorCode } from './index'

describe('getUpstreamValidationErrorCode', () => {
  it('returns the upstream code_error when the payload matches the expected shape', () => {
    const error = {
      response: {
        data: {
          type: 'ValidationError',
          error: 'Validation error',
          meta: {
            upstreamPayload:
              '{"detail":{"code_error":"invalid_admin_email","detail":"Invalid es-admin-email."}}'
          }
        }
      }
    }

    expect(getUpstreamValidationErrorCode(error)).toBe('invalid_admin_email')
  })

  it('returns null when the upstream payload is missing or invalid', () => {
    expect(getUpstreamValidationErrorCode(null)).toBeNull()
    expect(getUpstreamValidationErrorCode({})).toBeNull()
    expect(
      getUpstreamValidationErrorCode({
        response: {
          data: {
            meta: {
              upstreamPayload: 'not-json'
            }
          }
        }
      })
    ).toBeNull()
  })
})

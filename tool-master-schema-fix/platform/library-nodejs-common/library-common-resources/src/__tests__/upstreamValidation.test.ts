import { describe, expect, it } from 'vitest'
import {
  getUpstreamValidationErrorCode,
  getUpstreamValidationErrorCodeFromResponseData
} from '../utils/parsers/upstreamValidation'

describe('upstreamValidation', () => {
  it('returns the upstream code_error from response data', () => {
    expect(
      getUpstreamValidationErrorCodeFromResponseData({
        meta: {
          upstreamPayload:
            '{"detail":{"code_error":"invalid_admin_email","detail":"Invalid es-admin-email."}}'
        }
      })
    ).toBe('invalid_admin_email')
  })

  it('returns the upstream code_error from an error envelope', () => {
    expect(
      getUpstreamValidationErrorCode({
        response: {
          data: {
            meta: {
              upstreamPayload:
                '{"detail":{"code_error":"invalid_admin_email","detail":"Invalid es-admin-email."}}'
            }
          }
        }
      })
    ).toBe('invalid_admin_email')
  })

  it('returns null when the payload is missing or invalid', () => {
    expect(getUpstreamValidationErrorCodeFromResponseData(null)).toBeNull()
    expect(
      getUpstreamValidationErrorCodeFromResponseData({
        meta: {
          upstreamPayload: 'not-json'
        }
      })
    ).toBeNull()
  })
})

import { normalizeClientIp } from '@/src/lib/normalizeClientIp'

describe('normalizeClientIp', () => {
  it('returns empty string when ip is undefined', () => {
    expect(normalizeClientIp(undefined)).toBe('')
  })

  it('maps ::1 to 127.0.0.1', () => {
    expect(normalizeClientIp('::1')).toBe('127.0.0.1')
  })

  it('maps ::ffff:127.0.0.1 to 127.0.0.1', () => {
    expect(normalizeClientIp('::ffff:127.0.0.1')).toBe('127.0.0.1')
  })

  it('keeps other addresses unchanged', () => {
    expect(normalizeClientIp('10.0.0.1')).toBe('10.0.0.1')
  })
})

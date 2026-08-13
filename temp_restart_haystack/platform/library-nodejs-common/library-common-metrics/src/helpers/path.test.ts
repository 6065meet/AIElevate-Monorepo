import { describe, expect, it } from 'vitest'
import { createRequest } from '../test-helpers/http'
import { defaultRouteLabeler } from './path'

describe('defaultRouteLabeler', () => {
  it('uses the first path segment', () => {
    const request = createRequest({ originalUrl: '/claims/123?expand=true' })

    expect(defaultRouteLabeler(request)).toBe('/claims')
  })

  it('uses root for empty path', () => {
    const request = createRequest({ originalUrl: '/' })

    expect(defaultRouteLabeler(request)).toBe('/')
  })
})

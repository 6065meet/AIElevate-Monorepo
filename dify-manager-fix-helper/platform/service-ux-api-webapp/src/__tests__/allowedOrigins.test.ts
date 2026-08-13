import { isAllowedOrigin } from '../lib/allowedOrigins'

test('isAllowedOrigin', () => {
  expect(isAllowedOrigin('http://localhost')).toBe(true)
  expect(isAllowedOrigin('http://localhost:3000')).toBe(true)
  expect(isAllowedOrigin('http://127.0.0.1')).toBe(true)
  expect(isAllowedOrigin('http://127.0.0.1/')).toBe(true)
  expect(isAllowedOrigin('http://127.0.0.1:80')).toBe(true)
  //false checks
  expect(isAllowedOrigin('http://localhostfoo.com')).toBe(false)
  expect(isAllowedOrigin('http:///127.0.0.10')).toBe(false)
})

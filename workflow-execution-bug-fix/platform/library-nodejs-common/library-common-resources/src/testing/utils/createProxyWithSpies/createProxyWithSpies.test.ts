import { describe, expect, it } from 'vitest'
import { createProxyWithSpies } from '.'

class User {
  id: number
  name: string
  email?: string

  constructor(id: number, name: string, email?: string) {
    this.id = id
    this.name = name
    this.email = email
  }

  greet(msg: string) {
    return `Hello ${this.name}, ${msg}`
  }
}

describe('createProxyWithSpies', () => {
  describe('property access spying', () => {
    it('should spy on property gets', () => {
      const user = new User(1, 'Alexis', 'alexis@ailevate.com')
      const {
        proxy,
        spies: { accessSpy, spyFor }
      } = createProxyWithSpies(user)

      const nameSpy = spyFor('name')

      expect(proxy.name).toBe('Alexis')

      expect(nameSpy).toHaveBeenCalledWith('Alexis')
      expect(accessSpy).toHaveBeenCalledWith({ kind: 'get', prop: 'name' })
    })

    it('should spy on property sets', () => {
      const user = new User(1, 'Alexis', 'alexis@ailevate.com')
      const {
        proxy,
        spies: { accessSpy, spyFor }
      } = createProxyWithSpies(user)

      const nameSpy = spyFor('name')
      const emailSpy = spyFor('email')

      // SET existing property
      proxy.name = 'Lex'
      expect(nameSpy).toHaveBeenCalledWith('Lex')
      expect(accessSpy).toHaveBeenCalledWith({
        kind: 'set',
        prop: 'name',
        value: 'Lex'
      })

      // SET optional property
      proxy.email = 'alexis@example.com'
      expect(emailSpy).toHaveBeenCalledWith('alexis@example.com')
      expect(accessSpy).toHaveBeenCalledWith({
        kind: 'set',
        prop: 'email',
        value: 'alexis@example.com'
      })
    })
  })

  describe('method spying', () => {
    it('should spy on method calls', () => {
      const user = new User(1, 'Alexis', 'alexis@ailevate.com')
      const {
        proxy,
        spies: { accessSpy, spyFor }
      } = createProxyWithSpies(user)

      const greetSpy = spyFor('greet')

      const result = proxy.greet('welcome!')

      expect(result).toBe('Hello Alexis, welcome!')
      expect(greetSpy).toHaveBeenCalledWith('welcome!')
      expect(accessSpy).toHaveBeenCalledWith({
        kind: 'call',
        prop: 'greet',
        args: ['welcome!'],
        result: 'Hello Alexis, welcome!'
      })
    })

    it('should allow method implementation mocking', () => {
      const user = new User(1, 'Alexis', 'alexis@ailevate.com')
      const {
        proxy,
        spies: { spyFor }
      } = createProxyWithSpies(user)

      const greetSpy = spyFor('greet')
      greetSpy.mockImplementation((msg: string) => `${msg}!!`)

      const result = proxy.greet('Hello mock')

      expect(result).toBe('Hello mock!!')
      expect(greetSpy).toHaveBeenCalledWith('Hello mock')
    })

    it('should return function spies that can be configured before first call', () => {
      const user = new User(1, 'Alexis', 'alexis@ailevate.com')
      const {
        proxy,
        spies: { spyFor }
      } = createProxyWithSpies(user)

      // Get spy before any interaction with the proxy
      const greetSpy = spyFor('greet')
      expect(greetSpy).toBeDefined()
      expect(greetSpy.mock.calls).toHaveLength(0)

      // Mock implementation before first call
      greetSpy.mockImplementation(() => 'mocked response')

      const result = proxy.greet('test')
      expect(result).toBe('mocked response')
    })
  })

  describe('spy management', () => {
    it('should clear all spies with mockClear', () => {
      const user = new User(1, 'Alexis', 'alexis@ailevate.com')
      const {
        proxy,
        spies: { accessSpy, spyFor, mockClear }
      } = createProxyWithSpies(user)

      const nameSpy = spyFor('name')
      const greetSpy = spyFor('greet')

      // Generate some calls
      proxy.name = 'test'
      proxy.greet('hello')

      expect(accessSpy).toHaveBeenCalled()
      expect(nameSpy).toHaveBeenCalled()
      expect(greetSpy).toHaveBeenCalled()

      // Clear all
      mockClear()

      expect(accessSpy).not.toHaveBeenCalled()
      expect(nameSpy).not.toHaveBeenCalled()
      expect(greetSpy).not.toHaveBeenCalled()
    })
  })
})

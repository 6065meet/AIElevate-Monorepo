import { createProxyWithSpies } from '@/src/lib/createProxyWithSpies'

describe('createProxyWithSpies', () => {
  class TestService {
    syncMethod(value: string): string {
      return `sync-${value}`
    }

    async asyncMethod(value: number): Promise<number> {
      return value * 2
    }

    methodWithMultipleArgs(arg1: string, arg2: number, arg3: boolean): string {
      return `${arg1}-${arg2}-${arg3}`
    }

    get propertyGetter(): string {
      return 'property-value'
    }
  }

  it('should create proxy for service', () => {
    const service = new TestService()
    const { proxy, spies } = createProxyWithSpies(service)

    expect(proxy).toBeDefined()
    expect(spies).toBeDefined()
    expect(typeof spies.spyFor).toBe('function')
  })

  it('should spy on sync methods', () => {
    const service = new TestService()
    const { proxy, spies } = createProxyWithSpies(service)

    const spy = spies.spyFor('syncMethod')
    spy.mockReturnValue('mocked-value')

    const result = proxy.syncMethod('test')

    expect(result).toBe('mocked-value')
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('test')
  })

  it('should spy on async methods', async () => {
    const service = new TestService()
    const { proxy, spies } = createProxyWithSpies(service)

    const spy = spies.spyFor('asyncMethod')
    spy.mockResolvedValue(100)

    const result = await proxy.asyncMethod(5)

    expect(result).toBe(100)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(5)
  })

  it('should spy on methods with multiple arguments', () => {
    const service = new TestService()
    const { proxy, spies } = createProxyWithSpies(service)

    const spy = spies.spyFor('methodWithMultipleArgs')
    spy.mockReturnValue('mocked')

    const result = proxy.methodWithMultipleArgs('hello', 42, true)

    expect(result).toBe('mocked')
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('hello', 42, true)
  })

  it('should allow implementation override', () => {
    const service = new TestService()
    const { proxy, spies } = createProxyWithSpies(service)

    const spy = spies.spyFor('syncMethod')
    spy.mockImplementation((value: string) => `custom-${value}`)

    const result = proxy.syncMethod('test')

    expect(result).toBe('custom-test')
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('should track call count correctly', () => {
    const service = new TestService()
    const { proxy, spies } = createProxyWithSpies(service)

    const spy = spies.spyFor('syncMethod')
    spy.mockReturnValue('mocked')

    proxy.syncMethod('first')
    proxy.syncMethod('second')
    proxy.syncMethod('third')

    expect(spy).toHaveBeenCalledTimes(3)
    expect(spy).toHaveBeenNthCalledWith(1, 'first')
    expect(spy).toHaveBeenNthCalledWith(2, 'second')
    expect(spy).toHaveBeenNthCalledWith(3, 'third')
  })

  it('should allow spy clearing', () => {
    const service = new TestService()
    const { proxy, spies } = createProxyWithSpies(service)

    const spy = spies.spyFor('syncMethod')
    spy.mockReturnValue('mocked')

    proxy.syncMethod('test')
    expect(spy).toHaveBeenCalledTimes(1)

    spy.mockClear()
    expect(spy).toHaveBeenCalledTimes(0)
  })

  it('should handle async method rejection', async () => {
    const service = new TestService()
    const { proxy, spies } = createProxyWithSpies(service)

    const spy = spies.spyFor('asyncMethod')
    spy.mockRejectedValue(new Error('async error'))

    await expect(proxy.asyncMethod(5)).rejects.toThrow('async error')
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('should create separate spies for different methods', () => {
    const service = new TestService()
    const { proxy, spies } = createProxyWithSpies(service)

    const syncSpy = spies.spyFor('syncMethod')
    const asyncSpy = spies.spyFor('asyncMethod')

    syncSpy.mockReturnValue('sync-mocked')
    asyncSpy.mockResolvedValue(999)

    expect(proxy.syncMethod('test')).toBe('sync-mocked')
    expect(syncSpy).toHaveBeenCalledTimes(1)
    expect(asyncSpy).toHaveBeenCalledTimes(0)
  })

  it('should pass through property access', () => {
    const service = new TestService()
    const { proxy } = createProxyWithSpies(service)

    expect(proxy.propertyGetter).toBe('property-value')
  })

  it('should handle undefined methods gracefully', () => {
    const service = new TestService()
    const { spies } = createProxyWithSpies(service)

    const spy = spies.spyFor('nonExistentMethod' as any)
    expect(spy).toBeDefined()
  })
})

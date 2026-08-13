import type { HttpRequest, InvocationContext } from '@azure/functions'
import httpTrigger from '../../internal/messageHandler'

jest.mock('../../internal/initialize', () => ({
  notificationApp: {
    requestHandler: jest
      .fn()
      .mockImplementation(async (_req, _res, callback) => {
        await callback({})
      })
  }
}))

jest.mock('../../teamsBot', () => ({
  TeamsBot: jest.fn().mockImplementation(() => ({
    run: jest.fn().mockResolvedValue(undefined)
  }))
}))

jest.mock('../../internal/responseWrapper', () => ({
  ResponseWrapper: jest.fn().mockImplementation((res: any) => ({
    body: 'test body',
    res
  }))
}))

describe('messageHandler httpTrigger', () => {
  let context: Partial<InvocationContext>
  let req: Partial<HttpRequest>

  beforeEach(() => {
    context = {
      invocationId: 'test-invocation-id',
      functionName: 'httpTrigger',
      extraInputs: {
        get: jest.fn()
      } as any,
      extraOutputs: {
        set: jest.fn()
      } as any
    }

    req = {
      method: 'GET',
      query: new URLSearchParams(),
      headers: new Headers(),
      url: 'http://localhost'
    }

    jest.clearAllMocks()
  })

  test('should execute without errors and return the response body', async () => {
    const result = await httpTrigger(
      req as HttpRequest,
      context as InvocationContext
    )
    expect(result).toEqual({ body: 'test body' })

    const { notificationApp } = require('../../internal/initialize')
    expect(notificationApp.requestHandler).toHaveBeenCalledWith(
      req,
      expect.any(Object),
      expect.any(Function)
    )
  })
})

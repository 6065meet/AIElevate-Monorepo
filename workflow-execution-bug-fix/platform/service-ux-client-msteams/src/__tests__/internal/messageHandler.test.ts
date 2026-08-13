import type { Context, HttpRequest } from '@azure/functions'
import httpTrigger from '../../internal/messageHandler'

jest.mock('../../internal/initialize', () => ({
  notificationApp: {
    requestHandler: jest.fn().mockImplementation(async (req, res, callback) => {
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
  let context: Partial<Context>
  let req: Partial<HttpRequest>

  beforeEach(() => {
    const mockLog = Object.assign(
      jest.fn((...args: any[]) => {}),
      {
        error: jest.fn(),
        warn: jest.fn(),
        info: jest.fn(),
        verbose: jest.fn()
      }
    )

    context = {
      res: {},
      log: mockLog
    }

    req = {
      method: 'GET',
      query: {},
      headers: {},
      url: 'http://localhost'
    }

    jest.clearAllMocks()
  })

  test('should execute without errors and return the response body', async () => {
    const result = await httpTrigger(context as Context, req as HttpRequest)
    expect(result).toEqual('test body')

    const { notificationApp } = require('../../internal/initialize')
    expect(notificationApp.requestHandler).toHaveBeenCalledWith(
      req,
      expect.any(Object),
      expect.any(Function)
    )
  })
})

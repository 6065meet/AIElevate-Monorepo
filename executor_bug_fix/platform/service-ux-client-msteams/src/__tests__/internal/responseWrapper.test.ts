import { ResponseWrapper } from '../../internal/responseWrapper'

describe('ResponseWrapper', () => {
  let functionResponse: any
  let responseWrapper: ResponseWrapper

  beforeEach(() => {
    functionResponse = {
      body: undefined,
      status: jest.fn().mockReturnValue('statusCalled')
    }
    responseWrapper = new ResponseWrapper(functionResponse)
    responseWrapper.headers = {}
  })

  test('constructor should initialize originalResponse and socket', () => {
    expect(responseWrapper.originalResponse).toEqual(functionResponse)
    expect(responseWrapper.socket).toBeUndefined()
  })

  test('end() should do nothing', () => {
    expect(() => responseWrapper.end('some argument')).not.toThrow()
    expect(responseWrapper.body).toBeUndefined()
  })

  test('header() should set header values', () => {
    responseWrapper.header('Content-Type', 'application/json')
    expect(responseWrapper.headers['Content-Type']).toBe('application/json')
  })

  test('send() should set body and update originalResponse.body', () => {
    responseWrapper.send('test body')
    expect(responseWrapper.body).toBe('test body')
    expect(functionResponse.body).toBe('test body')
  })

  test('status() should call originalResponse.status and return its result', () => {
    const result = responseWrapper.status(404)
    expect(functionResponse.status).toHaveBeenCalledWith(404)
    expect(result).toBe('statusCalled')
  })
})

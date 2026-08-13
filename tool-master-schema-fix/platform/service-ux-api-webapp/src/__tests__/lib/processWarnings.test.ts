import { EventEmitter } from 'node:events'
import { TestUtils } from '@/src/lib/tests/TestUtils'
import {
  logProcessWarning,
  registerProcessWarningLogging,
  resetProcessWarningLoggingForTesting
} from '../../lib/processWarnings'

describe('processWarnings', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    resetProcessWarningLoggingForTesting()
  })

  afterEach(() => {
    resetProcessWarningLoggingForTesting()
  })

  it('logs max listeners warnings with request and emitter details', () => {
    const errorSpy = testEnvironment.spies.logger.spyFor('error')
    const warnSpy = testEnvironment.spies.logger.spyFor('warn')

    const emitter = Object.assign(new EventEmitter(), {
      getHeader: (headerName: string) => {
        if (headerName === 'X-Request-Id') {
          return 'response-request-id'
        }

        if (headerName === 'ETag') {
          return 'W/"response-etag"'
        }

        if (headerName === 'Content-Type') {
          return 'application/json; charset=utf-8'
        }

        if (headerName === 'Set-Cookie') {
          return [
            'connect.sid=s%3Atest; Path=/; HttpOnly; Secure',
            'other.cookie=value; Path=/'
          ]
        }

        return undefined
      },
      req: {
        baseUrl: '/export',
        headers: {
          'if-none-match': 'W/"123-test-etag"',
          referer: 'https://app.staging-env.eng.ailevate.com/claim-flow/1',
          'user-agent': 'vitest-agent',
          'x-request-id': 'header-request-id'
        },
        method: 'POST',
        originalUrl: '/export/pdf:bulkDownload',
        path: '/pdf:bulkDownload',
        route: {
          methods: {
            post: true
          },
          path: '/pdf:bulkDownload'
        },
        socket: {
          remoteAddress: '127.0.0.1'
        },
        user: {
          user: {
            email: 'test@example.com'
          }
        }
      },
      statusCode: 202
    })

    function onExistingFinishListener() {}
    function onResponseClose() {}

    for (let index = 0; index < 11; index += 1) {
      emitter.on('finish', onExistingFinishListener)
    }

    emitter.on('close', onResponseClose)

    const warning = Object.assign(
      new Error(
        'Possible EventEmitter memory leak detected. 11 finish listeners added to [ServerResponse]. MaxListeners is 10. Use emitter.setMaxListeners() to increase limit'
      ),
      {
        count: 11,
        emitter,
        name: 'MaxListenersExceededWarning',
        stack: 'stack line 1\nstack line 2',
        type: 'finish'
      }
    )

    logProcessWarning(testEnvironment.logger, warning)

    expect(warnSpy).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'MaxListenersExceededWarning captured',
        requestId: 'response-request-id',
        userId: 'test@example.com',
        metadata: expect.objectContaining({
          emitter: expect.objectContaining({
            closeListenerCount: 1,
            finishListenerCount: 11,
            statusCode: 202,
            type: 'EventEmitter'
          }),
          request: expect.objectContaining({
            baseUrl: '/export',
            ifNoneMatch: 'W/"123-test-etag"',
            method: 'POST',
            originalUrl: '/export/pdf:bulkDownload',
            path: '/pdf:bulkDownload',
            remoteAddress: '127.0.0.1',
            referer: 'https://app.staging-env.eng.ailevate.com/claim-flow/1',
            requestId: 'response-request-id',
            routeMethods: ['post'],
            routePath: '/pdf:bulkDownload',
            userAgent: 'vitest-agent',
            userId: 'test@example.com'
          }),
          response: expect.objectContaining({
            contentType: 'application/json; charset=utf-8',
            etag: 'W/"response-etag"',
            hasSetCookie: true,
            setCookieCount: 2,
            setCookieNames: ['connect.sid', 'other.cookie']
          }),
          warning: expect.objectContaining({
            count: 11,
            listenerNames: expect.arrayContaining(['onExistingFinishListener']),
            message:
              'Possible EventEmitter memory leak detected. 11 finish listeners added to [ServerResponse]. MaxListeners is 10. Use emitter.setMaxListeners() to increase limit',
            name: 'MaxListenersExceededWarning',
            stack: 'stack line 1\nstack line 2',
            type: 'finish'
          })
        })
      })
    )
  })

  it('logs non-listener warnings at warn level', () => {
    const errorSpy = testEnvironment.spies.logger.spyFor('error')
    const warnSpy = testEnvironment.spies.logger.spyFor('warn')

    const warning = Object.assign(new Error('Something is deprecated'), {
      name: 'DeprecationWarning'
    })

    logProcessWarning(testEnvironment.logger, warning)

    expect(errorSpy).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Process warning captured',
        requestId: 'process-warning',
        metadata: expect.objectContaining({
          request: {},
          response: {},
          warning: expect.objectContaining({
            message: 'Something is deprecated',
            name: 'DeprecationWarning'
          })
        })
      })
    )
  })

  it('registers the warning handler only once', () => {
    const initialListenerCount = process.listenerCount('warning')

    registerProcessWarningLogging(testEnvironment.logger)
    registerProcessWarningLogging(testEnvironment.logger)

    expect(process.listenerCount('warning')).toBe(initialListenerCount + 1)
  })
})

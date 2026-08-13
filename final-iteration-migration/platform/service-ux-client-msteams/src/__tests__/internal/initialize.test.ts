import { startNotificationCronJob } from '../../dailyDigestNotification'
import { notificationApp } from '../../internal/initialize'
import { startServer } from '../../observability'

type MockedConversationBot = {
  notification: {
    enabled: boolean
  }
}

jest.mock('@microsoft/teamsfx', () => ({
  AgentBuilderCloudAdapter: {
    ConversationBot: jest.fn().mockImplementation(() => ({
      notification: {
        enabled: true
      }
    }))
  }
}))
jest.mock('../../dailyDigestNotification')
jest.mock('../../observability')

describe('initialize', () => {
  const originalEnv = process.env.NODE_ENV

  beforeEach(() => {
    jest.clearAllMocks()
  })

  afterAll(() => {
    process.env.NODE_ENV = originalEnv
  })

  it('should create ConversationBot with correct config', () => {
    const mockedApp = notificationApp as unknown as MockedConversationBot
    expect(mockedApp).toBeTruthy()
    expect(mockedApp.notification.enabled).toBe(true)
  })

  it('should not start services in test environment', () => {
    process.env.NODE_ENV = 'test'
    jest.isolateModules(() => {
      require('../../internal/initialize')
    })

    expect(startNotificationCronJob).not.toHaveBeenCalled()
    expect(startServer).not.toHaveBeenCalled()
  })

  it('should start services in non-test environment', () => {
    process.env.NODE_ENV = 'development'
    jest.isolateModules(() => {
      require('../../internal/initialize')
    })

    expect(startNotificationCronJob).toHaveBeenCalled()
    expect(startServer).toHaveBeenCalled()
  })
})

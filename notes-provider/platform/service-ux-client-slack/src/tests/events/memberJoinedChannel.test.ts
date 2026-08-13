import type {
  AllMiddlewareArgs,
  Context,
  SlackEventMiddlewareArgs
} from '@slack/bolt'
import type { MemberJoinedChannelEvent } from '@slack/types'
import { WebClient } from '@slack/web-api'
import memberJoinedChannelFunction from '../../events/memberJoinedChannel'

jest.mock('@slack/web-api', () => ({
  WebClient: jest.fn().mockImplementation(() => ({
    conversations: {
      info: jest.fn()
    },
    chat: {
      postMessage: jest.fn()
    }
  }))
}))

describe('memberJoinedChannelFunction', () => {
  const mockClient: WebClient = new WebClient()

  const mockContext: Context = {
    botUserId: 'B123456',
    isEnterpriseInstall: false
  }

  const mockEvent: MemberJoinedChannelEvent = {
    type: 'member_joined_channel',
    user: 'B123456',
    channel: 'C123456',
    channel_type: 'C',
    event_ts: '1234567890.123456',
    team: ''
  }

  const mockParam = {
    event: mockEvent,
    payload: {} as any, // as any to bypass type check for this test since it is not being used
    body: {} as any,
    client: mockClient,
    context: mockContext,
    logger: {} as any,
    next: {} as any
  } as SlackEventMiddlewareArgs & AllMiddlewareArgs

  beforeEach(() => {
    jest.clearAllMocks()
    ;(mockClient.conversations.info as jest.Mock).mockResolvedValue({
      channel: {
        name: 'general'
      }
    })
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('should throw an error if posting the message fails', async () => {
    ;(mockClient.chat.postMessage as jest.Mock).mockRejectedValueOnce(
      new Error('Failed to post message')
    )
    await expect(memberJoinedChannelFunction(mockParam)).rejects.toThrow(
      'Error: Failed to post message'
    )
  })

  it('should post a message when the bot joins a channel', async () => {
    await memberJoinedChannelFunction(mockParam)
    expect(mockClient.conversations.info).toHaveBeenCalledWith({
      channel: 'C123456'
    })
    expect(mockClient.chat.postMessage).toHaveBeenCalledWith({
      channel: 'C123456',
      text: "Hello World! I've just joined general!"
    })
  })

  it('should not post a message if the event user is not the bot', async () => {
    ;(mockParam.event as MemberJoinedChannelEvent).user = 'U123456'
    await memberJoinedChannelFunction(mockParam)
    expect(mockClient.conversations.info).toHaveBeenCalled()
    expect(mockClient.chat.postMessage).not.toHaveBeenCalled()
  })
})

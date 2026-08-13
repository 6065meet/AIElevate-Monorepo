import type {
  AllMiddlewareArgs,
  Context,
  SlackCommandMiddlewareArgs,
  SlashCommand
} from '@slack/bolt'
import echoCommand from '../../../events/commands/echo'

describe('echoCommand', () => {
  it('should acknowledge the command and respond with the command text', async () => {
    // Mock the SlackCommandMiddlewareArgs
    const mockAck = jest.fn()
    const mockRespond = jest.fn()
    const mockSay = jest.fn()
    const mockCommand: SlashCommand = {
      text: 'test command',
      token: '',
      command: '',
      response_url: '',
      trigger_id: '',
      user_id: 'command-user-id',
      user_name: '',
      team_id: '',
      team_domain: '',
      channel_id: '',
      channel_name: '',
      api_app_id: ''
    }

    const commandArgs: SlackCommandMiddlewareArgs = {
      command: mockCommand,
      ack: mockAck,
      respond: mockRespond,
      say: mockSay,
      body: {} as any, // as any to bypass type check for this test
      payload: {} as any
    }

    const contextArg: AllMiddlewareArgs = {
      context: { userId: 'context-user-id' } as Context,
      logger: {} as any,
      client: {} as any,
      next: {} as any
    }

    // Call the function
    await echoCommand({
      ...commandArgs,
      ...contextArg
    })

    // Assertions
    expect(mockAck).toHaveBeenCalled()
    expect(mockRespond).toHaveBeenCalledWith(
      'test command by <@context-user-id>'
    )
  })
})

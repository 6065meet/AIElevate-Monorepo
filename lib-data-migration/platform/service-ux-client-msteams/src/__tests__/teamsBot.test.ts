import { TeamsBot } from '../teamsBot'
import type { TurnContext } from 'botbuilder'

describe('TeamsBot', () => {
  let bot: TeamsBot
  let context: any

  beforeEach(() => {
    bot = new TeamsBot()

    context = {
      activity: {
        type: 'conversationUpdate',
        membersAdded: [{ id: 'newUser' }]
      },
      sendActivity: jest.fn()
    }
  })

  test('should send welcome message when a new member is added', async () => {
    await bot.run(context as TurnContext)

    expect(context.sendActivity).toHaveBeenCalledWith(
      expect.stringContaining(
        'I am designed to send you daily updates and alerts'
      )
    )
  })

  test('should not send a message if membersAdded is empty', async () => {
    context.activity.membersAdded = []

    await bot.run(context as TurnContext)

    expect(context.sendActivity).not.toHaveBeenCalled()
  })
})

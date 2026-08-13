import { TeamsActivityHandler } from '@microsoft/agents-hosting-extensions-teams'

export class TeamsBot extends TeamsActivityHandler {
  constructor() {
    super()

    this.onMembersAdded(async (context, next) => {
      const membersAdded = context.activity.membersAdded
      for (let cnt = 0; cnt < membersAdded.length; cnt++) {
        if (membersAdded[cnt].id) {
          await context.sendActivity(
            'Hi, I am the Revenue Recovery Notification Bot! I am designed to send you daily updates and alerts, so stay tuned!\n\n' +
              "Please note that I am a notification-only bot and you can't interact with me."
          )
          break
        }
      }
      await next()
    })
  }

  async run(context: any): Promise<void> {
    await super.run(context)
  }
}

import { BotBuilderCloudAdapter } from '@microsoft/teamsfx'
import ConversationBot = BotBuilderCloudAdapter.ConversationBot
import config from './config'
import { startNotificationCronJob } from '../dailyDigestNotification'
import { startServer } from '../observability'

export const notificationApp = new ConversationBot({
  adapterConfig: config,
  notification: {
    enabled: true
  }
})

if (process.env.NODE_ENV !== 'test') {
  startNotificationCronJob()
  startServer()
}

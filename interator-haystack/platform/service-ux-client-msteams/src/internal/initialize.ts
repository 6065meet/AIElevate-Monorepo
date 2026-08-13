import { AgentBuilderCloudAdapter } from '@microsoft/teamsfx'

import ConversationBot = AgentBuilderCloudAdapter.ConversationBot

import { startNotificationCronJob } from '../dailyDigestNotification'
import { startServer } from '../observability'
import config from './config'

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

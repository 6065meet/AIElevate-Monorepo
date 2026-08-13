import { app } from './app'

//EVENTS
import echoCommand from './events/commands/echo'
import memberJoinedChannelFunction from './events/memberJoinedChannel'

//SLASH COMMANDS
app.command('/echo', echoCommand)

//EVENTS
app.event('member_joined_channel', memberJoinedChannelFunction)
;(async () => {
  await app.start(process.env.PORT || 3000)
  app.logger.info('⚡️ Bolt app started')
})()

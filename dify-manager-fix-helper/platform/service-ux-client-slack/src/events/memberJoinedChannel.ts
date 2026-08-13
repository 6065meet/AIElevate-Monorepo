import type { SlackEventMiddlewareArgs, AllMiddlewareArgs } from '@slack/bolt'
import type { MemberJoinedChannelEvent } from '@slack/types'

const memberJoinedChannelFunction = async (
  param: SlackEventMiddlewareArgs & AllMiddlewareArgs
) => {
  const event: MemberJoinedChannelEvent =
    param.event as MemberJoinedChannelEvent
  const { client, context } = param
  const convo = (await client.conversations.info({ channel: event.channel }))
    .channel?.name

  if (context.botUserId === event.user) {
    try {
      await client.chat.postMessage({
        channel: event.channel,
        text: `Hello World! I've just joined ${convo}!`
      })
    } catch (error) {
      throw new Error(String(error))
    }
  }
}

export default memberJoinedChannelFunction

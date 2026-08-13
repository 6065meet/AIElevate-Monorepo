import type { AllMiddlewareArgs, SlackCommandMiddlewareArgs } from '@slack/bolt'

const echoCommand = async (
  param: SlackCommandMiddlewareArgs & AllMiddlewareArgs
) => {
  const { command, ack, respond, context } = param
  await ack()
  await respond(`${command.text} by <@${context.userId}>`)
}

export default echoCommand

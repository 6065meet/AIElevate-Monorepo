import type {
  HttpRequest,
  HttpResponseInit,
  InvocationContext
} from '@azure/functions'
import { TeamsBot } from '../teamsBot'
import { notificationApp } from './initialize'
import { ResponseWrapper } from './responseWrapper'

const httpTrigger = async (
  req: HttpRequest,
  _context: InvocationContext
): Promise<HttpResponseInit> => {
  const res = new ResponseWrapper({ body: '' })
  const teamsBot = new TeamsBot()
  // Cast req to any due to incompatibility between Azure Functions v4 HttpRequest and Bot Framework Request types
  await notificationApp.requestHandler(req as any, res, async context => {
    await teamsBot.run(context)
  })
  return { body: res.body }
}

export default httpTrigger

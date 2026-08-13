import { App, ExpressReceiver, LogLevel } from '@slack/bolt'
import 'dotenv/config'

//SERVICES
import {
  storeInstallation,
  fetchInstallation,
  deleteInstallation
} from './services/installationStoreService'

//ROUTES
import metrics from './routes/metrics'

const SCOPES = [
  'commands', //Allow the use of commands
  'chat:write', //Allow the bot to write to the channels,
  'channels:read', //Allow bot to read basic info about the public channel it joins, used to greet the channel when it is added
  'groups:read', //Allow bot to read basic info about the private channel it joins, used to greet the channel when it is added
  'mpim:read' ////Allow bot to read basic info about the dm it joins, used to greet the channel when it is added
]

export const receiver = new ExpressReceiver({
  signingSecret: String(process.env.SLACK_SIGNING_SECRET),
  clientId: process.env.SLACK_CLIENT_ID,
  clientSecret: process.env.SLACK_CLIENT_SECRET,
  stateSecret: process.env.SLACK_STATE_SECRET,
  scopes: SCOPES,
  installationStore: {
    storeInstallation: storeInstallation,
    fetchInstallation: fetchInstallation,
    deleteInstallation: deleteInstallation
  },
  installerOptions: {
    directInstall: true
  }
})

export const app = new App({
  //logLevel: LogLevel.DEBUG,
  receiver: receiver
})

// Middleware methods execute on every web request
receiver.router.use((req, res, next) => {
  app.logger.info(
    `Request URL at ${req.protocol}://${req.get('host')}${req.originalUrl} at: ${new Date().toUTCString()}`
  )
  next()
})

receiver.router.get('/metrics', metrics)

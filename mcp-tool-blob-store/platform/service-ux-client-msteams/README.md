# Revenue Recovery MS Teams Notification Bot
Copyright (C) 2025, Ailevate LLC

## Overview
The Revenue Recovery MS Teams Notification Bot is designed to deliver a daily digest of important information directly into a Teams channel or chat. This bot helps keep stakeholders informed with key metrics, reports, and notifications, ensuring everyone stays up to date.

## Features
- Sends a daily summary of relevant updates
- Integrates with Microsoft Teams channels, personal chats, and group chats
- Supports Adaptive Cards for rich message formatting
- Configurable to include various metrics and reports

## Prerequisites
Before setting up and deploying the bot, ensure you have the following:
- Node.js (version 20 LTS version is required)
- Microsoft Teams Developer Account
- Azure Subscription (for deployment)
- Visual Studio Code with Teams Toolkit extension installed

## Local Testing of Bot
To test the bot locally:
1. Clone the repository:
   ```sh
   git clone https://github.com/Ailevate-LLC/platform
   cd service-ux-client-msteams
   ```
2. Install dependencies:
   ```sh
   npm install
   ```
3. Install Teams Toolkit command line interface
   ```sh
   npm install -g @microsoft/teamsapp-cli
   ```
4. Connect teamsapp CLI to Azure and list available subscriptions
   ```sh
   teamsapp account login azure
   teamsapp account list
   # Your Microsoft 365 account is: <email>@ailevate.com.
   # Your Azure account is: <email>@ailevate.com. Your subscriptions are: [
   #   {
   #     "subscriptionId": "7c85ee7e-a3a7-4a96-8952-94b2ea0b1c95",
   #     "subscriptionName": "Dev Sub",
   #     "tenantId": "78e9dcbe-e650-488b-9f16-902c90e8ff5f"
   #   }
   # ]
   ```
5. Start the bot locally:
   ```sh
   teamsapp provision
   teamsapp deploy
   teamsapp preview  # within "manifest.json" you may need to manually set "id" (app ID) and "botId" that is outputted from the provision step above
   ```
6. Ensure the bot is added to your Microsoft Teams instance.
7. Verify that the bot sends a daily digest as expected.

## Deployment
To deploy the bot to Azure:
1. Provision resources:
   ```sh
   teamsapp provision
   ```
2. Deploy the bot:
   ```sh
   teamsapp deploy
   ```
3. Install and test the bot in Microsoft Teams.

## Dockerizing
To dockerize the bot, use the following available scripts via `npm run <script-name>`.
- `docker`: Rebuilds the docker image and container opening the result. This will take some time, as it has to create the image and install all the dependencies. Note: This command does not push the image to the repository - see `docker:tag` and `docker:push` below for those.
- `docker:stop`: Stops the docker container if it exists
- `docker:remove`: Removes the docker container if it exists
- `docker:build`: Builds the docker image
- `docker:run`: Stops the container and runs the docker image. Once this is done you should be able to view the app running in the docker container in a browser at `http://localhost/`
- `docker:logs`: View the logs of the docker container (call if container is running)
- `docker:tag`: Tags the dev docker image as latest
- `docker:push`: pushes the latest docker image to azure repository ailevate. Should be called after running `docker:tag`.

## Local testing of just the Web Server
To run the web server locally:
1.  make sure you have file env/.env.dev with at least:
   ```sh
   API_GATEWAY_URL=http://48.214.93.170:8000/
   ```
2. run the web server:
   ```sh
   npm run dev:webserv
   ```

## Troubleshooting
- Ensure the correct BOT_ID and APP_ID is set in manifest.json
- Ensure the bot is correctly installed in the Teams channel.
- If the bot is not updating after deployment, confirm that the version in the manifest matches the deployed version.

## Additional Resources
- [Microsoft Teams Developer Docs](https://learn.microsoft.com/en-us/microsoftteams/platform/)
- [Adaptive Cards Documentation](https://adaptivecards.io/)

For support, please contact the Ailevate customer experience development team.

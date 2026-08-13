# LOCAL TESTING SETUP

Ideally, there should be a 'master' slack app that is the publically distributed app for users. For local testing and development, you should create a new app so you can mess with the bot's settings if needed. 

Slack apps provide an "App Manifest" section where all of its configuration is captured in a JSON or YAML file, so you can copy this and replace your local dev/testing app with this. [LINK TO THE MANIFEST (CURRENTLY A TEST BOT FOR TESTING, NOT THE OFFICAL SLACK BOT)](https://app.slack.com/app-settings/T08GA8XV805/A08J471MEAX/app-manifest)

Otherwise, read `MANUAL CONFIGURATIONS` if you are creating the bot from scratch.

## 1. SETTING UP NGROK FOR LOCAL TESTING

The bot relies on making HTTP requests and there are several places on the slack website that need this url. If on local testing, setup and run [ngrok](https://ngrok.com/docs/getting-started/) on your local terminal. It should give a URL that ends with `.ngrok-free.app`. This will be your URL for local testing.

Note that the tutorial in step 3 tells you to run `ngrok http http://localhost:8080`, replace the 8080 in the command with whatever port you set in the .env file (or 3000 for the default)

Another note is that the URL changes if you stop ngrok at any time and run the command again, so it's recommended to run ngrok in a seperate terminal so it doesn't get messed with. This means if you do reset ngrok with a new URL, you must update the URLs in the slack app configurations too. A relatively quick way is to go to the slack app settings and scroll down on the left to `App Manifest` and update the JSON file there. Example down below in step 5 of `CREATING A NEW APP` 

## 2. CREATING A NEW APP

1. Login to slacks and head to https://api.slack.com/apps
2. Click `Create New App`
3. Click `From a manifest`
4. Select the testing workspace
5. Replace the JSON or YAML with the manifest from above and change the following:
  - The bot name so it's clear this is a test bot
  - the base URLs fields. It will have 'url' in the name of the field. Be sure to replace only the base URL and keep the path. Examples:
    - Under `oauth_config.redirection_urls`, replace `https://first-url.ngrok-free.app/slack/oauth_redirect` to `https://your-local-ngrok-url.ngrok-free.app/slack/oauth_redirect`
6. Click create and the app should be created.

## 3. INITIALIZING THE APP

After creating the local app and installing with `npm install`, you also need to create an .env file using the .env.template file.

Navigate to the bot's information at [api.slacks.com](https://api.slack.com/apps) and click on the bot. For `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, and, `SLACK_SIGNING_SECRET`, their token should be under `Basic Information` > `App Credentials`.

`SLACK_STATE_SECRET` is a verification token that slack uses to authenticate incoming HTTP requests. It can be any random string that you come up with. [Read more here.](https://github.com/slackapi/bolt-js/issues/701#issuecomment-738180349)

At this point, you can run `npm run dev` to start it up.

## 4. INSTALLING THE BOT INTO LOCAL WORKSPACE

If ngrok is properly setup and the URLs are set, go to the ngrok URL + `/slack/install`. It should ask which workspace you want to add the bot to. Add it to your local testing workspace and click allow.

# MANUAL CONFIGURATIONS

These are manual configurations to keep in mind when adding/updating/removing features of the bot, including commands it can do and permissions for actions

## Redirect URLs

`Features` > `OAuth & Permissions` > `Redirect URLs`

This is needed for slacks to redirect after installing. Be sure to add `/slack/oauth_redirect` right after the URL.

Example: `https://c6c1-71-176-223-85.ngrok-free.app/slack/oauth_redirect`

## Slash Commands

`Features` > `Slash Commands`

Each Slash requires a request URL. Be sure to add `/slack/events` right after the url

Example: `https://c6c1-71-176-223-85.ngrok-free.app/slack/events`

## SCOPES

In the `app.ts` file, there is a constant named `SCOPES` which is an array of strings that give the app what permissions it can do at the installation stage. If adding, updating, or removing features that requires permissions, be sure to update this. Slack permission scopes follow the principal of least privilege access

# SCRIPTS

- `dev`: Start the development server.
- `build`: Build the application for production.
- `start`: Build and run the application for production.
- `biome`: Format the code using the biome.json file
- `test`: Runs all the unit tests and watches for changes to re-execute them. **Note:** `npm t` is an alias for `npm run test`
- `test:coverage`: Runs all the unit tests and reports coverage information. Aliased as `coverage`. **Note:** Coverage can be viewed using `open coverage/index.html`
- `docker`: Rebuilds the docker image and container opening the result. This will take some time, as it has to create the image and install all the dependencies. **Note:** This command does not push the image to the repository - see `docker:tag` and `docker:push` below for those.
- `docker:stop`: Stops the docker container if it exists
- `docker:remove`: Removes the docker container if it exists
- `docker:build`: Builds the docker image
- `docker:run`: Stops the container and runs the docker image. Once this is done you should be able to view the app running in the docker container in a browser at [http://localhost/](http://localhost/)
- `docker:logs`: View the logs of the docker container (call if container is running)
- `docker:tag`: Tags the dev docker image as `latest`
- `docker:push`: pushes the `latest` docker image to azure repository acrplatformagent.azurecr.io. Should be called after running `docker:tag`. 






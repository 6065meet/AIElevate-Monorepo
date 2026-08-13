# [Ai]levate Design System

[Ai]levate Design System is available under the ailevate-proprietary license. See the [LICENSE](https://github.com/Ailevate-LLC/design-system/blob/main/LICENSE) file for more info.

[Ai]levate Design System is a themeable Design System for **React** applications.

It provides flexible variant properties and theming tailored to each [Ai]levate product. Built with React/MobX and strong typing, it ensures reliability.

See documentation in the [Platform Engineering Confluence space](https://ailevate.atlassian.net/wiki/x/KwBeBQ).

## Prerequisites

1. This project defines `@ailevate/design-system`, a package in the Ailevate private npm repository. To be able to publish new versions of this npm package, you will need to configure a personal authorization token for this private repository: [NPM Registry Authentication](https://ailevate.atlassian.net/wiki/spaces/eng/pages/103645191/NPM+Registry+Authentication)
2. [git](https://git-scm.com/) is required to clone the repository
3. [Node.js](https://nodejs.org/) is required to install npm packages
4. [Docker](https://www.docker.com/) is required to run the docker scripts.
5. [pre-commit](https://pre-commit.com/) is required to run the 'precommit:install' script that ensures the 'precommit' script will run whenever you try to commit changes to git

## Scripts

- `dev:install` : Runs playwright:install and precommit:install
- `playwright:install` : Installs playwright locally
- `precommit:install` : Installs github [pre-commit](https://pre-commit.com/) hook
- `test` : Runs the full local test suite (`test:unit` then `test:sb`)
- `test:unit` : Runs unit tests only (Vitest `unit` project)
- `test:sb` : Runs Storybook interaction tests (Vitest `storybook` project)
- `test:coverage` | `coverage` : Runs all the storybook tests and produces a code coverage report.
- `storybook` | `dev` : Runs storybook in dev mode
- `build:storybook` : Builds storybook to `/storybook-static`
- `build:storybook:gh` : Builds storybook to `../docs` (for GitHub pages)
- `build` : Runs a build to `/dist`. Run this before publishing to npm!
- `check:code` : Runs typescript compiler on the code
- `lint:code` : Runs `biome check --fix` (usually run during call to `precommit`)
- `format:code` : Runs `biome format ./src --fix` (usually run during call to `precommit`)
- `precommit` : Performs all standard linting/formatting of code. Should be added as a pre-commit hook
- `figma:import-lucide-icons` : generates figma-connect code for **lucide-react** icons in a new file `icons-lucide.figma.tsx` (ignored by .gitignore because we don't want this running every time we publish to figma, due to the number of icons)
- `figma:import-icona-icons` : generates figma-connect code for **custom** icons. Creates/updates `icons-icona.figma.tsx` which will be executed when running `figma:publish`
- `figma:publish` : Publishes all code connect scripts (`*.figma.tsx,*.figma.jsx`) to figma.
- `npm:publish` : Standard way to publish to npm - it first runs the `build` script, then it runs `npm publish`. Be sure you have tested the project both in storybook and as a local npm package in another project before publishing. You will also need to bump the version number (and update CHANGELOG.md) before running this command.
- `docker`: Rebuilds the docker image and container (image is **acrplatformagent.azurecr.io/ailevate-design-system** and container is **ailevate-design-system**), opening the result. This will take some time, as it has to create the image and install all the dependencies. **Note:** This command does not push the image to the repository - see `docker:tag` and `docker:push` below for those.
- `docker:stopContainer`: Stops the docker container if it exists
- `docker:removeContainer`: Removes the docker container if it exists
- `docker:build`: Builds the docker image
- `docker:run`: Stops the container and runs the docker image. Once this is done you should be able to view the app running in the docker container in a browser at [http://localhost/](http://localhost/)
- `docker:logs`: View the logs of the docker container (call if container is running)
- `docker:tag`: Tags the dev docker image as `latest`
- `docker:push`: pushes the `latest` docker image to azure repository acrplatformagent.azurecr.io. Should be called after running `docker:tag`. **Important:** Requires you to be logged into azure (command: `az login` ) with the proper subscription (check with the team for this), with the Azure Container Registry set via: `az acr login --name acrplatformagent`. You will may also need proper permissions set for this action on your azure account.

**NOTE:**: Custom icons are all `icona-` components found in the `icona-frame`layer in the design system figma file. Please see [Convert Figma Icons to React Components](https://ailevate.atlassian.net/wiki/spaces/eng/pages/133627916/Design+System+Convert+Figma+Icons+to+React+Components)

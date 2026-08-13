# service-ux-processing

A data processing service that will offload data processing such as CSV parsing from the middleware.

---

## Features

- **Express**: A simple framework great for creating REST services, built with Node.js. See [expresjs.com](https://expressjs.com/)
- **Jest**: Unit testing framework
- **Biome**: Unified linter and formatter.
- **Docker**: For portable, consistent, and scalable deployment of package across different environments. Recommend installing the desktop application, see [docker.com](https://www.docker.com/)

---

## Prerequisites

1. [git](https://git-scm.com/) is required to clone the repository
2. [Node.js](https://nodejs.org/) is required to install npm packages and run express
3. [Docker](https://www.docker.com/) is required to run the docker scripts.
4. [pre-commit](https://pre-commit.com/) is required to run the `dev:install` script that ensures the `precommit` script will run whenever you try to commit changes to git.

## Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/Ailevate-LLC/platform.git
   cd platform/service-ux-processing
   ```

2. Create .env file by copying over .env.template and update accordingly

   ```bash
   cp .env.template .env
   ```

3. Install dependencies:
   ```bash
   npm ci
   ```

---

## Scripts

- `dev:install` : Installs the pre-commit
- `check:code`: Type-check the project.
- `format:code`: Format the codebase using Biome.
- `lint:code`: Lint and fix issues in the codebase.
- `precommit`: Runs type-checking, formatting, and linting before commits.
- `build`: Build the application for production.
- `start:prod` | `prod`: Serve the production build on http://localhost:4001 (must build to `/dist` first using `build` script)
- `dev`: Start the development server on http://localhost:4001 and watches for changes to code.
- `test`: Runs all the unit tests and watches for changes to re-execute them. **Note:** `npm t` is an alias for `npm run test`
- `test:coverage` | `coverage`: Runs all the unit tests and reports coverage information.
- `docker`: Rebuilds the docker image and container (image is **acrplatformagent.azurecr.io/service-ux-processing** and container is **service-ux-processing**), opening the result. This will take some time, as it has to create the image and install all the dependencies. **Note:** This command does not push the image to the repository - see `docker:tag` and `docker:push` below for those.
- `docker:stopContainer`: Stops the docker container if it exists
- `docker:removeContainer`: Removes the docker container if it exists
- `docker:build`: Builds the docker image
- `docker:run`: Stops the container and runs the docker image. Once this is done you should be able to view the app running in the docker container in a browser at [http://localhost:4001](http://localhost:4001)
- `docker:logs`: View the logs of the docker container (call if container is running)
- `docker:tag`: Tags the dev docker image as `latest`
- `docker:push`: pushes the `latest` docker image to azure repository acrplatformagent.azurecr.io. Should be called after running `docker:tag`. **Important:** Requires you to be logged into azure (command: `az login` ) with the proper subscription (check with the team for this), with the Azure Container Registry set via: `az acr login --name acrplatformagent`. You will may also need proper permissions set for this action on your azure account.

---

## Development Workflow

1. Go to the main branch if you're not already there `git checkout main`
2. Ensure you have the latest by doing a pull: `git pull`
3. Make sure you do not have any local changes by checkings status: `git status`
4. Create a new branch for your ticket using `git checkout -b AI-XXX-my-feature-branch`
5. Start the development server: `npm run dev`.
**NOTE:** If you want to use mocked data instead of real fetch calls to the ai-gateway, be sure to have an .env file copied from the template and set MOCK_DATA=TRUE
6. Make your changes to the code and test the REST service (for example, with your webapp - you may also wish to test with something like [postman](https://www.postman.com/) )
7. Ensure code quality with `npm run precommit`. This uses biome --fix, so if there are changes, be sure to retest the application before proceeding.
8. Build the application for production: `npm run build`.
9. Once you're done making edits, add all your changes: `git add -A`
10. Do a git status to ensure all your changes are in, and none that you do not want have been added: `git status`
11. Commit your changes: `git commit -m "Your Message"`
12. Push your committed changes to the server: `git push`.
13. Once all commits look good, go to github and create a Pull Request (PR) to merge this feature branch into the main branch

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

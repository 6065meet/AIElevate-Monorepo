# Use the official Node.js image as the base image.
# Keep this in sync with `nodeVersion` in service-ux-report-generator.ci.yaml so
# the CI agent and the image resolve dependencies with the same npm.
FROM node:22.21.1-alpine

# Install dependencies required for Puppeteer in Alpine
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    freetype-dev \
    harfbuzz \
    ca-certificates \
    ttf-freefont

# Tell Puppeteer to use the installed Chromium
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# Set the working directory in the container
WORKDIR /usr/src/service-ux-report-generator

# Create library directory structure
RUN mkdir -p /usr/src/library-nodejs-common

# Copy the library dependencies from parent directory
COPY library-nodejs-common/library-common-resources /usr/src/library-nodejs-common/library-common-resources
COPY library-nodejs-common/library-common-metrics /usr/src/library-nodejs-common/library-common-metrics
COPY library-nodejs-common/library_front_logging /usr/src/library-nodejs-common/library_front_logging
COPY library-nodejs-common/library_front_tracing /usr/src/library-nodejs-common/library_front_tracing

# Build the tracing library first
WORKDIR /usr/src/library-nodejs-common/library_front_tracing
RUN npm ci && npm run build

# Build the logging library
WORKDIR /usr/src/library-nodejs-common/library_front_logging
RUN npm ci && npm run build

# Install deps of library-common-resources - No need to build this one as the service targets sources directly with Typescript aliases
WORKDIR /usr/src/library-nodejs-common/library-common-resources
RUN npm ci

# Install deps of library-common-metrics - No need to build this one as the service targets sources directly with Typescript aliases
WORKDIR /usr/src/library-nodejs-common/library-common-metrics
RUN npm ci

# Go back to app directory
WORKDIR /usr/src/service-ux-report-generator

# Copy package.json and package-lock.json to the working directory
COPY service-ux-report-generator/package*.json ./

# Install the npm dependencies first (this will install from local library)
RUN npm ci

# Copy the rest of the application code to the working directory
COPY service-ux-report-generator/ .

# delete existing /dist folder
RUN rm -rf /usr/src/service-ux-report-generator/dist

# Build the service
RUN npm run build

# Expose the port the app runs on
EXPOSE 4000

# Define the command to run the app
CMD ["node", "dist/service-ux-report-generator/src/index.js"]

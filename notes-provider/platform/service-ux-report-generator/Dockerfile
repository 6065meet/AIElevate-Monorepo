# Use the official Node.js image as the base image
FROM node:23.8-alpine

# Set the working directory in the container
WORKDIR /usr/src/app

# Create library directory structure
RUN mkdir -p /usr/src/library-nodejs-common

# Copy the library dependencies from parent directory
COPY library-nodejs-common/library-common-resources /usr/src/library-nodejs-common/library-common-resources
COPY library-nodejs-common/library-common-metrics /usr/src/library-nodejs-common/library-common-metrics
COPY library-nodejs-common/library_front_logging /usr/src/library-nodejs-common/library_front_logging
COPY library-nodejs-common/library_front_tracing /usr/src/library-nodejs-common/library_front_tracing

# Build the common resources library first
WORKDIR /usr/src/library-nodejs-common/library-common-resources
RUN npm ci

# Build the common metrics library
WORKDIR /usr/src/library-nodejs-common/library-common-metrics
RUN npm ci

# Build the logging library
WORKDIR /usr/src/library-nodejs-common/library_front_logging
RUN npm ci && npm run build

# Build the tracing library
WORKDIR /usr/src/library-nodejs-common/library_front_tracing
RUN npm ci && npm run build

# Go back to app directory
WORKDIR /usr/src/app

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

# Copy package.json and package-lock.json to the working directory
COPY service-ux-report-generator/package*.json /usr/src/app/

# Install the npm dependencies (this will install from local library)
RUN npm ci

# Copy the rest of the application code to the working directory
COPY service-ux-report-generator/ /usr/src/app/

# Delete existing /dist folder if it exists
RUN rm -rf /usr/src/app/dist

# Build the TypeScript code
RUN npm run build

# Expose the port the app runs on (default is 4000 according to configuration)
EXPOSE 4000

# Define the command to run the app
CMD ["npm", "start"]

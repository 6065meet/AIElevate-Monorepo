# Use the official Node.js image as the base image
FROM node:23.8-alpine

# Set the working directory in the container
WORKDIR /usr/src/service-ux-processing

# Create library directory structure
RUN mkdir -p /usr/src/library-nodejs-common

# Copy the library dependencies from parent directory
COPY library-nodejs-common/library_front_tracing /usr/src/library-nodejs-common/library_front_tracing
COPY library-nodejs-common/library_front_logging /usr/src/library-nodejs-common/library_front_logging
COPY library-nodejs-common/library-common-resources /usr/src/library-nodejs-common/library-common-resources
COPY library-nodejs-common/library-common-metrics /usr/src/library-nodejs-common/library-common-metrics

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
WORKDIR /usr/src/service-ux-processing

# Copy package.json and package-lock.json to the working directory
COPY service-ux-processing/package*.json ./

# Install the npm dependencies first (this will install from local library)
RUN npm ci

# Copy the rest of the application code to the working directory
COPY service-ux-processing/ .

# delete existing /dist folder
RUN rm -rf /usr/src/service-ux-processing/dist

# Build the service
RUN npm run build

# Copy the .env.template file to .env
COPY service-ux-processing/.env.template /usr/src/service-ux-processing/.env

# Expose the port the app runs on
EXPOSE 4001

# Define the command to run the app
CMD ["node", "dist/service-ux-processing/src/index.js"]

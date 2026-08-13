ARG NODE_VERSION=22.14.0

# Use the official Node.js image as the base image
FROM node:${NODE_VERSION}-alpine

# Set the working directory in the container
WORKDIR /usr/src/app

# Copy package.json and package-lock.json to the working directory
COPY package*.json ./

# Install the npm dependencies
RUN npm ci

# Copy the rest of the application code to the working directory
COPY . ./

#Fake ENV variables for the sake of being able to run the docker container
ENV SLACK_CLIENT_ID="FAKE_CLIENT_ID"
ENV SLACK_CLIENT_SECRET="FAKE_CLIENT_SECRET"
ENV SLACK_SIGNING_SECRET="FAKE_SIGNING_SECRET"
ENV SLACK_STATE_SECRET="FAKE_STATE_SECRET"

# Expose the port the app runs on
EXPOSE 3000

# Define the command to run the app
CMD ["npm", "start"]


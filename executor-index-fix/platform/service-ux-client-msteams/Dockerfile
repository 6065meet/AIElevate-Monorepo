ARG NODE_VERSION=22.14.0

# Use the official Node.js image as the base image
FROM node:${NODE_VERSION}-alpine

# Set the working directory in the container
WORKDIR /usr/src/app

# Copy package.json and package-lock.json to the working directory
COPY package*.json ./

# Install the npm dependencies
RUN npm ci --production

# Copy the rest of the application code to the working directory
COPY . ./

# Expose the port your bot listens on
EXPOSE 3000

# Define the command to run the app
CMD ["npm", "start"]

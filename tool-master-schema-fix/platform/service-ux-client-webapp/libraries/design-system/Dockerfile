# Use the official Node.js image as the base image
FROM node:23-alpine

# Set the working directory in the container
WORKDIR /app

# Copy only package*.json files first
COPY package*.json /app/

# Install the npm dependencies
RUN npm ci

# Copy the rest of the application files
COPY . /app/

# build the app, and remove dependencies at the end
RUN npm run build:storybook && rm -fr node_modules

# Base Image
FROM nginx:alpine

# Copy the contents of the /app/storybook-static folder to the default Nginx public folder
COPY --from=0 /app/storybook-static /usr/share/nginx/html

# Copy the Nginx configuration file to the default Nginx configuration folder
COPY --from=0 /app/nginx.conf /etc/nginx/conf.d/default.conf

# Expose Nginx Port
EXPOSE 80

# Start NginxService
CMD ["nginx", "-g", "daemon off;"]

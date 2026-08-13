# check=skip=SecretsUsedInArgOrEnv

# Base Image
FROM nginx:alpine

# Build arguments
ARG NPM_USER
ARG NPM_TOKEN1
ARG NPM_EMAIL
ARG CODECOV_TOKEN
ARG BRANCH_NAME
ARG BUILD_BUILDID
ARG BUILD_BUILDNUMBER
ARG BUILD_SOURCEBRANCH
ARG BUILD_SOURCEVERSION
ARG BUILD_REPOSITORY_NAME
ARG SYSTEM_TEAMFOUNDATIONSERVERURI
ARG SYSTEM_TEAMPROJECT

# Copy the contents of the /app/dist folder to the default Nginx public folder
COPY service-ux-client-webapp/dist /usr/share/nginx/html

# Copy the Nginx configuration file to the default Nginx configuration folder
COPY service-ux-client-webapp/nginx.build.conf /etc/nginx/conf.d/default.conf

# Expose Nginx Port
EXPOSE 80

# Start NginxService
CMD ["nginx", "-g", "daemon off;"]

# Stage 1, the kitchen: Node and all packages, only needed to build.
FROM node:24-slim AS build
WORKDIR /app
# Package files first. This layer is reused until your dependencies change.
COPY package.json package-lock.json ./
RUN npm ci
# Source code last, because it changes most often.
COPY . .
RUN npm run build

# Stage 2, the cake: a small web server and the finished files. No Node, no source.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY --from=build /app/dist /usr/share/nginx/html
# This image already runs as a normal user and listens on 8080.
EXPOSE 8080

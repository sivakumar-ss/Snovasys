# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .
# VITE_API_BASE_URL must be provided at build time.
# VITE_ALLOW_LOCALHOST_API is only for the local Docker Compose frontend.
ARG VITE_API_BASE_URL
ARG VITE_ALLOW_LOCALHOST_API
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_ALLOW_LOCALHOST_API=${VITE_ALLOW_LOCALHOST_API}
RUN npm run build

FROM nginx:1.27-alpine AS runtime
WORKDIR /usr/share/nginx/html

COPY --from=build /app/dist ./
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

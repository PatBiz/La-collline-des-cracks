# Front-end image: builds the Angular app, then serves it with an unprivileged nginx
# that also forwards /api/... to the backend container (see nginx/default.conf).

# ---- 1. Build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

# ---- 2. Serve ----
FROM nginxinc/nginx-unprivileged:alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/LeMuseeDesCracks/browser /usr/share/nginx/html
EXPOSE 8080

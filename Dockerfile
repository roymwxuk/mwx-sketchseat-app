FROM node:22-alpine AS build
WORKDIR /build
COPY package.json build.mjs ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /build/dist /usr/share/nginx/html

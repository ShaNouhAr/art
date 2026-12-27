# Compile l'application, puis la sert avec nginx.
FROM node:24-alpine AS b
WORKDIR /s
COPY tools/package.json tools/package-lock.json tools/
RUN cd tools && npm ci --no-audit --no-fund
COPY tools/build.mjs tools/badges.mjs tools/espeak.mjs tools/
COPY static static
COPY src src
RUN node tools/build.mjs
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=b /s/stage /usr/share/nginx/html

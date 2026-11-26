FROM node:22-alpine AS builder
COPY --from=oven/bun:1.4.5-alpine /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app

COPY package.json bun.lock ./
COPY shared/package.json ./shared/
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

RUN bun install --frozen-lockfile

COPY shared ./shared
COPY backend ./backend
COPY frontend ./frontend

RUN bun run --filter @taki/shared build
RUN bun run --filter taki build
RUN bun run --filter taki-backend build
# Production dependencies only; the workspace link to shared becomes a real copy for the runtime image
RUN rm -rf node_modules */node_modules  && bun install --frozen-lockfile --production --linker hoisted --ignore-scripts --filter taki-backend  && rm -rf node_modules/@taki/shared  && mkdir -p node_modules/@taki/shared  && cp -r shared/package.json shared/dist node_modules/@taki/shared/

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/backend/dist ./dist
COPY --from=builder /app/frontend/build ./static
COPY --from=builder /app/backend/package.json ./
ENV PORT=8080
EXPOSE 8080
CMD ["node", "dist/server.js"]

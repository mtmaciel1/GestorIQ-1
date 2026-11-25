FROM node:24-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm,id=gestoriq-npm,sharing=locked npm ci --omit=dev --prefer-offline --no-audit --no-fund

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=dependencies /app/node_modules ./node_modules
COPY src ./src
COPY command.js ./
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]

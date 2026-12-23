FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm test && npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && mkdir -p data/recipes && chown -R node:node data
COPY server ./server
COPY --from=build /app/dist ./dist
COPY scripts/smoke.mjs ./scripts/smoke.mjs
USER node
EXPOSE 3001
CMD ["node", "server/index.js"]

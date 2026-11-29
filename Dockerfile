# Stage 1: build the web app
FROM node:20-slim AS web-build
WORKDIR /app/web
COPY web/package.json web/package-lock.json* ./
RUN npm ci
COPY web/ ./
RUN npm run build

# Stage 2: server + static files
FROM node:20-slim AS server
WORKDIR /app
ENV NODE_ENV=production TZ=Asia/Kolkata DATA_DIR=/app/data
COPY server/package.json server/package-lock.json* ./server/
WORKDIR /app/server
RUN npm ci --omit=dev
COPY server/ ./
COPY --from=web-build /app/web/dist ./public
EXPOSE 3000
CMD ["node", "src/index.js"]

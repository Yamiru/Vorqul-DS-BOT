# Vorqul DS BOT - bot and dashboard in one container.
# start.js builds both on the first start; the build is kept in named volumes
# (see docker-compose.yml), so later starts skip it.
FROM node:20-bookworm-slim

# Fonts for @napi-rs/canvas (rank cards and other rendered images).
RUN apt-get update \
  && apt-get install -y --no-install-recommends fontconfig fonts-dejavu-core \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund

COPY . .

# start.js writes .env, logs, data and build output under /app, so the
# unprivileged user has to own it.
RUN mkdir -p data logs dist src/dashboard/.next plugins \
  && chown -R node:node /app
USER node

ENV NODE_ENV=production \
    DATA_PATH=./data \
    DASHBOARD_PORT=3000

EXPOSE 3000

CMD ["node", "start.js"]

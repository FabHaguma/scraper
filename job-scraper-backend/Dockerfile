FROM node:24-alpine

ENV NODE_ENV=production \
    DB_PATH=/data/jobs.db

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

RUN mkdir -p /data && chown node:node /data
USER node

EXPOSE 5000

CMD ["node", "src/server.js"]

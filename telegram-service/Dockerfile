FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server.mjs ./
RUN mkdir -p /data && chown node:node /data
USER node
CMD ["node", "server.mjs"]

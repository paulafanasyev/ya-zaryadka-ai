FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY backend ./backend
COPY api/pico ./api/pico
COPY api/_pico ./api/_pico
COPY api/champion-video.js ./api/champion-video.js
COPY server.js ./
USER node
EXPOSE 3000
CMD ["npm","start"]

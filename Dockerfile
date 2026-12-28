FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY backend/package.json ./backend/package.json
RUN cd backend && npm install --omit=dev --no-audit --no-fund
COPY backend ./backend
COPY api/pico ./api/pico
COPY api/_pico ./api/_pico
COPY api/champion-video.js ./api/champion-video.js
USER node
EXPOSE 3000
CMD ["node","backend/server.js"]

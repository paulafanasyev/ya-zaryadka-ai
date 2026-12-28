FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY api ./api
COPY server.js ./
USER node
EXPOSE 3000
CMD ["npm","start"]

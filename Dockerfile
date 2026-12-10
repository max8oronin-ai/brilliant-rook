# Obraz serwera gry Brilliant Rook (działa na Railway, Render, Fly.io i każdym hostingu z Dockerem).
FROM node:24-slim

WORKDIR /app
COPY server/package.json server/package-lock.json server/
RUN cd server && npm ci --omit=dev

# Serwer korzysta z tego samego silnika zasad co aplikacja.
COPY src/chess.js src/chess.js
COPY server/index.js server/engine.js server/puzzles.json server/openings.json server/

ENV NODE_ENV=production \
    DATA_DIR=/data \
    PORT=3000
EXPOSE 3000

CMD ["node", "server/index.js"]

import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { setupSocketHandlers } from './socketHandler.js';

const rawCorsOrigin = process.env.CORS_ORIGIN?.trim().replace(/^["']|["']$/g, '');
const corsOrigin =
  !rawCorsOrigin || rawCorsOrigin === '*'
    ? '*'
    : rawCorsOrigin
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean);

export const app = express();
app.use(cors({ origin: corsOrigin }));
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

export const server = http.createServer(app);

export const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
  },
});

export const { rooms } = setupSocketHandlers(io);

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
const HOST = process.env.HOST || '0.0.0.0';

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  server.listen(PORT, HOST, () => {
    console.log(`[MaciokPro Server] Running on http://${HOST}:${PORT}`);
  });
}

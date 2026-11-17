import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { setupSocketHandlers } from './socketHandler.js';

export const app = express();
app.use(cors());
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
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

export const { rooms } = setupSocketHandlers(io);

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  server.listen(PORT, () => {
    console.log(`[Mahcok Server] Running on http://localhost:${PORT}`);
  });
}

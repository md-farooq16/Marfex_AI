import 'dotenv/config';
import http from 'http';
import app from './src/app.js';
import connectToDB from './src/config/db.js';
import { initSocket } from './src/sockets/server.socket.js';

const PORT = process.env.PORT || 3000;

function startServer() {
  // Connect to DB in background without blocking server boot
  connectToDB();

  const server = http.createServer(app);
  initSocket(server);

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`⚠️ Port ${PORT} is currently occupied by another process.`);
    } else {
      console.error('Server error:', err.message);
    }
  });

  server.listen(PORT, () => {
    console.log(`🚀 Marfex AI Server running on http://localhost:${PORT}`);
  });
}

startServer();
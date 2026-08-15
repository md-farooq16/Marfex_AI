import jwt from 'jsonwebtoken';
import { io } from 'socket.io-client';

const JWT_SECRET = process.env.JWT_SECRET || 'OECNnXWsZ7nwrgg6MrHKbw7NwPNYIIG6ZDqFV0z3TaX';

// create a test token with a fake user id
const fakeUserId = '64b64f9f9f1b2c0012345678';
const token = jwt.sign({ id: fakeUserId }, JWT_SECRET);

const socket = io('http://localhost:3000', {
  extraHeaders: {
    Cookie: `token=${token}`
  }
});

socket.on('connect', () => {
  console.log('connected', socket.id);
  socket.emit('send_message', { message: 'Hello from test script', chat: null });
});

socket.on('message', (data) => {
  console.log('received message event:', data);
  socket.disconnect();
  process.exit(0);
});

socket.on('error', (err) => {
  console.error('socket error:', err);
  process.exit(1);
});

socket.on('connect_error', (err) => {
  console.error('connect_error', err.message);
  process.exit(1);
});

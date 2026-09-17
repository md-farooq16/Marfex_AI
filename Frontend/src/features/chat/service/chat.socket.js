import { io } from 'socket.io-client';

const SOCKET_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? window.location.origin : 'http://localhost:3000');

let socket = null;

export function initializeSocketConnection() {
  if (socket) return socket;
  socket = io(SOCKET_URL, { withCredentials: true });

  socket.on('connect', () => {
    console.log('Connected to the server via Socket.io', socket.id);
  });

  socket.on('disconnect', () => {
    console.log('Socket disconnected');
  });
  socket.on('message', (data) => {
    console.debug('Socket message event (client):', data);
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function sendMessageSocket(payload) {
  if (!socket) socket = initializeSocketConnection();
  socket.emit('send_message', payload);
}

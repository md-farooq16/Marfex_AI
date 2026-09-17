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

  if (socket.connected) {
    socket.emit('send_message', payload);
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const onConnect = () => {
      cleanup();
      socket.emit('send_message', payload);
      resolve();
    };
    const onError = (error) => {
      cleanup();
      reject(error instanceof Error ? error : new Error('Socket connection failed'));
    };
    const cleanup = () => {
      socket.off('connect', onConnect);
      socket.off('connect_error', onError);
    };

    socket.once('connect', onConnect);
    socket.once('connect_error', onError);
  });
}

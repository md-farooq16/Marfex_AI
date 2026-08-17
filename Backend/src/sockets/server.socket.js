import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import chatModel from '../models/chat.model.js';
import messageModel from '../models/message.model.js';
import { generateResponse, generateChatTitle } from '../services/ai.service.js';

let io;

function parseCookie(cookieHeader = '') {
  const cookies = {};
  cookieHeader.split(';').forEach((c) => {
    const [k, ...v] = c.split('=');
    if (!k) return;
    cookies[k.trim()] = decodeURIComponent((v || []).join('=').trim());
  });
  return cookies;
}

function chunkString(str, size = 15) {
  if (!str) return [];
  const chunks = [];
  let i = 0;
  while (i < str.length) {
    chunks.push(str.slice(i, i + size));
    i += size;
  }
  return chunks;
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        callback(null, true);
      },
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    try {
      const cookieHeader = socket.handshake.headers?.cookie || '';
      const cookies = parseCookie(cookieHeader);
      if (cookies.token) {
        socket.user = jwt.verify(cookies.token, process.env.JWT_SECRET);
      }
    } catch (err) {
      // Allow connection; controller validation handles non-token requests
    }

    socket.on('send_message', async (payload) => {
      try {
        const { message, chat: chatId, webSearch = false } = payload || {};
        const userId = socket.user?.id;

        if (!message || !message.trim()) {
          return socket.emit('error', { message: 'Message cannot be empty.' });
        }

        let chat = null;
        let title = null;

        if (!chatId) {
          title = await generateChatTitle(message);
          chat = await chatModel.create({ user: userId, title });
        }

        const activeChatId = chatId || chat?._id;
        const tempChatId = payload?.tempChatId || null;

        // Save user input
        await messageModel.create({ chat: activeChatId, content: message, role: 'user' });

        const messages = await messageModel.find({ chat: activeChatId }).sort({ createdAt: 1 });

        socket.emit('typing', { chatId: activeChatId, tempChatId, typing: true });

        if (webSearch) {
          socket.emit('searching_web', { chatId: activeChatId, tempChatId, searching: true });
        }

        const aiResponse = await generateResponse(messages, { webSearch });

        if (webSearch) {
          socket.emit('searching_web', { chatId: activeChatId, tempChatId, searching: false });
        }

        // Stream simulated tokens
        const streamChunks = chunkString(aiResponse);
        for (let i = 0; i < streamChunks.length; i++) {
          socket.emit('message_stream', {
            chatId: activeChatId,
            tempChatId,
            chunk: streamChunks[i],
            index: i,
            total: streamChunks.length,
            title: title || chat?.title,
          });
          await new Promise((r) => setTimeout(r, 8));
        }

        // Persist AI response
        await messageModel.create({ chat: activeChatId, content: aiResponse, role: 'ai' });

        // Retrieve full conversation history
        const allMessages = await messageModel.find({ chat: activeChatId }).sort({ createdAt: 1 });

        socket.emit('message', {
          chat: chat || null,
          chatId: activeChatId,
          tempChatId,
          messages: allMessages,
          title: title || chat?.title,
        });

        socket.emit('typing', { chatId: activeChatId, tempChatId, typing: false });
      } catch (error) {
        console.error('Socket send_message error:', error);
        socket.emit('error', { message: 'Failed to process message' });
      }
    });
  });
}

export function getSocket() {
  if (!io) {
    throw new Error('Socket.io not initialized.');
  }
  return io;
}
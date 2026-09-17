import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import chatModel from '../models/chat.model.js';
import messageModel from '../models/message.model.js';
import { streamResponse, generateChatTitle } from '../services/ai.service.js';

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
      const authHeader = socket.handshake.headers?.authorization;
      const authToken = socket.handshake.auth?.token;

      const token =
        cookies.token ||
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null) ||
        authToken;

      if (token) {
        socket.user = jwt.verify(token, process.env.JWT_SECRET);
      }
    } catch (err) {
      // Allow connection; controller validation handles non-token requests
    }

    socket.on('send_message', async (payload) => {
      try {
        const { message, chat: chatId, webSearch = false, attachments = [] } = payload || {};
        const userId = socket.user?.id;

        if ((!message || !message.trim()) && (!attachments || attachments.length === 0)) {
          return socket.emit('error', { message: 'Message or attachment is required.' });
        }

        const effectiveMessage = (message || '').trim() || (attachments.length > 0 ? `[Attached ${attachments.length} file(s)]` : '');

        let chat = null;
        let title = null;

        if (!chatId) {
          title = await generateChatTitle(effectiveMessage);
          chat = await chatModel.create({ user: userId, title });
        }

        const activeChatId = chatId || chat?._id;
        const tempChatId = payload?.tempChatId || null;

        // Save user input with attachment metadata
        await messageModel.create({
          chat: activeChatId,
          content: effectiveMessage,
          role: 'user',
          attachments,
        });

        const messages = await messageModel.find({ chat: activeChatId }).sort({ createdAt: 1 });

        socket.emit('typing', { chatId: activeChatId, tempChatId, typing: true });

        if (webSearch) {
          socket.emit('searching_web', { chatId: activeChatId, tempChatId, searching: true });
        }

        // Sub-100ms real-time token streaming callback
        const onToken = (chunk, provider) => {
          socket.emit('message_stream', {
            chatId: activeChatId,
            tempChatId,
            chunk,
            provider,
            title: title || chat?.title,
          });
        };

        const result = await streamResponse(messages, { webSearch, attachments }, onToken);

        if (webSearch) {
          socket.emit('searching_web', { chatId: activeChatId, tempChatId, searching: false });
        }

        // Persist AI response with structured sources
        await messageModel.create({
          chat: activeChatId,
          content: result.text,
          role: 'ai',
          webSearch,
          sources: result.sources || [],
        });

        // Retrieve full updated conversation history
        const allMessages = await messageModel.find({ chat: activeChatId }).sort({ createdAt: 1 });

        socket.emit('message', {
          chat: chat || null,
          chatId: activeChatId,
          tempChatId,
          messages: allMessages,
          sources: result.sources || [],
          title: title || chat?.title,
          provider: result.provider,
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
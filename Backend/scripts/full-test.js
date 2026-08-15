import 'dotenv/config';
import dns from 'node:dns';
import jwt from 'jsonwebtoken';
import { io } from 'socket.io-client';
import mongoose from 'mongoose';
import userModel from '../src/models/user.model.js';
import chatModel from '../src/models/chat.model.js';
import messageModel from '../src/models/message.model.js';

dns.setServers(['8.8.8.8', '8.8.4.4']);

const BASE_URL = process.env.BACKEND_URL || 'http://localhost:3000';
const JWT_SECRET = process.env.JWT_SECRET || 'secret';

let testUser = null;
let testToken = null;
let testChatId = null;

const colors = {
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  cyan: (s) => `\x1b[36m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
};

function pass(name, detail = '') {
  console.log(`  ${colors.green('✔')} ${name} ${detail ? colors.cyan(`(${detail})`) : ''}`);
}

function fail(name, error) {
  console.error(`  ${colors.red('✖')} ${name}`);
  console.error(`    ${colors.red(error?.message || error)}`);
  process.exit(1);
}

async function runTests() {
  console.log(`\n${colors.bold('==============================================')}`);
  console.log(`${colors.bold('🧪 MARFEX AI FULL-STACK COMPREHENSIVE TEST SUITE')}`);
  console.log(`${colors.bold('==============================================')}\n`);

  // 1. Database Connection Check
  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    pass('Database Connection', 'MongoDB Atlas Connected');
  } catch (err) {
    fail('Database Connection', err);
  }

  // 2. Health Endpoint
  try {
    const res = await fetch(`${BASE_URL}/`);
    const text = await res.text();
    if (res.status === 200 && text.includes('Marfex AI Backend Running')) {
      pass('Backend HTTP Health Check', `Status 200 - "${text.trim()}"`);
    } else {
      throw new Error(`Unexpected response: ${res.status} ${text}`);
    }
  } catch (err) {
    fail('Backend HTTP Health Check', err);
  }

  // 3. User Setup / Verification
  try {
    const testEmail = `fullstack_test_${Date.now()}@example.com`;
    const testPassword = 'TestPassword123!';
    const testUsername = `tester_${Date.now()}`;

    // Clean or create user directly in DB marked as verified for testing
    testUser = await userModel.create({
      username: testUsername,
      email: testEmail,
      password: testPassword,
      verified: true,
    });

    testToken = jwt.sign({ id: testUser._id }, JWT_SECRET, { expiresIn: '1d' });
    pass('User Authentication Setup', `Created verified user: ${testEmail}`);
  } catch (err) {
    fail('User Authentication Setup', err);
  }

  // 4. Authenticated /api/auth/get-me Endpoint
  try {
    const res = await fetch(`${BASE_URL}/api/auth/get-me`, {
      headers: {
        Cookie: `token=${testToken}`,
      },
    });
    const data = await res.json();
    if (res.status === 200 && data.email === testUser.email) {
      pass('Protected GET /api/auth/get-me', `Verified user session for ${data.username}`);
    } else {
      throw new Error(`Failed to fetch user session: status ${res.status}`);
    }
  } catch (err) {
    fail('Protected GET /api/auth/get-me', err);
  }

  // 5. REST API Chat & AI Message
  try {
    const prompt = 'What is 15 + 27? Reply with only the number.';
    const res = await fetch(`${BASE_URL}/api/chats/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `token=${testToken}`,
      },
      body: JSON.stringify({ message: prompt, webSearch: false }),
    });

    const data = await res.json();
    if (res.status === 200 && data.AI && data.chat?._id) {
      testChatId = data.chat._id;
      pass('REST POST /api/chats/message', `AI responded to prompt (Chat ID: ${testChatId})`);
    } else {
      throw new Error(`Chat API failed: status ${res.status}, data: ${JSON.stringify(data)}`);
    }
  } catch (err) {
    fail('REST POST /api/chats/message', err);
  }

  // 6. REST API Get User Chats
  try {
    const res = await fetch(`${BASE_URL}/api/chats`, {
      headers: {
        Cookie: `token=${testToken}`,
      },
    });
    const data = await res.json();
    if (res.status === 200 && Array.isArray(data.chats) && data.chats.length > 0) {
      pass('REST GET /api/chats', `Found ${data.chats.length} chat session(s)`);
    } else {
      throw new Error(`Failed to get chats: status ${res.status}`);
    }
  } catch (err) {
    fail('REST GET /api/chats', err);
  }

  // 7. REST API Get Chat Messages
  try {
    const res = await fetch(`${BASE_URL}/api/chats/${testChatId}/messages`, {
      headers: {
        Cookie: `token=${testToken}`,
      },
    });
    const data = await res.json();
    if (res.status === 200 && Array.isArray(data.messages) && data.messages.length >= 2) {
      pass('REST GET /api/chats/:chatId/messages', `Retrieved ${data.messages.length} message records`);
    } else {
      throw new Error(`Failed to get messages: status ${res.status}`);
    }
  } catch (err) {
    fail('REST GET /api/chats/:chatId/messages', err);
  }

  // 8. WebSocket Real-Time Communication & Token Streaming
  await new Promise((resolve, reject) => {
    try {
      const socket = io(BASE_URL, {
        extraHeaders: {
          Cookie: `token=${testToken}`,
        },
      });

      let receivedChunks = 0;
      let receivedTyping = false;

      const timeout = setTimeout(() => {
        socket.disconnect();
        reject(new Error('WebSocket communication timed out after 15 seconds'));
      }, 15000);

      socket.on('connect', () => {
        socket.emit('send_message', {
          message: 'Tell me one sentence about space exploration.',
          chat: testChatId,
          webSearch: false,
        });
      });

      socket.on('typing', (data) => {
        receivedTyping = true;
      });

      socket.on('message_stream', (data) => {
        receivedChunks++;
      });

      socket.on('message', (data) => {
        clearTimeout(timeout);
        socket.disconnect();
        if (receivedChunks > 0 && data.messages?.length >= 2) {
          pass('WebSocket Real-Time Stream & Chat Events', `Received ${receivedChunks} stream chunks successfully`);
          resolve();
        } else {
          reject(new Error('Incomplete WebSocket message data received'));
        }
      });

      socket.on('error', (err) => {
        clearTimeout(timeout);
        socket.disconnect();
        reject(new Error(`Socket error: ${JSON.stringify(err)}`));
      });

      socket.on('connect_error', (err) => {
        clearTimeout(timeout);
        socket.disconnect();
        reject(new Error(`Socket connection error: ${err.message}`));
      });
    } catch (err) {
      reject(err);
    }
  });

  // 9. REST API Delete Chat
  try {
    const res = await fetch(`${BASE_URL}/api/chats/delete/${testChatId}`, {
      method: 'DELETE',
      headers: {
        Cookie: `token=${testToken}`,
      },
    });
    const data = await res.json();
    if (res.status === 200) {
      pass('REST DELETE /api/chats/delete/:chatId', 'Chat and associated messages deleted');
    } else {
      throw new Error(`Failed to delete chat: status ${res.status}`);
    }
  } catch (err) {
    fail('REST DELETE /api/chats/delete/:chatId', err);
  }

  // 10. Clean up Test User
  try {
    await userModel.findByIdAndDelete(testUser._id);
    pass('Test Cleanup', 'Temporary test user removed');
  } catch (err) {
    // Non-fatal
  }

  console.log(`\n${colors.green(colors.bold('✨ ALL 10 FULL-STACK INTEGRATION TESTS PASSED! ✨'))}\n`);
  process.exit(0);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

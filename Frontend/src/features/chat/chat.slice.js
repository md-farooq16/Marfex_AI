import { createSlice } from "@reduxjs/toolkit";

const chatSlice = createSlice({
    name: "chat",
    initialState: {
        chats: {},
        currentChatId: null,
        loading: false,
        error: null,
    },
    reducers: {
        setChats: (state, action) => {
            state.chats = action.payload || {};
        },
        setCurrentChatId: (state, action) => {
            state.currentChatId = action.payload;
        },
        addOptimisticUserMessage: (state, action) => {
            const { chatId, message, tempChatId } = action.payload;
            const targetId = chatId || tempChatId;
            if (!targetId) return;

            if (!state.chats[targetId]) {
                state.chats[targetId] = {
                    _id: targetId,
                    title: 'New Chat',
                    messages: [],
                };
            }

            state.chats[targetId].messages.push({
                role: 'user',
                content: message,
                attachments: action.payload.attachments || [],
                _id: 'temp-u-' + Date.now(),
                createdAt: new Date().toISOString(),
            });

            state.currentChatId = targetId;
        },
        appendStreamChunk: (state, action) => {
            const { chatId, tempChatId, chunk, title } = action.payload;
            if (!chatId) return;

            // Reconcile temporary chat placeholder to the permanent server chatId
            if (tempChatId && tempChatId !== chatId && state.chats[tempChatId]) {
                const existing = state.chats[tempChatId];
                state.chats[chatId] = {
                    ...existing,
                    _id: chatId,
                    title: title || existing.title || 'New Chat',
                    messages: existing.messages || [],
                };
                delete state.chats[tempChatId];

                if (state.currentChatId === tempChatId) {
                    state.currentChatId = chatId;
                }
            } else if (!state.chats[chatId]) {
                state.chats[chatId] = {
                    _id: chatId,
                    title: title || 'New Chat',
                    messages: [],
                };
            }

            if (title) {
                state.chats[chatId].title = title;
            }

            const messages = state.chats[chatId].messages;
            const lastMsg = messages[messages.length - 1];

            // If last message is user or non-ai, start a new AI message for this current turn
            if (!lastMsg || lastMsg.role !== 'ai') {
                messages.push({
                    role: 'ai',
                    content: chunk,
                    _id: 'temp-ai-' + Date.now(),
                    createdAt: new Date().toISOString(),
                });
            } else {
                // Otherwise append chunk to the latest active AI turn
                lastMsg.content = (lastMsg.content || '') + chunk;
            }
        },
        reconcileChat: (state, action) => {
            const { chatId, tempChatId, chat, messages, title } = action.payload;
            if (!chatId) return;

            // Clean up temporary ID if exists
            if (tempChatId && tempChatId !== chatId && state.chats[tempChatId]) {
                delete state.chats[tempChatId];
            }

            const prevChat = state.chats[chatId] || {};
            state.chats[chatId] = {
                ...prevChat,
                ...(chat || {}),
                _id: chatId,
                title: title || (chat && chat.title) || prevChat.title || 'New Chat',
                messages: messages || prevChat.messages || [],
            };

            if (state.currentChatId === tempChatId || !state.currentChatId) {
                state.currentChatId = chatId;
            }
        },
        setChatMessages: (state, action) => {
            const { chatId, messages } = action.payload;
            if (!chatId) return;

            if (state.chats[chatId]) {
                state.chats[chatId].messages = messages || [];
            } else {
                state.chats[chatId] = {
                    _id: chatId,
                    title: 'New Chat',
                    messages: messages || [],
                };
            }
        },
        removeChat: (state, action) => {
            const chatId = action.payload;
            if (chatId) {
                delete state.chats[chatId];
                if (state.currentChatId === chatId) {
                    state.currentChatId = null;
                }
            }
        },
        setLoading: (state, action) => {
            state.loading = action.payload;
        },
        setError: (state, action) => {
            state.error = action.payload;
        },
    },
});

export const {
    setChats,
    setCurrentChatId,
    addOptimisticUserMessage,
    appendStreamChunk,
    reconcileChat,
    setChatMessages,
    removeChat,
    setLoading,
    setError,
} = chatSlice.actions;

export default chatSlice.reducer;
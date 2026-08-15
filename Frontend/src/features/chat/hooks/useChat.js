import { useSelector, useDispatch } from 'react-redux';
import { initializeSocketConnection, getSocket, sendMessageSocket } from '../service/chat.socket';
import { sendMessage, getChats, getMessages, deleteChat } from '../service/chat.api';
import { setChats, setCurrentChatId, setLoading, setError } from '../chat.slice';

export const useChat = () => {
    const dispatch = useDispatch();
    const { chats, currentChatId, loading, error } = useSelector((state) => state.chat);

    async function fetchChats() {
        try {
            dispatch(setLoading(true));
            const data = await getChats();
            const chatsMap = {};
            if (Array.isArray(data.chats)) {
                data.chats.forEach((c) => {
                    chatsMap[c._id] = { ...c, messages: [] };
                });
            }
            dispatch(setChats(chatsMap));
        } catch (err) {
            dispatch(setError(err.message || "Failed to load chats"));
        } finally {
            dispatch(setLoading(false));
        }
    }

    // initialize socket and register listeners once
    function initSocket() {
        initializeSocketConnection();
        try {
            const s = getSocket();
            if (!s) return;
            s.off('message');
            s.on('message', (data) => {
                const { chatId, chat: chatObj, messages } = data || {};
                const activeId = chatId || (chatObj && chatObj._id);
                if (!activeId) return;

                dispatch(setChats((prevChats) => {
                    // remove/replace any pending chat that matches a user message contained in server messages
                    const next = { ...prevChats };

                    try {
                        const serverUserContents = (messages || []).filter(m => m.role === 'user').map(m => m.content);
                        for (const k of Object.keys(next)) {
                            if (k && k.startsWith('pending-')) {
                                const pending = next[k];
                                const pendingUser = (pending.messages || []).filter(m => m.role === 'user').map(m => m.content);
                                const intersects = pendingUser.some(p => serverUserContents.includes(p));
                                if (intersects) {
                                    // remove pending placeholder
                                    delete next[k];
                                }
                            }
                        }
                    } catch {
                        // ignore reconciliation errors
                    }

                    // set canonical chat/messages from server (overwrite to avoid duplicates)
                    next[activeId] = {
                        ...(next[activeId] || {}),
                        ...chatObj,
                        _id: activeId,
                        title: (chatObj && chatObj.title) || (next[activeId] && next[activeId].title) || data.title || 'New Chat',
                        messages: messages || (next[activeId] && next[activeId].messages) || []
                    };

                    return next;
                }));

                if (activeId) dispatch(setCurrentChatId(activeId));
            });
            
            s.off('typing');
            s.on('typing', (data) => {
                const { typing } = data || {};
                if (typeof typing === 'boolean') dispatch(setLoading(typing));
            });

            s.off('searching_web');
            s.on('searching_web', (data) => {
                const { searching } = data || {};
                if (typeof searching === 'boolean') dispatch(setLoading(searching));
            });

            // handle streamed chunks
            s.off('message_stream');
            s.on('message_stream', (data) => {
                const { chatId, chunk, title } = data || {};
                if (!chatId) return;

                dispatch(setChats((prevChats) => {
                    const next = { ...prevChats };
                    const prev = next[chatId] || {};
                    const existing = prev.messages || [];

                    // try to find last AI message in existing canonical chat
                    let aiIndex = -1;
                    for (let i = existing.length - 1; i >= 0; i--) {
                        if (existing[i].role === 'ai') { aiIndex = i; break; }
                    }

                    if (aiIndex === -1) {
                        // append new AI placeholder
                        next[chatId] = {
                            ...prev,
                            _id: chatId,
                            title: prev.title || title || 'New Chat',
                            messages: [...existing, { content: chunk, role: 'ai' }]
                        };
                        return next;
                    }

                    // update existing AI message content
                    const updated = existing.slice();
                    updated[aiIndex] = { ...updated[aiIndex], content: (updated[aiIndex].content || '') + chunk };

                    next[chatId] = {
                        ...prev,
                        _id: chatId,
                        title: prev.title || title || 'New Chat',
                        messages: updated
                    };

                    return next;
                }));
            });
        } catch {
            // ignore
        }
    }

    async function selectChat(chatId) {
        try {
            dispatch(setCurrentChatId(chatId));
            dispatch(setLoading(true));
            const data = await getMessages(chatId);

            dispatch(setChats((prevChats) => ({
                ...prevChats,
                [chatId]: {
                    ...(prevChats[chatId] || {}),
                    _id: chatId,
                    messages: data.messages || []
                }
            })));
        } catch (err) {
            dispatch(setError(err.message || "Failed to load messages"));
        } finally {
            dispatch(setLoading(false));
        }
    }

    async function sendMessageHandler({ message, chatId, webSearch = false }) {
        dispatch(setLoading(true));
        try {
            // Prefer socket send for live updates
            const socket = getSocket() || initializeSocketConnection();
            if (socket && socket.connected) {
                // optimistic UI: append user message immediately
                const activeId = chatId || null;
                dispatch(setChats((prevChats) => {
                    const prev = prevChats[activeId] || {};
                    const existing = prev.messages || [];
                    const newId = activeId || 'pending-' + Date.now();
                    return {
                        ...prevChats,
                        [newId]: {
                            ...prev,
                            _id: newId,
                            title: prev.title || 'New Chat',
                            messages: [...existing, { content: message, role: 'user' }]
                        }
                    };
                }));

                sendMessageSocket({ message, chat: chatId, webSearch });
            } else {
                // fallback to HTTP
                const data = await sendMessage({ message, chatId, webSearch });
                const { AI: aiResponse, title, chat } = data;

                const activeId = chat?._id || chatId;

                const pendingChat = {
                    ...(chat || {}),
                    _id: activeId,
                    title: title || "New Chat",
                    messages: [
                        { content: message, role: "user" },
                        { content: aiResponse, role: "ai" }
                    ]
                };

                dispatch(setChats((prevChats) => ({
                    ...prevChats,
                    [activeId]: pendingChat
                })));

                if (activeId) {
                    dispatch(setCurrentChatId(activeId));
                }
            }
        } catch (err) {
            dispatch(setError(err.message || "Failed to send message"));
        } finally {
            dispatch(setLoading(false));
        }
    }

    async function deleteChatHandler(chatId) {
        if (!chatId) return;

        try {
            dispatch(setLoading(true));
            await deleteChat(chatId);

            dispatch(setChats((prevChats) => {
                const next = { ...prevChats };
                delete next[chatId];
                return next;
            }));

            if (currentChatId === chatId) {
                dispatch(setCurrentChatId(null));
            }
        } catch (err) {
            dispatch(setError(err.message || "Failed to delete chat"));
        } finally {
            dispatch(setLoading(false));
        }
    }

    function newChatHandler() {
        dispatch(setCurrentChatId(null));
    }

    return {
        chats,
        currentChatId,
        loading,
        error,
        initializeSocketConnection,
        initSocket,
        fetchChats,
        selectChat,
        sendMessageHandler,
        deleteChatHandler,
        newChatHandler
    };
};
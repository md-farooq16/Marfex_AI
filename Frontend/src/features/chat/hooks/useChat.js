import { useSelector, useDispatch } from 'react-redux';
import { initializeSocketConnection, getSocket, sendMessageSocket } from '../service/chat.socket';
import { sendMessage, streamMessage, getChats, getMessages, deleteChat } from '../service/chat.api';
import {
    setChats,
    setCurrentChatId,
    addOptimisticUserMessage,
    appendStreamChunk,
    reconcileChat,
    setChatMessages,
    removeChat,
    setLoading,
    setError,
} from '../chat.slice';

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
                    chatsMap[c._id] = {
                        ...c,
                        messages: chats[c._id]?.messages || [],
                    };
                });
            }
            dispatch(setChats(chatsMap));
        } catch (err) {
            dispatch(setError(err.message || "Failed to load chats"));
        } finally {
            dispatch(setLoading(false));
        }
    }

    // Initialize socket and register listeners once
    function initSocket() {
        initializeSocketConnection();
        try {
            const s = getSocket();
            if (!s) return;

            s.off('message');
            s.on('message', (data) => {
                const { chatId, chat: chatObj, messages, title, tempChatId } = data || {};
                const activeId = chatId || (chatObj && chatObj._id);
                if (!activeId) return;

                dispatch(reconcileChat({
                    chatId: activeId,
                    tempChatId,
                    chat: chatObj,
                    messages,
                    title: title || (chatObj && chatObj.title),
                }));

                dispatch(setLoading(false));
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

            // Handle streamed chunks cleanly per turn
            s.off('message_stream');
            s.on('message_stream', (data) => {
                const { chatId, tempChatId, chunk, title } = data || {};
                if (!chatId) return;

                dispatch(appendStreamChunk({
                    chatId,
                    tempChatId,
                    chunk,
                    title,
                }));
            });

            s.off('error');
            s.on('error', (data) => {
                dispatch(setError(data?.message || 'Failed to stream the response'));
                dispatch(setLoading(false));
            });
        } catch {
            // ignore socket errors
        }
    }

    async function selectChat(chatId) {
        if (!chatId) return;
        try {
            dispatch(setCurrentChatId(chatId));
            dispatch(setLoading(true));
            const data = await getMessages(chatId);

            dispatch(setChatMessages({
                chatId,
                messages: data.messages || [],
            }));
        } catch (err) {
            dispatch(setError(err.message || "Failed to load messages"));
        } finally {
            dispatch(setLoading(false));
        }
    }

    async function sendMessageHandler({ message, chatId, webSearch = false, attachments = [] }) {
        const trimmedMsg = (message || '').trim();
        if (!trimmedMsg && (!attachments || attachments.length === 0)) return;

        const effectiveMsg = trimmedMsg || (attachments.length > 0 ? `[Attached ${attachments.length} file(s)]` : '');
        const isNewChat = !chatId;
        const tempChatId = isNewChat ? `temp-${Date.now()}` : null;
        const targetChatId = chatId || tempChatId;

        // Instant optimistic transition: immediately display user message in the active chat view
        dispatch(addOptimisticUserMessage({
            chatId: chatId || null,
            tempChatId,
            message: effectiveMsg,
            attachments,
        }));
        dispatch(setLoading(true));

        try {
            const socket = import.meta.env.PROD
                ? null
                : getSocket() || initializeSocketConnection();
            if (socket) {
                await sendMessageSocket({
                    message: effectiveMsg,
                    chat: chatId || null,
                    tempChatId,
                    webSearch,
                    attachments,
                });
            } else if (import.meta.env.PROD) {
                await streamMessage({
                    message: effectiveMsg,
                    chatId: chatId || null,
                    tempChatId,
                    webSearch,
                    attachments,
                    onEvent: (event) => {
                        if (event.type === 'meta') {
                            dispatch(appendStreamChunk({
                                chatId: event.chatId,
                                tempChatId: event.tempChatId,
                                chunk: '',
                                title: event.title,
                            }));
                        } else if (event.type === 'token') {
                            dispatch(appendStreamChunk({
                                chatId: event.chatId || targetChatId,
                                tempChatId,
                                chunk: event.chunk,
                            }));
                        } else if (event.type === 'done') {
                            dispatch(reconcileChat({
                                chatId: event.chatId,
                                tempChatId: event.tempChatId,
                                chat: event.chat,
                                messages: event.messages,
                                title: event.title,
                            }));
                            dispatch(setLoading(false));
                        } else if (event.type === 'error') {
                            throw new Error(event.message);
                        }
                    },
                });
            } else {
                // HTTP fallback
                const data = await sendMessage({
                    message: effectiveMsg,
                    chatId: chatId || null,
                    webSearch,
                    attachments,
                });

                const { AI: aiResponse, title, chat, messages: returnedMessages } = data || {};
                const activeId = chat?._id || chatId || targetChatId;

                let finalMessages = returnedMessages;
                if (!finalMessages) {
                    const prevMessages = chats[targetChatId]?.messages || [];
                    finalMessages = [
                        ...prevMessages,
                        { content: aiResponse, role: 'ai', createdAt: new Date().toISOString() }
                    ];
                }

                dispatch(reconcileChat({
                    chatId: activeId,
                    tempChatId,
                    chat,
                    messages: finalMessages,
                    title: title || chat?.title,
                }));
                dispatch(setLoading(false));
            }
        } catch (err) {
            dispatch(setError(err.message || "Failed to send message"));
            dispatch(setLoading(false));
        }
    }

    async function deleteChatHandler(chatId) {
        if (!chatId) return;

        try {
            dispatch(setLoading(true));
            await deleteChat(chatId);
            dispatch(removeChat(chatId));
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
        newChatHandler,
    };
};
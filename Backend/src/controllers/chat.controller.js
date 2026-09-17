import { streamResponse, generateChatTitle } from "../services/ai.service.js";
import chatModel from "../models/chat.model.js";
import messageModel from "../models/message.model.js";

export async function chatController(req, res) {
    try {
        const { message, chat: chatId, webSearch = false, attachments = [] } = req.body;

        if ((!message || !message.trim()) && (!attachments || attachments.length === 0)) {
            return res.status(400).json({ error: "Message or attachment is required" });
        }

        const effectiveMessage = (message || '').trim() || (attachments.length > 0 ? `[Attached ${attachments.length} file(s)]` : '');

        let chat = null, title = null;

        if (!chatId) {
            title = await generateChatTitle(effectiveMessage);
            chat = await chatModel.create({
                user: req.user.id,
                title: title,
            });
        }

        const activeChatId = chatId || chat._id;

        await messageModel.create({
            chat: activeChatId,
            content: effectiveMessage,
            role: "user",
            attachments,
        });

        const messages = await messageModel.find({ chat: activeChatId }).sort({ createdAt: 1 });

        const result = await streamResponse(messages, { webSearch, attachments });

        await messageModel.create({
            chat: activeChatId,
            content: result.text,
            role: "ai",
            webSearch,
            sources: result.sources || [],
        });

        const allMessages = await messageModel.find({ chat: activeChatId }).sort({ createdAt: 1 });

        res.status(200).json({
            AI: result.text,
            title: title || chat?.title,
            chat,
            messages: allMessages,
            sources: result.sources || [],
            provider: result.provider,
        });
    } catch (error) {
        console.error("Error in chat controller:", error);
        res.status(500).json({ error: "Failed to process chat message" });
    }
}

export async function streamChatController(req, res) {
    const { message, chat: chatId, tempChatId, webSearch = false, attachments = [] } = req.body;
    if ((!message || !message.trim()) && (!attachments || attachments.length === 0)) {
        return res.status(400).json({ error: "Message or attachment is required" });
    }

    res.status(200).set({
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
    });
    res.flushHeaders?.();

    try {
        const effectiveMessage = (message || '').trim() || `[Attached ${attachments.length} file(s)]`;
        let chat = null;
        let title = null;

        if (!chatId) {
            title = await generateChatTitle(effectiveMessage);
            chat = await chatModel.create({ user: req.user.id, title });
        }

        const activeChatId = chatId || chat._id;
        await messageModel.create({ chat: activeChatId, content: effectiveMessage, role: "user", attachments });
        const messages = await messageModel.find({ chat: activeChatId }).sort({ createdAt: 1 });

        const send = (type, data) => res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`);
        send("meta", { chatId: activeChatId, tempChatId, title: title || chat?.title });

        const onToken = (chunk, provider) => send("token", {
            chatId: activeChatId,
            tempChatId,
            chunk,
            provider,
        });
        const result = await streamResponse(messages, { webSearch, attachments }, onToken);

        await messageModel.create({
            chat: activeChatId,
            content: result.text,
            role: "ai",
            webSearch,
            sources: result.sources || [],
        });
        const allMessages = await messageModel.find({ chat: activeChatId }).sort({ createdAt: 1 });
        send("done", {
            chatId: activeChatId,
            tempChatId,
            chat,
            title: title || chat?.title,
            messages: allMessages,
            sources: result.sources || [],
            provider: result.provider,
        });
        res.end();
    } catch (error) {
        console.error("Streaming chat error:", error);
        if (!res.headersSent) return res.status(500).json({ error: "Failed to stream chat message" });
        res.write(`data: ${JSON.stringify({ type: "error", message: "Failed to stream chat message" })}\n\n`);
        res.end();
    }
}

export async function getChatsController(req, res) {
    try {
        const user = req.user;
        const chats = await chatModel.find({ user: user.id }).sort({ createdAt: -1 });
        res.status(200).json({ message: "Chats retrieved successfully", chats });
    } catch (error) {
        console.error("Error in getChatsController:", error);
        res.status(500).json({ error: "Failed to retrieve chats" });
    } 
}

export async function getMessagesController(req, res) {
    try { 
        const { chatId } = req.params;
        const chat = await chatModel.findById(chatId);
        if (!chat) {
            return res.status(404).json({ error: "Chat not found" });
        }
        const messages = await messageModel.find({ chat: chatId }).sort({ createdAt: 1 });
        res.status(200).json({ message: "Messages retrieved successfully", messages });
    } catch (error) {
        console.error("Error in getMessagesController:", error);
        res.status(500).json({ error: "Failed to retrieve messages" });
    }
}

export async function deleteChatController(req, res) {
    try {
        const { chatId } = req.params;
        const chat = await chatModel.findById(chatId);
        if (!chat) {
            return res.status(404).json({ error: "Chat not found" });
        }
        await messageModel.deleteMany({ chat: chatId });
        await chatModel.findByIdAndDelete(chatId);
        res.status(200).json({ message: "Chat deleted successfully" });
    } catch (error) {
        console.error("Error in deleteChatController:", error);
        res.status(500).json({ error: "Failed to delete chat" });
    }
}
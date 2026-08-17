import { generateResponse, generateChatTitle } from "../services/ai.service.js";
import chatModel from "../models/chat.model.js";
import messageModel from "../models/message.model.js";

export async function chatController(req, res) {
    try {
        const { message, chat: chatId, webSearch = false } = req.body;

        let chat = null, title = null;

        if (!chatId) {
            title = await generateChatTitle(message);
            chat = await chatModel.create({
                user: req.user.id,
                title: title,
            });
        }

        const activeChatId = chatId || chat._id;

        const UserMessage = await messageModel.create({
            chat: activeChatId,
            content: message,
            role: "user",
        });

        const messages = await messageModel.find({ chat: activeChatId }).sort({ createdAt: 1 });

        const aiResponse = await generateResponse(messages, { webSearch });

        const AIMessage = await messageModel.create({
            chat: activeChatId,
            content: aiResponse,
            role: "ai",
        });

        const allMessages = await messageModel.find({ chat: activeChatId }).sort({ createdAt: 1 });

        res.status(200).json({ AI: aiResponse, title, chat, messages: allMessages });
    } catch (error) {
        console.error("Error in chat controller:", error);
        res.status(500).json({ error: "Failed to process chat message" });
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
    try{ 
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
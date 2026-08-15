import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3000";

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

export const sendMessage = async({ message, chatId, webSearch = false }) => {
    const response = await api.post("/api/chats/message", { message, chat: chatId, webSearch });
    return response.data;
}

export const getChats = async() => {
    const response = await api.get("/api/chats");
    return response.data;
}

export const getMessages = async(chatId) => {
    const response = await api.get(`/api/chats/${chatId}/messages`);
    return response.data;
}

export const deleteChat = async(chatId) => {
    const response = await api.delete(`/api/chats/delete/${chatId}`);
    return response.data;
}
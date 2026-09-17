import axios from "axios";

const API_BASE =
    import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD ? window.location.origin : "http://localhost:3000");

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

export const sendMessage = async({ message, chatId, webSearch = false, attachments = [] }) => {
    const response = await api.post("/api/chats/message", { message, chat: chatId, webSearch, attachments });
    return response.data;
};

export const uploadFile = async(file) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post("/api/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
};

export const getChats = async() => {
    const response = await api.get("/api/chats");
    return response.data;
};

export const getMessages = async(chatId) => {
    const response = await api.get(`/api/chats/${chatId}/messages`);
    return response.data;
};

export const deleteChat = async(chatId) => {
    const response = await api.delete(`/api/chats/delete/${chatId}`);
    return response.data;
};
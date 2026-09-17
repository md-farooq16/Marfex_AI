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

export const streamMessage = async ({ message, chatId, tempChatId, webSearch = false, attachments = [], onEvent }) => {
    const response = await fetch(`${API_BASE}/api/chats/message/stream`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, chat: chatId, tempChatId, webSearch, attachments }),
    });
    if (!response.ok || !response.body) throw new Error("Unable to start response stream.");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";
        events.forEach((event) => {
            const line = event.split("\n").find((entry) => entry.startsWith("data: "));
            if (line) onEvent?.(JSON.parse(line.slice(6)));
        });
    }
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
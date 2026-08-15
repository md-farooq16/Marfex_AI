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
            if (typeof action.payload === 'function') {
                try {
                    state.chats = action.payload(state.chats || {});
                } catch {
                    // fallback to empty object on error
                    state.chats = {};
                }
            } else {
                state.chats = action.payload || {};
            }
        },
        setCurrentChatId: (state, action) => {
            state.currentChatId = action.payload;
        },
        setLoading: (state, action) => {
            state.loading = action.payload;
        },
        setError: (state, action) => {
            state.error = action.payload;
        },
    },
});

export const { setChats, setCurrentChatId, setLoading, setError } = chatSlice.actions;
export default chatSlice.reducer;
import { useDispatch } from 'react-redux';
import { register, login, getMe, logout } from '../services/auth.api';
import { setUser, setLoading, setError } from '../auth.slice';

export function useAuth() {
    const dispatch = useDispatch();

    const normalizeErrorMessage = (error) => {
        if (!error) return "An unexpected error occurred. Please try again.";
        if (typeof error === "string") return error;
        if (error.message) return error.message;
        return String(error);
    };

    async function registerHandler(data) {
        try {
            dispatch(setLoading(true));
            dispatch(setError(null));

            const response = await register(data);
            return response;
        } catch (error) {
            const message = normalizeErrorMessage(error);
            dispatch(setError(message));
            throw message;
        } finally {
            dispatch(setLoading(false));
        }
    }

    async function loginHandler({ email, password }) {
        try {
            dispatch(setLoading(true));
            dispatch(setError(null));

            const data = await login({ email, password });
            dispatch(setUser(data.user));
            return data;
        } catch (error) {
            const message = normalizeErrorMessage(error);
            dispatch(setError(message));
            throw message;
        } finally {
            dispatch(setLoading(false));
        }
    }

    async function getMeHandler() {
        try {
            dispatch(setLoading(true));
            dispatch(setError(null));

            const data = await getMe();
            dispatch(setUser(data));
            return data;
        } catch (error) {
            console.debug("getMeHandler ignored error:", error);
            return null;
        } finally {
            dispatch(setLoading(false));
        }
    }

    async function logoutHandler() {
        try {
            dispatch(setLoading(true));
            await logout();
            dispatch(setUser(null));
        } catch (error) {
            const message = normalizeErrorMessage(error);
            dispatch(setError(message));
            throw message;
        } finally {
            dispatch(setLoading(false));
        }
    }

    return {
        registerHandler,
        loginHandler,
        getMeHandler,
        logoutHandler,
    };
}

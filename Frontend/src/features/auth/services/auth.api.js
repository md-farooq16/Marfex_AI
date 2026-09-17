import axios from "axios";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? window.location.origin : "http://localhost:3000");

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

const normalizeError = (error) => {
  if (error.code === "ERR_NETWORK" || error.message === "Network Error") {
    return {
      message: "Unable to connect to Marfex AI. Please check your internet connection or try again in a moment.",
    };
  }

  const responseData = error?.response?.data;
  if (!responseData) {
    return {
      message: error?.message && !error.message.includes("port") && !error.message.includes("500")
        ? error.message
        : "Something went wrong. Please try again in a moment.",
    };
  }

  if (typeof responseData === "string") {
    return { message: responseData };
  }

  const message =
    responseData.message ||
    responseData.error ||
    (Array.isArray(responseData.errors) ? responseData.errors.join(", ") : undefined) ||
    (typeof responseData.errors === "string" ? responseData.errors : undefined);

  return {
    message: message || "Something went wrong. Please try again in a moment.",
  };
};

export async function register(data) {
  try {
    const response = await api.post("/api/auth/register", data);
    return response.data;
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function login({ email, password }) {
  try {
    const response = await api.post("/api/auth/login", { email, password });
    return response.data;
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getMe() {
  try {
    const response = await api.get("/api/auth/get-me");
    return response.data;
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function logout() {
  try {
    const response = await api.post("/api/auth/logout");
    return response.data;
  } catch (error) {
    throw normalizeError(error);
  }
}
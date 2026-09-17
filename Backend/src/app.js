import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import morgan from 'morgan';
import authRouter from './routes/auth.routes.js';
import chatRouter from './routes/chat.routes.js';
import uploadRouter from './routes/upload.routes.js';
import connectToDB from './config/db.js';

const app = express();

const isConfigured = (value) => Boolean(value && !value.startsWith("your_"));

app.get("/api/health", async (req, res) => {
  try {
    await connectToDB();
  } catch (error) {
    return res.status(503).json({
      status: "error",
      database: false,
      message: "Database connection is unavailable.",
    });
  }

  return res.status(200).json({
    status: "ok",
    providers: {
      gemini: isConfigured(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY),
      mistral: isConfigured(process.env.MISTRAL_API_KEY),
      tavily: isConfigured(process.env.TAVILY_API_KEY),
    },
    database: true,
    jwt: isConfigured(process.env.JWT_SECRET),
  });
});

app.use(async (req, res, next) => {
  try {
    await connectToDB();
    next();
  } catch (error) {
    console.error("Database unavailable:", error.message);
    res.status(503).json({
      error: "Database connection is unavailable. Check the backend MONGO_URI.",
    });
  }
});

app.use(
  morgan("dev", {
    stream: {
      write: (message) => console.log("MORGAN:", message.trim()),
    },
  })
);

// Production and development allowed origins
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  process.env.CLIENT_URL,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, server-to-server) or matching allowed origins
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.some((allowed) => origin.startsWith(allowed))) {
        callback(null, true);
      } else {
        // Fallback to allow client origin in production or development
        callback(null, true);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads'));

app.get("/", (req, res) => {
  res.send("Marfex AI Backend Running");
});

app.use("/api/auth", authRouter);
app.use("/api/chats", chatRouter);
app.use("/api/upload", uploadRouter);

export default app;
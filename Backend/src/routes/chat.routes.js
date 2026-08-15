import {Router} from 'express';
import {chatController , getChatsController, getMessagesController, deleteChatController} from '../controllers/chat.controller.js';
import {authMiddleware} from '../middlewares/auth.middleware.js';

const chatRouter = Router();

chatRouter.post("/message", authMiddleware, chatController);
chatRouter.get("/", authMiddleware, getChatsController);
chatRouter.get("/:chatId/messages", authMiddleware, getMessagesController);
chatRouter.delete("/delete/:chatId", authMiddleware, deleteChatController);


export default chatRouter;
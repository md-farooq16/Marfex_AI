import {Router} from 'express';
import {
  registerController,
  loginController,
  verifyEmailController,
  getMeController,
  logoutController,
  googleLoginController,
} from '../controllers/auth.controller.js';
import {authMiddleware} from '../middlewares/auth.middleware.js';
import {registerValidator, loginValidator} from '../validators/auth.validator.js';

const authRouter = Router();

authRouter.post("/register", registerValidator, registerController);
authRouter.get("/verify-email", verifyEmailController); 
authRouter.post("/login", loginValidator, loginController);
authRouter.post("/google", googleLoginController);
authRouter.get("/get-me", authMiddleware, getMeController);
authRouter.post('/logout', logoutController);

export default authRouter;
 
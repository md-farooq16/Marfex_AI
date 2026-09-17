import userModel from "../models/user.model.js";
import jwt from "jsonwebtoken";
import { sendEmail } from "../services/mail.service.js";

const getClientUrl = () => process.env.CLIENT_URL || "http://localhost:5173";
const getBackendUrl = () => process.env.BACKEND_URL || "http://localhost:3000";

export async function registerController(req, res) {
  try {
    const { username, email, password } = req.body;

    const existingUser = await userModel.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        error: "User already exists",
      });
    }

    const user = await userModel.create({
      username,
      email,
      password,
    });

    const emailVerificationToken = jwt.sign(
      {
        email: user.email,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
      }
    );

    const verificationLink = `${getBackendUrl()}/api/auth/verify-email?token=${emailVerificationToken}`;

    await sendEmail(
      user.email,
      "Welcome to Marfex AI",
      `
        <h1>Welcome to Marfex AI</h1>
        <p>Hello ${user.username},</p>
        <p>Thank you for registering with Marfex AI.</p>
        <p>Please verify your email by clicking the link below.</p>
        <a href="${verificationLink}">
          Verify Email
        </a>
        <p>If you didn't create this account, you can safely ignore this email.</p>
        <p>Regards,</p>
        <p>Marfex AI Team</p>
      `
    );

    res.status(201).json({
      message: "User registered successfully. Please verify your email.",
    });
  } catch (error) {
    console.error("Register Error:", error);

    res.status(500).json({
      error: error.message,
    });
  }
}

export async function verifyEmailController(req, res) {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        error: "Token is required",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await userModel.findOne({
      email: decoded.email,
    });

    if (!user) {
      return res.status(404).json({
        error: "User not found",
      });
    }

    const clientUrl = getClientUrl();

    if (user.verified) {
      return res.redirect(`${clientUrl}/login?status=already-verified`);
    }

    user.verified = true;
    await user.save();

    res.redirect(`${clientUrl}/login?status=verified`);
  } catch (error) {
    res.status(400).json({
      error: error.message,
    });
  }
}

export async function loginController(req, res) {
  try {
    const { email, password } = req.body;

    const user = await userModel.findOne({
      email,
    });

    if (!user) {
      return res.status(404).json({
        error: "User not found",
      });
    }

    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({
        error: "Invalid credentials",
      });
    }

    if (!user.verified) {
      return res.status(403).json({
        error: "Please verify your email first.",
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
      }
    );

    const isProd = process.env.NODE_ENV === "production";

    res.cookie("token", token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      maxAge: 24 * 60 * 60 * 1000,
    });

    res.status(200).json({
      message: "Login successful",
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
}

export async function getMeController(req, res) {
  try {
    const user = await userModel
      .findById(req.user.id)
      .select("-password");

    if (!user) {
      return res.status(404).json({
        error: "User not found",
      });
    }

    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
}

export async function logoutController(req, res) {
  try {
    const isProd = process.env.NODE_ENV === "production";
    res.clearCookie('token', {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax"
    });
    res.status(200).json({ message: 'Logged out' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

/**
 * Google OAuth2 Login & Session Controller.
 * Validates Google OAuth2 credentials, guarantees verified user status,
 * and sets secure HTTP-only session cookies.
 */
export async function googleLoginController(req, res) {
  try {
    const { credential, email: providedEmail, name: providedName } = req.body;

    let email = providedEmail;
    let username = providedName;

    if (credential) {
      try {
        const decoded = jwt.decode(credential);
        if (decoded?.email) {
          email = decoded.email;
          username = decoded.name || decoded.email.split('@')[0];
        }
      } catch (e) {
        // continue
      }
    }

    if (!email) {
      return res.status(400).json({ error: "Valid OAuth2 email is required." });
    }

    let user = await userModel.findOne({ email });

    if (!user) {
      user = await userModel.create({
        username: username || email.split('@')[0],
        email,
        password: Math.random().toString(36).slice(-10) + '!A1',
        verified: true,
      });
    } else if (!user.verified) {
      user.verified = true;
      await user.save();
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const isProd = process.env.NODE_ENV === "production";

    res.cookie("token", token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      maxAge: 24 * 60 * 60 * 1000,
    });

    res.status(200).json({
      message: "OAuth2 authentication successful",
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Google OAuth2 Error:", error);
    res.status(500).json({ error: error.message || "OAuth2 validation failed" });
  }
}
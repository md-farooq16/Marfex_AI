import nodemailer from "nodemailer";
import { google } from "googleapis";
import 'dotenv/config';

const OAuth2 = google.auth.OAuth2;

function createTransporter() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, EMAIL_USER, EMAIL_PASS } = process.env;

  // Direct Gmail SMTP with Google App Password (Fastest & Most Reliable)
  if (EMAIL_USER && EMAIL_PASS) {
    return nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS,
      },
    });
  }

  // Fallback to OAuth2 if configured
  if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_REFRESH_TOKEN) {
    const oauth2Client = new OAuth2(
      GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET,
      "https://developers.google.com/oauthplayground"
    );

    oauth2Client.setCredentials({ refresh_token: GOOGLE_REFRESH_TOKEN });

    return nodemailer.createTransport({
      service: "gmail",
      auth: {
        type: "OAuth2",
        user: EMAIL_USER,
        clientId: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        refreshToken: GOOGLE_REFRESH_TOKEN,
      },
    });
  }

  throw new Error("No valid email transport configuration (EMAIL_PASS or OAuth2 credentials) found.");
}

export async function sendEmail(to, subject, html) {
  try {
    const transporter = createTransporter();
    const info = await transporter.sendMail({
      from: `"Marfex AI" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });
    console.log("Email dispatched:", info.messageId);
    return info;
  } catch (error) {
    console.error("Email Delivery Error:", error.message);
    throw error;
  }
}
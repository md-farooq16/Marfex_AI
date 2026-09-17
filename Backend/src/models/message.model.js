import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    chat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
    },

    content: {
      type: String,
      required: true,
      trim: true,
    },

    role: {
      type: String,
      enum: ["user", "ai"],
      required: true,
    },

    webSearch: {
      type: Boolean,
      default: false,
    },

    sources: [
      {
        title: String,
        url: String,
        snippet: String,
      },
    ],

    attachments: [
      {
        name: String,
        url: String,
        fileType: String,
        size: Number,
        s3Key: String,
      },
    ],
  },
  {
    timestamps: true,
  }
);

const messageModel = mongoose.model("Message", messageSchema);

export default messageModel;
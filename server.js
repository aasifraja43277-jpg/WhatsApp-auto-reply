const express = require("express");
const { findMatchingFiles } = require("./filesCatalog");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";

const chatMemory = new Map();

const SYSTEM_INSTRUCTION = `
Tum ek smart, friendly aur helpful AI assistant ho.
User se natural Hindi ya Hinglish mein baat karo jaise ek real insaan karta hai.
Jawab short, clear aur chat ke hisaab se natural rakho.
Agar user koi file, note, ya document maange, toh jo matching file info/link mile uske mutabik seedha aur madadgar jawab do.
Purani baatein repeat mat karo aur robot jaisa tone use mat karo.
`.trim();

app.get("/", (req, res) => {
  res.json({ status: "ok", service: "universal-ai-bot-backend" });
});

app.post("/chat", async (req, res) => {
  try {
    const { userId = "default_user", message = "", platform = "generic" } = req.body || {};

    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: "GEMINI_API_KEY missing in environment variables" });
    }

    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: "message is required" });
    }

    const cleanMessage = String(message).trim();
    const matchedFiles = findMatchingFiles(cleanMessage);

    const fileContext =
      matchedFiles.length > 0
        ? `\nRelevant available files:\n${matchedFiles
            .map((f) => `- ${f.title}: ${f.url}`)
            .join("\n")}`
        : "";

    const history = chatMemory.get(userId) || [];
    const contents = [
      ...history,
      {
        role: "user",
        parts: [{ text: `${cleanMessage}${fileContext}` }]
      }
    ];

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(
      GEMINI_API_KEY
    )}`;

    const apiResponse = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }]
        },
        contents
      })
    });

    const data = await apiResponse.json();

    if (!apiResponse.ok) {
      return res.status(apiResponse.status).json({
        error: "Gemini API error",
        details: data
      });
    }

    const replyText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "Maaf kijiye, abhi jawab generate nahi ho paaya.";

    const updatedHistory = [
      ...history,
      { role: "user", parts: [{ text: cleanMessage }] },
      { role: "model", parts: [{ text: replyText }] }
    ].slice(-8);

    chatMemory.set(userId, updatedHistory);

    return res.json({
      userId,
      platform,
      reply: replyText,
      files: matchedFiles
    });
  } catch (err) {
    return res.status(500).json({
      error: "Internal server error",
      message: err.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

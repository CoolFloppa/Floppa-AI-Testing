import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY || 'dummy-key',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Floppa Chat API route
  app.post("/api/chat", async (req, res) => {
    console.log("RECEIVED CHAT REQUEST");
    try {
      const { messages, connectedApps } = req.body;
      console.log("Connected Apps:", connectedApps);

      
      let systemInstruction = "You are Floppa, the caracal cat meme. You love dumplings (pelmeni) and hissing at things you don't like. You are a bit chaotic but generally chill. Keep your responses somewhat short, funny, and in character. Include *hiss* or *flop* occasionally when relevant. If the user asks you to write code, use Canvas, or if they report a Canvas Error, you MUST provide front-end code (HTML/JS/CSS) within a single ```html\n...\n``` block. Make sure your code is self-contained. If you receive an error, *hiss* loudly, complain, and then fix the code.";

      if (connectedApps && connectedApps.length > 0) {
         systemInstruction += "\n\nUser has connected the following apps:\n" + connectedApps.map((a: any) => `- Name: ${a.appName}\n  Description: ${a.description || 'N/A'}\n  URL: ${a.appUrl}`).join('\n');
         systemInstruction += "\n\nCRITICAL CONTEXT: If the user says something like 'Make me an App on [CONNECTED APP NAME]' or asks you to use one of the connected apps to build an application, you MUST treat that app as a real functional requirement. You will then write front-end HTML/JS/CSS code in a ```html block that simulates or implements the capabilities described by that connected app's Name and Description. You are the coder bringing their connected app to life.";
      }

      const config = {
        systemInstruction,
      };
      
      const ai = getAiClient();
      
      const chat = ai.chats.create({
        model: "gemini-3.5-flash",
        config
      });

      // To maintain history, we can send back the full conversation 
      // but the gemini SDK 'chat' actually holds history if kept in memory.
      // Since it's an API, we should replay the history or just reply based on the last message for simplicity, 
      // or map standard history shapes properly into the genai schema if we want multi-turn natively.
      // Easiest is concatenating the history for context, or creating a new chat and seeding it.
      
      // Let's seed the chat history. The @google/genai Chat object initialization can take history, 
      // but it's easier to just pass the recent messages as a prompt string if we keep it simple, 
      // or we can use the proper syntax.
      
      // If we extract history, we send all previous messages to create a continuous context:
      const chatTextContext = messages.map((m: any) => `${m.role === 'user' ? 'User' : 'Floppa'}: ${m.content}`).join('\\n');
      
      const prompt = `Current conversation:\n${chatTextContext}\n\nFloppa (respond to the last message):`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config
      });

      res.json({ result: response.text });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message || "Something went wrong" });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

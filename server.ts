import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mp3",
  "audio/mpeg",
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/aac",
  "audio/flac",
]);

const LANG_NAMES: Record<string, string> = {
  "pt-BR": "Português (Brasil)",
  "pt-PT": "Português (Portugal)",
  "en-US": "Inglês",
  "es-ES": "Espanhol",
};

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "30mb" }));

  app.post("/api/transcribe", async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(500).json({
          error: "Chave GEMINI_API_KEY não configurada no servidor (Settings > Secrets).",
        });
        return;
      }

      const body = req.body as {
        audioBase64?: unknown;
        mimeType?: unknown;
        lang?: unknown;
      };

      const audioBase64 = typeof body?.audioBase64 === "string" ? body.audioBase64.trim() : "";
      const rawMime = typeof body?.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "audio/wav";
      const mimeType = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : "audio/wav";
      const lang = typeof body?.lang === "string" ? body.lang : "pt-BR";

      if (!audioBase64 || audioBase64.length < 64) {
        res.status(400).json({ error: "Áudio inválido ou vazio para transcrição." });
        return;
      }

      const langName = LANG_NAMES[lang] || lang;
      const prompt = `Transcreva exatamente todas as palavras faladas neste áudio em ${langName}. Retorne apenas o texto falado na ordem correta com pontuação natural, sem marcações de tempo, sem rótulos de locutor e sem explicações extras. Se não houver fala audível, retorne apenas vazio.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            { text: prompt },
          ],
        },
      });

      const text = (response.text ?? "").trim();
      res.json({ text });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Erro ao processar reconhecimento de fala no servidor.";
      console.error("Transcription error:", message);
      res.status(502).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FreeCutFast server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

import "dotenv/config";
import express from "express";
import fs from "fs";
import os from "os";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const execFileAsync = promisify(execFile);
const FFMPEG_BIN = "/usr/bin/ffmpeg";
const FFPROBE_BIN = "/usr/bin/ffprobe";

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

async function analyzeAndPunctuateText(
  ai: GoogleGenAI,
  rawText: string,
  lang: string,
  autoPunctuate: boolean,
  identifyWords: boolean
): Promise<{ text: string; keywords: string[] }> {
  const trimmed = rawText.trim();
  if (!trimmed) return { text: "", keywords: [] };

  const langName = LANG_NAMES[lang] || lang;
  const punctuationRule = autoPunctuate
    ? "Aplique pontuação automática precisa (pontos finais, vírgulas, interrogações, exclamações) e capitalização natural nas frases, sem alterar nem inventar palavras faladas."
    : "Mantenha exatamente as palavras faladas, removendo pontuações finais desnecessárias e mantendo o texto limpo sem adicionar palavras novas.";
  const keywordRule = identifyWords
    ? "Identifique de 3 a 12 palavras-chave principais (substantivos, verbos de ação, números, termos de alto impacto) presentes exatamente no texto para destaque visual em legendas."
    : "Retorne lista vazia para keywords.";

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Idioma: ${langName}.\n${punctuationRule}\n${keywordRule}\n\nTexto:\n${trimmed}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          text: {
            type: Type.STRING,
            description: "Texto final formatado conforme as regras de pontuação.",
          },
          keywords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Palavras-chave exatas extraídas do texto para destaque.",
          },
        },
        required: ["text", "keywords"],
      },
    },
  });

  const rawJson = (response.text ?? "").trim();
  const parsed = JSON.parse(rawJson) as { text?: string; keywords?: string[] };
  return {
    text: typeof parsed.text === "string" && parsed.text.trim() ? parsed.text.trim() : trimmed,
    keywords: Array.isArray(parsed.keywords)
      ? parsed.keywords.filter((k): k is string => typeof k === "string" && k.trim().length > 0)
      : [],
  };
}

function extractResponseText(response: {
  text?: string;
  candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
}): string {
  const direct = typeof response.text === "string" ? response.text.trim() : "";
  if (direct) return direct;
  const parts = response.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .filter((p) => !p?.thought && typeof p?.text === "string")
    .map((p) => p.text!.trim())
    .filter(Boolean)
    .join(" ")
    .trim();
}

function cleanTranscriptText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const normalized = trimmed
    .toLowerCase()
    .replace(/^[\[\(<\s]+|[\]\)>\s.]+$/g, "");
  if (
    normalized === "vazio" ||
    normalized === "empty" ||
    normalized === "silencio" ||
    normalized === "silêncio" ||
    normalized === "silence" ||
    normalized === "sem fala" ||
    normalized === "no speech" ||
    normalized === "inaudivel" ||
    normalized === "inaudível"
  ) {
    return "";
  }
  return trimmed;
}

type ExportFormatId =
  | "mp4"
  | "mov"
  | "mkv"
  | "avi"
  | "webm"
  | "mpeg"
  | "m4v"
  | "wmv"
  | "flv"
  | "ts"
  | "mxf";

type ExportCodecId = "h264" | "h265" | "av1" | "vp9" | "prores" | "dnxhr" | "mpeg2";

const VALID_EXPORT_FORMATS = new Set<ExportFormatId>([
  "mp4",
  "mov",
  "mkv",
  "avi",
  "webm",
  "mpeg",
  "m4v",
  "wmv",
  "flv",
  "ts",
  "mxf",
]);

const VALID_EXPORT_CODECS = new Set<ExportCodecId>([
  "h264",
  "h265",
  "av1",
  "vp9",
  "prores",
  "dnxhr",
  "mpeg2",
]);

const FORMAT_META: Record<
  ExportFormatId,
  { muxer: string; ext: string; mime: string; codecs: ExportCodecId[]; defaultCodec: ExportCodecId }
> = {
  mp4: { muxer: "mp4", ext: "mp4", mime: "video/mp4", codecs: ["h264", "h265", "av1", "vp9", "mpeg2"], defaultCodec: "h264" },
  mov: { muxer: "mov", ext: "mov", mime: "video/quicktime", codecs: ["h264", "h265", "prores", "dnxhr", "mpeg2"], defaultCodec: "prores" },
  mkv: { muxer: "matroska", ext: "mkv", mime: "video/x-matroska", codecs: ["h264", "h265", "av1", "vp9", "prores", "dnxhr", "mpeg2"], defaultCodec: "h264" },
  avi: { muxer: "avi", ext: "avi", mime: "video/x-msvideo", codecs: ["h264", "mpeg2", "h265"], defaultCodec: "h264" },
  webm: { muxer: "webm", ext: "webm", mime: "video/webm", codecs: ["vp9", "av1"], defaultCodec: "vp9" },
  mpeg: { muxer: "mpeg", ext: "mpeg", mime: "video/mpeg", codecs: ["mpeg2"], defaultCodec: "mpeg2" },
  m4v: { muxer: "mp4", ext: "m4v", mime: "video/x-m4v", codecs: ["h264", "h265"], defaultCodec: "h264" },
  wmv: { muxer: "asf", ext: "wmv", mime: "video/x-ms-wmv", codecs: ["h264", "mpeg2"], defaultCodec: "h264" },
  flv: { muxer: "flv", ext: "flv", mime: "video/x-flv", codecs: ["h264"], defaultCodec: "h264" },
  ts: { muxer: "mpegts", ext: "ts", mime: "video/mp2t", codecs: ["h264", "h265", "mpeg2"], defaultCodec: "h264" },
  mxf: { muxer: "mxf", ext: "mxf", mime: "application/mxf", codecs: ["dnxhr", "mpeg2", "h264"], defaultCodec: "dnxhr" },
};

function sanitizeExt(rawName: string, fallback = "bin"): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(rawName.trim());
  return m ? m[1].toLowerCase() : fallback;
}

interface ProbeSummary {
  container: string;
  videoCodec: string;
  audioCodec: string;
  width: number;
  height: number;
  duration: number;
  hasVideo: boolean;
  hasAudio: boolean;
}

async function probeMediaFile(filePath: string): Promise<ProbeSummary> {
  try {
    const { stdout } = await execFileAsync(
      FFPROBE_BIN,
      ["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", filePath],
      { maxBuffer: 8 * 1024 * 1024, timeout: 60000 }
    );
    const info = JSON.parse(stdout || "{}") as {
      format?: { format_name?: string; duration?: string };
      streams?: Array<{
        codec_type?: string;
        codec_name?: string;
        width?: number;
        height?: number;
        duration?: string;
      }>;
    };
    const streams = Array.isArray(info.streams) ? info.streams : [];
    const vStream = streams.find((s) => s.codec_type === "video");
    const aStream = streams.find((s) => s.codec_type === "audio");
    const fmtRaw = String(info.format?.format_name || "").split(",")[0].trim();
    const dur = Number(info.format?.duration || vStream?.duration || aStream?.duration || 0);
    return {
      container: fmtRaw,
      videoCodec: String(vStream?.codec_name || ""),
      audioCodec: String(aStream?.codec_name || ""),
      width: Number(vStream?.width || 0),
      height: Number(vStream?.height || 0),
      duration: Number.isFinite(dur) ? dur : 0,
      hasVideo: Boolean(vStream),
      hasAudio: Boolean(aStream),
    };
  } catch {
    return {
      container: "",
      videoCodec: "",
      audioCodec: "",
      width: 0,
      height: 0,
      duration: 0,
      hasVideo: false,
      hasAudio: false,
    };
  }
}

function buildFfmpegExportArgs(
  inputPath: string,
  outputPath: string,
  formatId: ExportFormatId,
  requestedCodec: ExportCodecId,
  quality: string,
  fps: number,
  hasAudio: boolean
): { args: string[]; finalCodec: ExportCodecId } {
  const fmeta = FORMAT_META[formatId];
  const codec = fmeta.codecs.includes(requestedCodec) ? requestedCodec : fmeta.defaultCodec;
  const qIdx = quality === "rascunho" ? 0 : quality === "padrao" ? 1 : quality === "maxima" ? 3 : 2;

  const crf264 = ["28", "23", "18", "14"][qIdx];
  const crf265 = ["30", "25", "20", "16"][qIdx];
  const crfAv1 = ["38", "32", "26", "20"][qIdx];
  const crfVp9 = ["36", "30", "24", "18"][qIdx];
  const mpegQ = ["8", "5", "3", "2"][qIdx];
  const proresProfile = ["0", "1", "2", "3"][qIdx];
  const preset = qIdx === 3 ? "medium" : qIdx === 0 ? "ultrafast" : "veryfast";

  const args: string[] = [
    "-y",
    "-i",
    inputPath,
    "-vf",
    "scale=trunc(iw/2)*2:trunc(ih/2)*2",
  ];

  if (formatId === "mpeg" || formatId === "mxf") {
    args.push("-r", String(fps));
  }

  if (codec === "h264") {
    args.push("-c:v", "libx264", "-preset", preset, "-crf", crf264, "-pix_fmt", "yuv420p");
  } else if (codec === "h265") {
    args.push("-c:v", "libx265", "-preset", preset, "-crf", crf265, "-pix_fmt", "yuv420p");
    if (formatId === "mp4" || formatId === "mov" || formatId === "m4v") {
      args.push("-tag:v", "hvc1");
    }
  } else if (codec === "av1") {
    args.push(
      "-c:v",
      "libaom-av1",
      "-crf",
      crfAv1,
      "-b:v",
      "0",
      "-cpu-used",
      "8",
      "-row-mt",
      "1",
      "-pix_fmt",
      "yuv420p"
    );
  } else if (codec === "vp9") {
    args.push(
      "-c:v",
      "libvpx-vp9",
      "-crf",
      crfVp9,
      "-b:v",
      "0",
      "-deadline",
      "realtime",
      "-cpu-used",
      "5",
      "-row-mt",
      "1",
      "-pix_fmt",
      "yuv420p"
    );
  } else if (codec === "prores") {
    args.push(
      "-c:v",
      "prores_ks",
      "-profile:v",
      proresProfile,
      "-vendor",
      "apl0",
      "-pix_fmt",
      "yuv422p10le"
    );
  } else if (codec === "dnxhr") {
    args.push("-c:v", "dnxhd", "-profile:v", "dnxhr_hq", "-pix_fmt", "yuv422p");
  } else {
    args.push("-c:v", "mpeg2video", "-q:v", mpegQ, "-pix_fmt", "yuv420p");
  }

  if (hasAudio) {
    if (formatId === "webm") {
      args.push("-c:a", "libopus", "-b:a", "192k", "-ar", "48000");
    } else if (formatId === "mpeg") {
      args.push("-c:a", "mp2", "-b:a", "192k", "-ar", "48000");
    } else if (formatId === "mxf") {
      args.push("-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2");
    } else if (formatId === "avi" || formatId === "wmv") {
      args.push("-c:a", "libmp3lame", "-b:a", "192k", "-ar", "48000");
    } else if ((formatId === "mov" || formatId === "mkv") && (codec === "prores" || codec === "dnxhr")) {
      args.push("-c:a", "pcm_s16le", "-ar", "48000");
    } else {
      args.push("-c:a", "aac", "-b:a", "192k", "-ar", "48000");
    }
  } else {
    args.push("-an");
  }

  if (formatId === "mp4" || formatId === "mov" || formatId === "m4v") {
    args.push("-movflags", "+faststart");
  }

  args.push("-f", fmeta.muxer, outputPath);
  return { args, finalCodec: codec };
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
        autoPunctuate?: unknown;
        identifyWords?: unknown;
      };

      const audioBase64 = typeof body?.audioBase64 === "string" ? body.audioBase64.trim() : "";
      const rawMime = typeof body?.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "audio/wav";
      const mimeType = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : "audio/wav";
      const lang = typeof body?.lang === "string" ? body.lang : "pt-BR";
      const autoPunctuate = body?.autoPunctuate !== false;
      const identifyWords = body?.identifyWords !== false;

      if (!audioBase64 || audioBase64.length < 64) {
        res.status(400).json({ error: "Áudio inválido ou vazio para transcrição." });
        return;
      }

      const langName = LANG_NAMES[lang] || lang;
      const audioPart = {
        inlineData: {
          mimeType,
          data: audioBase64,
        },
      };

      let rawText = "";
      let primaryErr: unknown = null;
      let finishReason = "";

      try {
        const response = await ai.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: {
            parts: [
              audioPart,
              {
                text: `Transcribe all spoken words in this audio in ${langName}.`,
              },
            ],
          },
        });
        finishReason = String(response.candidates?.[0]?.finishReason || "");
        rawText = cleanTranscriptText(extractResponseText(response));
      } catch (err) {
        primaryErr = err;
        console.warn(
          "Primary transcribe fallback triggered:",
          err instanceof Error ? err.message : err
        );
      }

      if (!rawText) {
        try {
          const fallbackResponse = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: {
              parts: [
                audioPart,
                {
                  text: `Ouça atentamente este áudio em ${langName} e transcreva fielmente toda fala, voz ou narração audível (mesmo se estiver baixa ou com música de fundo). Retorne apenas as palavras faladas na ordem exata.`,
                },
              ],
            },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
          const fbReason = String(fallbackResponse.candidates?.[0]?.finishReason || "");
          if (fbReason && fbReason !== "STOP") {
            finishReason = fbReason;
          }
          const fbBlock = String(fallbackResponse.promptFeedback?.blockReason || "");
          if (fbBlock) {
            res.status(502).json({
              error: `Áudio bloqueado pelo filtro de segurança (${fbBlock}).`,
            });
            return;
          }
          rawText = cleanTranscriptText(extractResponseText(fallbackResponse));
        } catch (fallbackErr) {
          if (primaryErr) throw primaryErr;
          throw fallbackErr;
        }
      }

      if (!rawText) {
        if (primaryErr) {
          throw primaryErr;
        }
        res.json({
          text: "",
          keywords: [],
          reason: finishReason && finishReason !== "STOP"
            ? `Transcrição interrompida (${finishReason}).`
            : "Os modelos de áudio não detectaram palavras faladas neste trecho.",
        });
        return;
      }

      if (autoPunctuate || identifyWords) {
        try {
          const enriched = await analyzeAndPunctuateText(
            ai,
            rawText,
            lang,
            autoPunctuate,
            identifyWords
          );
          res.json(enriched);
          return;
        } catch (polishErr) {
          console.warn("Smart text post-processing fallback:", polishErr);
        }
      }

      res.json({ text: rawText, keywords: [] });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Erro ao processar reconhecimento de fala no servidor.";
      console.error("Transcription error:", message);
      res.status(502).json({ error: message });
    }
  });

  app.post("/api/smart-text", async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(500).json({
          error: "Chave GEMINI_API_KEY não configurada no servidor (Settings > Secrets).",
        });
        return;
      }

      const body = req.body as {
        text?: unknown;
        lang?: unknown;
        autoPunctuate?: unknown;
        identifyWords?: unknown;
      };

      const rawText = typeof body?.text === "string" ? body.text.trim() : "";
      const lang = typeof body?.lang === "string" ? body.lang : "pt-BR";
      const autoPunctuate = body?.autoPunctuate !== false;
      const identifyWords = body?.identifyWords !== false;

      if (!rawText) {
        res.status(400).json({ error: "Texto vazio para pontuação e análise." });
        return;
      }

      const result = await analyzeAndPunctuateText(
        ai,
        rawText,
        lang,
        autoPunctuate,
        identifyWords
      );
      res.json(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Erro ao pontuar e identificar palavras no servidor.";
      console.error("Smart text error:", message);
      res.status(502).json({ error: message });
    }
  });

  const rawMediaMiddleware = express.raw({ type: "application/octet-stream", limit: "250mb" });

  app.post("/api/media/probe", rawMediaMiddleware, async (req, res) => {
    let tmpDir = "";
    try {
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || !buf.length) {
        res.status(400).json({ error: "Arquivo vazio para análise." });
        return;
      }
      const rawName = decodeURIComponent(String(req.header("x-filename") || "media.bin"));
      const ext = sanitizeExt(rawName);
      tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "fcf-probe-"));
      const inPath = path.join(tmpDir, `input.${ext}`);
      await fs.promises.writeFile(inPath, buf);
      const summary = await probeMediaFile(inPath);
      res.json(summary);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao analisar mídia.";
      res.status(500).json({ error: msg });
    } finally {
      if (tmpDir) await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  });

  app.post("/api/media/import", rawMediaMiddleware, async (req, res) => {
    let tmpDir = "";
    try {
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || !buf.length) {
        res.status(400).json({ error: "Arquivo vazio para importação." });
        return;
      }
      const rawName = decodeURIComponent(String(req.header("x-filename") || "video.bin"));
      const ext = sanitizeExt(rawName);
      tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "fcf-import-"));
      const inPath = path.join(tmpDir, `input.${ext}`);
      const outPath = path.join(tmpDir, "preview.mp4");
      await fs.promises.writeFile(inPath, buf);

      const probe = await probeMediaFile(inPath);
      const ffArgs: string[] = ["-y", "-i", inPath];
      if (probe.hasVideo) {
        ffArgs.push(
          "-vf",
          "scale=trunc(iw/2)*2:trunc(ih/2)*2",
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "19",
          "-pix_fmt",
          "yuv420p"
        );
      } else {
        ffArgs.push("-vn");
      }
      if (probe.hasAudio) {
        ffArgs.push("-c:a", "aac", "-b:a", "192k", "-ar", "48000");
      } else {
        ffArgs.push("-an");
      }
      ffArgs.push("-movflags", "+faststart", "-f", "mp4", outPath);

      await execFileAsync(FFMPEG_BIN, ffArgs, { maxBuffer: 16 * 1024 * 1024, timeout: 300000 });
      const outProbe = await probeMediaFile(outPath);
      const outBuf = await fs.promises.readFile(outPath);

      res.setHeader("Content-Type", probe.hasVideo ? "video/mp4" : "audio/mp4");
      res.setHeader("X-Source-Container", encodeURIComponent(probe.container || ext));
      res.setHeader("X-Source-Codec", encodeURIComponent(probe.videoCodec || ""));
      res.setHeader("X-Audio-Codec", encodeURIComponent(probe.audioCodec || ""));
      res.setHeader("X-Video-Width", String(probe.width || outProbe.width || 0));
      res.setHeader("X-Video-Height", String(probe.height || outProbe.height || 0));
      res.setHeader("X-Video-Duration", String(probe.duration || outProbe.duration || 0));
      res.send(outBuf);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Não foi possível decodificar o vídeo no servidor.";
      console.error("Media import error:", msg);
      res.status(502).json({ error: msg });
    } finally {
      if (tmpDir) await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  });

  app.post("/api/media/export", rawMediaMiddleware, async (req, res) => {
    let tmpDir = "";
    try {
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || !buf.length) {
        res.status(400).json({ error: "Vídeo intermediário vazio para exportação." });
        return;
      }
      const rawFmt = String(req.header("x-format") || "mp4").toLowerCase() as ExportFormatId;
      const rawCodec = String(req.header("x-codec") || "h264").toLowerCase() as ExportCodecId;
      const quality = String(req.header("x-quality") || "alta").toLowerCase();
      const fpsRaw = Number(req.header("x-fps") || "30");
      const fps = [24, 25, 30, 50, 60].includes(fpsRaw) ? fpsRaw : 30;
      const srcExt = String(req.header("x-source-ext") || "mp4").toLowerCase() === "webm" ? "webm" : "mp4";

      const formatId: ExportFormatId = VALID_EXPORT_FORMATS.has(rawFmt) ? rawFmt : "mp4";
      const requestedCodec: ExportCodecId = VALID_EXPORT_CODECS.has(rawCodec) ? rawCodec : "h264";
      const fmeta = FORMAT_META[formatId];

      tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "fcf-export-"));
      const inPath = path.join(tmpDir, `intermediate.${srcExt}`);
      const outPath = path.join(tmpDir, `export.${fmeta.ext}`);
      await fs.promises.writeFile(inPath, buf);

      const probe = await probeMediaFile(inPath);
      const { args, finalCodec } = buildFfmpegExportArgs(
        inPath,
        outPath,
        formatId,
        requestedCodec,
        quality,
        fps,
        probe.hasAudio
      );

      await execFileAsync(FFMPEG_BIN, args, { maxBuffer: 16 * 1024 * 1024, timeout: 300000 });
      const outBuf = await fs.promises.readFile(outPath);

      res.setHeader("Content-Type", fmeta.mime);
      res.setHeader("X-Export-Format", formatId);
      res.setHeader("X-Export-Codec", finalCodec);
      res.setHeader("X-Export-Ext", fmeta.ext);
      res.send(outBuf);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao transcodificar vídeo para o formato selecionado.";
      console.error("Media export error:", msg);
      res.status(502).json({ error: msg });
    } finally {
      if (tmpDir) await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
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

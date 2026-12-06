import type { VideoCodecId, VideoFormatId } from "../types/editor";

export type FormatPriority = "Essencial" | "Alta" | "Média" | "Baixa" | "Avançada";

export interface VideoFormatSpec {
  id: VideoFormatId;
  name: string;
  extensions: string[];
  primaryExt: string;
  priority: FormatPriority;
  mimeType: string;
  codecs: VideoCodecId[];
  defaultCodec: VideoCodecId;
  description: string;
}

export interface VideoCodecSpec {
  id: VideoCodecId;
  name: string;
  shortName: string;
  usage: string;
  compatibleFormats: VideoFormatId[];
}

export const VIDEO_FORMATS: VideoFormatSpec[] = [
  {
    id: "mp4",
    name: "MP4",
    extensions: [".mp4"],
    primaryExt: "mp4",
    priority: "Essencial",
    mimeType: "video/mp4",
    codecs: ["h264", "h265", "av1", "vp9", "mpeg2"],
    defaultCodec: "h264",
    description: "Padrão universal para web, redes sociais e dispositivos",
  },
  {
    id: "mov",
    name: "MOV",
    extensions: [".mov"],
    primaryExt: "mov",
    priority: "Essencial",
    mimeType: "video/quicktime",
    codecs: ["h264", "h265", "prores", "dnxhr", "mpeg2"],
    defaultCodec: "prores",
    description: "QuickTime · Ideal para Apple e edição profissional (ProRes / DNxHR)",
  },
  {
    id: "mkv",
    name: "MKV",
    extensions: [".mkv"],
    primaryExt: "mkv",
    priority: "Essencial",
    mimeType: "video/x-matroska",
    codecs: ["h264", "h265", "av1", "vp9", "prores", "dnxhr", "mpeg2"],
    defaultCodec: "h264",
    description: "Matroska · Suporta praticamente todos os codecs com alta fidelidade",
  },
  {
    id: "avi",
    name: "AVI",
    extensions: [".avi"],
    primaryExt: "avi",
    priority: "Alta",
    mimeType: "video/x-msvideo",
    codecs: ["h264", "mpeg2", "h265"],
    defaultCodec: "h264",
    description: "Contêiner clássico Windows para compatibilidade ampla",
  },
  {
    id: "webm",
    name: "WebM",
    extensions: [".webm"],
    primaryExt: "webm",
    priority: "Alta",
    mimeType: "video/webm",
    codecs: ["vp9", "av1"],
    defaultCodec: "vp9",
    description: "Otimizado para navegadores web e streaming leve",
  },
  {
    id: "mpeg",
    name: "MPEG",
    extensions: [".mpeg", ".mpg"],
    primaryExt: "mpeg",
    priority: "Média",
    mimeType: "video/mpeg",
    codecs: ["mpeg2"],
    defaultCodec: "mpeg2",
    description: "Padrão MPEG Program Stream para sistemas e reprodutores legados",
  },
  {
    id: "m4v",
    name: "M4V",
    extensions: [".m4v"],
    primaryExt: "m4v",
    priority: "Média",
    mimeType: "video/x-m4v",
    codecs: ["h264", "h265"],
    defaultCodec: "h264",
    description: "Derivado de MP4 voltado para ecossistema Apple/iTunes",
  },
  {
    id: "wmv",
    name: "WMV",
    extensions: [".wmv"],
    primaryExt: "wmv",
    priority: "Média",
    mimeType: "video/x-ms-wmv",
    codecs: ["h264", "mpeg2"],
    defaultCodec: "h264",
    description: "Windows Media Video · Compatível com players corporativos Windows",
  },
  {
    id: "flv",
    name: "FLV",
    extensions: [".flv"],
    primaryExt: "flv",
    priority: "Baixa",
    mimeType: "video/x-flv",
    codecs: ["h264"],
    defaultCodec: "h264",
    description: "Flash Video · Legado para fluxos RTMP e arquivos antigos",
  },
  {
    id: "ts",
    name: "TS",
    extensions: [".ts"],
    primaryExt: "ts",
    priority: "Média",
    mimeType: "video/mp2t",
    codecs: ["h264", "h265", "mpeg2"],
    defaultCodec: "h264",
    description: "MPEG Transport Stream · Transmissão digital e broadcast",
  },
  {
    id: "mxf",
    name: "MXF",
    extensions: [".mxf"],
    primaryExt: "mxf",
    priority: "Avançada",
    mimeType: "application/mxf",
    codecs: ["dnxhr", "mpeg2", "h264"],
    defaultCodec: "dnxhr",
    description: "Material Exchange Format · Intercâmbio profissional de TV e cinema",
  },
];

export const VIDEO_CODECS: VideoCodecSpec[] = [
  {
    id: "h264",
    name: "H.264 / AVC",
    shortName: "H.264",
    usage: "Compatibilidade universal",
    compatibleFormats: ["mp4", "mov", "mkv", "avi", "m4v", "wmv", "flv", "ts", "mxf"],
  },
  {
    id: "h265",
    name: "H.265 / HEVC",
    shortName: "H.265",
    usage: "Alta qualidade e arquivos menores",
    compatibleFormats: ["mp4", "mov", "mkv", "avi", "m4v", "ts"],
  },
  {
    id: "av1",
    name: "AV1",
    shortName: "AV1",
    usage: "Compressão moderna",
    compatibleFormats: ["mp4", "mkv", "webm"],
  },
  {
    id: "vp9",
    name: "VP9",
    shortName: "VP9",
    usage: "Web e streaming",
    compatibleFormats: ["webm", "mkv", "mp4"],
  },
  {
    id: "prores",
    name: "ProRes",
    shortName: "ProRes",
    usage: "Edição profissional",
    compatibleFormats: ["mov", "mkv"],
  },
  {
    id: "dnxhr",
    name: "DNxHR",
    shortName: "DNxHR",
    usage: "Pós-produção profissional",
    compatibleFormats: ["mov", "mkv", "mxf"],
  },
  {
    id: "mpeg2",
    name: "MPEG-2",
    shortName: "MPEG-2",
    usage: "Compatibilidade com vídeos antigos",
    compatibleFormats: ["mpeg", "ts", "avi", "mov", "mkv", "mp4", "mxf", "wmv"],
  },
];

export const ALL_VIDEO_EXTENSIONS = VIDEO_FORMATS.flatMap((f) => f.extensions);
export const ALL_AUDIO_EXTENSIONS = [".mp3", ".wav", ".ogg", ".m4a", ".aac", ".flac", ".wma", ".opus"];
export const ALL_IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp"];

export const MEDIA_FILE_ACCEPT = [
  "video/*",
  "audio/*",
  "image/*",
  ...ALL_VIDEO_EXTENSIONS,
  ...ALL_AUDIO_EXTENSIONS,
  ...ALL_IMAGE_EXTENSIONS,
  ".mts",
  ".m2ts",
].join(",");

export const AUDIO_VIDEO_ACCEPT = [
  "audio/*",
  "video/*",
  ...ALL_AUDIO_EXTENSIONS,
  ...ALL_VIDEO_EXTENSIONS,
].join(",");

export function detectFileExtension(name: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(name.trim());
  return m ? m[1].toLowerCase() : "";
}

export function isKnownVideoExtension(name: string): boolean {
  const ext = "." + detectFileExtension(name);
  return ALL_VIDEO_EXTENSIONS.includes(ext) || ext === ".mts" || ext === ".m2ts";
}

export function isSupportedMediaFile(file: File): boolean {
  if (/^(video|audio|image)\//.test(file.type)) return true;
  if (file.type === "application/mxf") return true;
  const ext = "." + detectFileExtension(file.name);
  return (
    ALL_VIDEO_EXTENSIONS.includes(ext) ||
    ALL_AUDIO_EXTENSIONS.includes(ext) ||
    ALL_IMAGE_EXTENSIONS.includes(ext) ||
    ext === ".mts" ||
    ext === ".m2ts"
  );
}

export function getFormatSpec(id: string): VideoFormatSpec | undefined {
  return VIDEO_FORMATS.find((f) => f.id === id);
}

export function getCodecSpec(id: string): VideoCodecSpec | undefined {
  return VIDEO_CODECS.find((c) => c.id === id);
}

export function getCompatibleCodecs(formatId: VideoFormatId): VideoCodecSpec[] {
  const fmt = getFormatSpec(formatId);
  if (!fmt) return VIDEO_CODECS;
  return VIDEO_CODECS.filter((c) => fmt.codecs.includes(c.id));
}

export function getBestCodecForFormat(formatId: VideoFormatId, preferred?: VideoCodecId): VideoCodecId {
  const fmt = getFormatSpec(formatId);
  if (!fmt) return "h264";
  if (preferred && fmt.codecs.includes(preferred)) return preferred;
  return fmt.defaultCodec;
}

export function formatContainerLabel(rawNameOrExt?: string): string {
  if (!rawNameOrExt) return "";
  const clean = rawNameOrExt.toLowerCase().replace(/^\./, "");
  if (clean === "mpg" || clean === "mpeg") return "MPEG";
  if (clean === "matroska") return "MKV";
  if (clean === "mpegts") return "TS";
  if (clean === "asf") return "WMV";
  if (clean === "quicktime") return "MOV";
  return clean.toUpperCase();
}

export function formatCodecBadge(rawCodec?: string): string {
  if (!rawCodec) return "";
  const c = rawCodec.toLowerCase();
  if (c === "h264" || c === "avc" || c === "avc1") return "H.264";
  if (c === "hevc" || c === "h265" || c === "hvc1") return "H.265";
  if (c === "av1" || c === "libaom-av1") return "AV1";
  if (c === "vp9") return "VP9";
  if (c === "vp8") return "VP8";
  if (c.includes("prores")) return "ProRes";
  if (c.includes("dnxhd") || c.includes("dnxhr")) return "DNxHR";
  if (c === "mpeg2video" || c === "mpeg2") return "MPEG-2";
  if (c === "wmv2" || c === "wmv3" || c === "vc1") return "WMV";
  if (c === "flv1" || c === "flv") return "FLV";
  return rawCodec.toUpperCase();
}

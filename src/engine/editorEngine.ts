import type {
  AspectRatio,
  CaptionAnim,
  CaptionConfig,
  CaptionStyle,
  CaptionWord,
  Clip,
  CustomFontRecord,
  ExportConfig,
  FitMode,
  Marker,
  MediaItem,
  SerializedProjectPayload,
  TextAlign,
  TextCase,
  TextOverlay,
  TimeRange,
  Track,
  VideoCodecId,
  VideoFormatId,
} from "../types/editor";
import { BUILTIN_FONTS, FontOption, registerCustomFont, sanitizeFontName, warmBuiltinFonts } from "./fonts";
import {
  VIDEO_FORMATS,
  detectFileExtension,
  formatCodecBadge,
  formatContainerLabel,
  getBestCodecForFormat,
  getCodecSpec,
  getFormatSpec,
  isKnownVideoExtension,
  isSupportedMediaFile,
} from "./mediaFormats";
import {
  deleteCustomFontFromDB,
  deleteProjectFromDB,
  listCustomFontsFromDB,
  listSavedProjects,
  loadProjectFromDB,
  saveCustomFontToDB,
  saveProjectToDB,
  blobToDataUrl,
  dataUrlToBlob,
} from "./storage";

declare global {
  interface Window {
    Mp4Muxer?: {
      ArrayBufferTarget: new () => { buffer: ArrayBuffer };
      Muxer: new (opts: Record<string, unknown>) => {
        addVideoChunk: (chunk: EncodedVideoChunk, meta?: EncodedVideoChunkMetadata) => void;
        addAudioChunk: (chunk: EncodedAudioChunk, meta?: EncodedAudioChunkMetadata) => void;
        finalize: () => void;
      };
    };
  }
}

export const HDR = 132;
export const RH: Record<"t" | "v" | "a", number> = { t: 32, v: 50, a: 46 };
export const PXS_MIN = 4;
export const PXS_MAX = 2400;

export type GuideMode = "off" | "safe" | "thirds" | "center" | "all";
export type PreviewRes = 360 | 480 | 720 | 1080;

export const PRESETS: Record<string, string> = {
  none: "",
  vivid: "saturate(1.5) contrast(1.15)",
  cinema: "contrast(1.2) saturate(.85) sepia(.15) hue-rotate(-8deg)",
  quente: "sepia(.25) saturate(1.3) brightness(1.04) hue-rotate(-10deg)",
  cold: "hue-rotate(-18deg) saturate(1.1) brightness(1.02)",
  vintage: "sepia(.4) contrast(1.1) brightness(1.05) saturate(1.3)",
  neon: "saturate(2) contrast(1.25) hue-rotate(12deg) brightness(1.05)",
  fade: "contrast(.85) saturate(.7) brightness(1.1)",
  dark: "brightness(.82) contrast(1.15) saturate(.85)",
  pb: "grayscale(1)",
  sepia: "sepia(.85)",
  neg: "invert(1)",
};

export const FX_LABEL: Record<string, string> = {
  none: "Nenhum",
  vivid: "Vívido",
  cinema: "Cinema",
  quente: "Quente",
  cold: "Frio",
  vintage: "Vintage",
  neon: "Neon gamer",
  fade: "Desbotado",
  dark: "Escuro",
  pb: "Preto e branco",
  sepia: "Sépia",
  neg: "Negativo",
};

export const BLENDS: Array<[GlobalCompositeOperation, string]> = [
  ["source-over", "Normal"],
  ["lighter", "Adicionar"],
  ["screen", "Tela (screen)"],
  ["multiply", "Multiplicar"],
  ["overlay", "Sobrepor (overlay)"],
  ["lighten", "Mais claro"],
  ["darken", "Mais escuro"],
  ["difference", "Diferença"],
];

export const TRANS: Array<[string, string]> = [
  ["dissolve", "Dissolver"],
  ["dip", "Mergulho no preto"],
  ["wipel", "Cortina da esquerda"],
  ["wiper", "Cortina da direita"],
  ["slidel", "Deslizar da esquerda"],
  ["slider", "Deslizar da direita"],
  ["zoom", "Zoom"],
];

export const APRESETS: Record<string, { gate: number; hp: number; bass: number; pres: number; comp: number; gain: number }> = {
  none: { gate: 0, hp: 20, bass: 0, pres: 0, comp: 0, gain: 0 },
  clara: { gate: 25, hp: 90, bass: -2, pres: 3, comp: 35, gain: 2 },
  locutor: { gate: 30, hp: 80, bass: 4, pres: 2, comp: 55, gain: 3 },
  gamer: { gate: 45, hp: 110, bass: -3, pres: 4, comp: 60, gain: 3 },
  limpeza: { gate: 65, hp: 140, bass: -4, pres: 1, comp: 20, gain: 0 },
};

export const AP_LABEL: Record<string, string> = {
  none: "Original",
  clara: "Voz clara",
  locutor: "Voz de locutor",
  gamer: "Streamer / gamer",
  limpeza: "Limpeza forte de ruído",
};

export const RES_LIST: Array<[number, string]> = [
  [360, "360p"],
  [480, "480p"],
  [720, "720p (HD)"],
  [1080, "1080p (Full HD)"],
  [1440, "1440p (2K)"],
  [2160, "2160p (4K)"],
];

export const FPS_LIST = [24, 25, 30, 50, 60];

export const Q_LIST: Array<[string, string, number]> = [
  ["rascunho", "Rascunho (arquivo pequeno)", 0.04],
  ["padrao", "Padrão", 0.07],
  ["alta", "Alta", 0.11],
  ["maxima", "Máxima", 0.18],
];

export const FMTS: Array<[string, string, string]> = [
  ["fast", "MP4 · H.264 rápido (WebCodecs)", "mp4"],
  ...VIDEO_FORMATS.map((f): [string, string, string] => [f.id, `${f.name} (${f.extensions.join(", ")})`, f.primaryExt]),
];

export const CAP_PRESETS: Record<
  string,
  {
    label: string;
    tag?: string;
    font: string;
    color: string;
    color2: string;
    style: CaptionStyle;
    size: number;
    words: number;
    anim: CaptionAnim;
    textCase: TextCase;
    strokeWidth: number;
    strokeColor: string;
    bgColor: string;
    bgOpacity: number;
  }
> = {
  classico: {
    label: "Clássico TV (branco com contorno)",
    tag: "Versátil",
    font: "Space Grotesk",
    color: "#ffffff",
    color2: "#38bdf8",
    style: "contorno",
    size: 6,
    words: 6,
    anim: "fade",
    textCase: "original",
    strokeWidth: 12,
    strokeColor: "#000000",
    bgColor: "#000000",
    bgOpacity: 0.72,
  },
  shorts: {
    label: "Viral Shorts (amarelo, 2 palavras, pop)",
    tag: "Reels / TikTok",
    font: "Anton",
    color: "#ffe14a",
    color2: "#38bdf8",
    style: "contorno",
    size: 9,
    words: 2,
    anim: "pop",
    textCase: "upper",
    strokeWidth: 16,
    strokeColor: "#000000",
    bgColor: "#000000",
    bgOpacity: 0.72,
  },
  caixaKaraoke: {
    label: "Hormozi Pill (caixa na palavra ativa)",
    tag: "Destaque Ativo",
    font: "Montserrat",
    color: "#ffffff",
    color2: "#8b5cf6",
    style: "caixa-karaoke",
    size: 8,
    words: 3,
    anim: "pop",
    textCase: "upper",
    strokeWidth: 12,
    strokeColor: "#000000",
    bgColor: "#8b5cf6",
    bgOpacity: 0.92,
  },
  karaoke: {
    label: "Karaokê Fluido (palavra por palavra)",
    tag: "Dinâmico",
    font: "Montserrat",
    color: "#ffffff",
    color2: "#3ee6a8",
    style: "karaoke",
    size: 7.5,
    words: 4,
    anim: "pop",
    textCase: "upper",
    strokeWidth: 14,
    strokeColor: "#000000",
    bgColor: "#000000",
    bgOpacity: 0.72,
  },
  neon: {
    label: "Neon Cyber (brilho luminoso)",
    tag: "Destaque",
    font: "Syne",
    color: "#ffffff",
    color2: "#3ee6a8",
    style: "neon",
    size: 7,
    words: 4,
    anim: "zoom",
    textCase: "original",
    strokeWidth: 6,
    strokeColor: "#062b1f",
    bgColor: "#000000",
    bgOpacity: 0.72,
  },
  caixa: {
    label: "Caixa Escura (fundo contrastado)",
    tag: "Leitura Fácil",
    font: "Plus Jakarta Sans",
    color: "#ffffff",
    color2: "#ffe14a",
    style: "caixa",
    size: 5.5,
    words: 6,
    anim: "fade",
    textCase: "original",
    strokeWidth: 0,
    strokeColor: "#000000",
    bgColor: "#0b0d11",
    bgOpacity: 0.8,
  },
  gradiente3d: {
    label: "Gradiente Vibrante + Contorno",
    tag: "Moderno",
    font: "Poppins",
    color: "#ffffff",
    color2: "#38bdf8",
    style: "gradiente",
    size: 7.5,
    words: 3,
    anim: "subir",
    textCase: "upper",
    strokeWidth: 12,
    strokeColor: "#091017",
    bgColor: "#000000",
    bgOpacity: 0.72,
  },
  bloco3d: {
    label: "Impacto 3D (extrudado + sombra)",
    tag: "Chamativo",
    font: "Bangers",
    color: "#ffffff",
    color2: "#ff5c7a",
    style: "3d",
    size: 8.5,
    words: 2,
    anim: "pop",
    textCase: "upper",
    strokeWidth: 10,
    strokeColor: "#141829",
    bgColor: "#000000",
    bgOpacity: 0.72,
  },
  podcast: {
    label: "Podcast / Cinema Clean",
    tag: "Minimalista",
    font: "Inter",
    color: "#f4f6fb",
    color2: "#38bdf8",
    style: "subtitulo",
    size: 5,
    words: 99,
    anim: "fade",
    textCase: "original",
    strokeWidth: 0,
    strokeColor: "#000000",
    bgColor: "#090b12",
    bgOpacity: 0.62,
  },
};

export const TRACKS0: Track[] = [
  { id: "CC", kind: "t", name: "Legendas", mute: false, hide: false, lock: false },
  { id: "T2", kind: "t", name: "Texto 2", mute: false, hide: false, lock: false },
  { id: "T1", kind: "t", name: "Texto 1", mute: false, hide: false, lock: false },
  { id: "V3", kind: "v", name: "V3", mute: false, hide: false, lock: false, vol: 1 },
  { id: "V2", kind: "v", name: "V2", mute: false, hide: false, lock: false, vol: 1 },
  { id: "V1", kind: "v", name: "V1", mute: false, hide: false, lock: false, vol: 1 },
  { id: "A1", kind: "a", name: "A1", mute: false, hide: false, lock: false, vol: 1 },
  { id: "A2", kind: "a", name: "A2", mute: false, hide: false, lock: false, vol: 1 },
];

export const fmt = (t: number): string => {
  t = Math.max(0, t);
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
};

export const durTxt = (x: number): string => {
  x = Math.max(0, Math.round(x));
  if (x < 60) return x + " s";
  const m = Math.floor(x / 60);
  const r = x % 60;
  return m + " min " + (r < 10 ? "0" : "") + r + " s";
};

export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const rnd = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
const hexRgb = (hx: string): [number, number, number] => {
  const clean = (hx || "#000000").replace("#", "");
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const safeName = (n: string) =>
  String(n || "")
    .replace(/[\\/:*?"<>|]+/g, "")
    .trim()
    .slice(0, 80) || "video-freecutfast";

export const sliderToPxs = (v: number) => PXS_MIN * Math.pow(PXS_MAX / PXS_MIN, v / 100);
export const pxsToSlider = (p: number) => (100 * Math.log(p / PXS_MIN)) / Math.log(PXS_MAX / PXS_MIN);

let uid = 0;
export const nid = () => "i" + ++uid + "_" + Math.random().toString(36).slice(2, 6);

interface AudioChain {
  src: MediaElementAudioSourceNode;
  hp: BiquadFilterNode;
  bass: BiquadFilterNode;
  pres: BiquadFilterNode;
  ana: AnalyserNode;
  gate: GainNode;
  comp: DynamicsCompressorNode;
  mk: GainNode;
  vol: GainNode;
  pan: StereoPannerNode;
  lim: DynamicsCompressorNode;
  buf: Float32Array<ArrayBuffer>;
  hold: number;
}

interface RuntimeEntry {
  el: HTMLVideoElement | HTMLImageElement;
  img?: boolean;
  ch?: AudioChain | null;
}

export interface EditorState {
  projectId: string;
  projectName: string;
  lastSavedAt: number | null;
  dirty: boolean;
  media: MediaItem[];
  clips: Clip[];
  texts: TextOverlay[];
  tracks: Track[];
  markers: Marker[];
  sel: { type: "clip" | "text"; id: string } | null;
  msel: string[];
  range: TimeRange | null;
  trash: MediaItem[];
  sil: { min: number; pad: number };
  beat: number;
  t: number;
  total: number;
  playing: boolean;
  playbackRate: number;
  loop: boolean;
  pxs: number;
  snap: boolean;
  aspect: AspectRatio;
  fit: FitMode;
  previewRes: PreviewRes;
  guideMode: GuideMode;
  safeZones: boolean;
  exporting: boolean;
  cancel: boolean;
  expInfo: string;
  expEta: string;
  expProgress: number;
  expA: number | null;
  expB: number | null;
  expMode: "fast" | "rt";
  expT0: number | null;
  lastDur: number | null;
  lastHw: boolean | null;
  fast: boolean;
  fastSrc: Map<string, HTMLCanvasElement> | null;
  fastIt: Map<string, AsyncGenerator<{ canvas: HTMLCanvasElement }, void, unknown>> | null;
  tb: Record<string, [number, number, number, number]>;
  drag: {
    kind: "text" | "clip";
    id: string;
    dx?: number;
    dy?: number;
    x0?: number;
    y0?: number;
    vx?: number;
    vy?: number;
    moved?: boolean;
  } | null;
  pick: boolean;
  itab: string;
  customFonts: FontOption[];
  customFontRecords: CustomFontRecord[];
  cap: CaptionConfig;
  exp: ExportConfig;
  toastMsg: string | null;
  exportResult: { blob: Blob; ext: string; label: string; previewBlob?: Blob } | null;
  missingMediaPrompt: { payload: SerializedProjectPayload; missing: SerializedProjectPayload["mediaMeta"] } | null;
}

export function createDefaultCap(): CaptionConfig {
  return {
    src: null,
    mode: "speech",
    lang: "pt-BR",
    script: "",
    fileText: "",
    fileName: "",
    shift: false,
    autoPunctuate: true,
    highlightKeywords: true,
    keywords: [],
    words: 3,
    maxc: 30,
    font: "Space Grotesk",
    weight: 700,
    size: 6.5,
    maxWidth: 88,
    color: "#ffffff",
    color2: "#3ee6a8",
    style: "contorno",
    strokeColor: "#000000",
    strokeWidth: 12,
    bgColor: "#0b0d11",
    bgOpacity: 0.78,
    bgRadius: 12,
    bgPad: 14,
    glowColor: "#3ee6a8",
    glowSize: 18,
    posX: 0.5,
    posY: 0.84,
    posPreset: "bottom-center",
    align: "center",
    letterSpacing: 0,
    lineHeight: 1.2,
    anim: "fade",
    animDur: 0.35,
    textCase: "original",
    replace: true,
    preset: "classico",
  };
}

export function createDefaultTextOverlay(overrides: Partial<TextOverlay> = {}): TextOverlay {
  return {
    id: nid(),
    text: "Seu texto aqui",
    start: 0,
    end: 3,
    tr: "T1",
    x: 0.5,
    y: 0.82,
    size: 7,
    maxWidth: 88,
    font: "Space Grotesk",
    weight: 700,
    align: "center",
    letterSpacing: 0,
    lineHeight: 1.2,
    color: "#ffffff",
    color2: "#3ee6a8",
    style: "contorno",
    strokeColor: "#000000",
    strokeWidth: 12,
    shadowColor: "#000000",
    shadowBlur: 14,
    bgColor: "#0b0d11",
    bgOpacity: 0.76,
    bgRadius: 12,
    bgPad: 14,
    glowColor: "#3ee6a8",
    glowSize: 18,
    anim: "fade",
    animDur: 0.35,
    opacity: 1,
    rot: 0,
    textCase: "original",
    ...overrides,
  };
}

class EditorEngine {
  S: EditorState = {
    projectId: "proj_" + Date.now().toString(36),
    projectName: "Meu Projeto FreeCutFast",
    lastSavedAt: null,
    dirty: false,
    media: [],
    clips: [],
    texts: [],
    tracks: TRACKS0.map((t) => ({ ...t })),
    markers: [],
    sel: null,
    msel: [],
    range: null,
    trash: [],
    sil: { min: 0.5, pad: 0.1 },
    beat: 5,
    t: 0,
    total: 0,
    playing: false,
    playbackRate: 1,
    loop: false,
    pxs: 50,
    snap: true,
    aspect: "16:9",
    fit: "contain",
    previewRes: 720,
    guideMode: "off",
    safeZones: false,
    exporting: false,
    cancel: false,
    expInfo: "",
    expEta: "Preparando…",
    expProgress: 0,
    expA: null,
    expB: null,
    expMode: "fast",
    expT0: null,
    lastDur: null,
    lastHw: null,
    fast: false,
    fastSrc: null,
    fastIt: null,
    tb: {},
    drag: null,
    pick: false,
    itab: "mov",
    customFonts: [],
    customFontRecords: [],
    cap: createDefaultCap(),
    exp: { useRange: true, fmt: "fast", codec: "h264", res: 1080, fps: 30, q: "alta", name: "video-freecutfast" },
    toastMsg: null,
    exportResult: null,
    missingMediaPrompt: null,
  };

  private listeners = new Set<() => void>();
  private timeListeners = new Set<(t: number, total: number) => void>();
  private cv: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private Lc = document.createElement("canvas");
  private Lx = this.Lc.getContext("2d", { willReadFrequently: true })!;
  private Tc = document.createElement("canvas");
  private Tx = this.Tc.getContext("2d")!;
  private L2c = document.createElement("canvas");
  private L2x = this.L2c.getContext("2d")!;
  private Mc = document.createElement("canvas");
  private Mx = this.Mc.getContext("2d")!;
  private sharpScratch = new Uint8ClampedArray(0);
  private grainPat: CanvasPattern | null = null;

  private RT = new Map<string, RuntimeEntry>();
  private AC: AudioContext | null = null;
  private DEST: MediaStreamAudioDestinationNode | null = null;
  private SPK: GainNode | null = null;
  private hist: { u: string[]; r: string[] } = { u: [], r: [] };
  private onend: (() => void) | null = null;
  private toastTimer = 0;
  private rafId = 0;
  private lastNow = 0;
  private frameN = 0;
  private MBP: Promise<Record<string, unknown> | null> | null = null;
  private initialized = false;
  private copiedStyle: Partial<Clip> | null = null;

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  subscribeTime(fn: (t: number, total: number) => void): () => void {
    this.timeListeners.add(fn);
    return () => this.timeListeners.delete(fn);
  }

  notify(): void {
    for (const fn of this.listeners) fn();
  }

  private notifyTime(): void {
    for (const fn of this.timeListeners) fn(this.S.t, this.S.total);
  }

  init(): void {
    if (this.initialized) return;
    this.initialized = true;
    warmBuiltinFonts();
    this.loadSavedCustomFonts();
    this.applySize();
    this.rafId = requestAnimationFrame((now) => this.tick(now));
  }

  destroy(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.initialized = false;
  }

  attachCanvas(canvas: HTMLCanvasElement | null): void {
    this.cv = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    if (canvas) {
      this.applySize();
      this.draw();
    }
  }

  async loadSavedCustomFonts(): Promise<void> {
    try {
      const recs = await listCustomFontsFromDB();
      const opts: FontOption[] = [];
      for (const r of recs) {
        try {
          const opt = await registerCustomFont(r);
          opts.push(opt);
        } catch {
          // ignore broken font
        }
      }
      this.S.customFontRecords = recs;
      this.S.customFonts = opts;
      this.notify();
    } catch {
      // ignore IndexedDB errors
    }
  }

  async addCustomFontFile(file: File): Promise<FontOption | null> {
    try {
      const data = await file.arrayBuffer();
      const name = sanitizeFontName(file.name);
      const rec: CustomFontRecord = {
        id: nid(),
        name,
        fileName: file.name,
        data,
        createdAt: Date.now(),
      };
      const opt = await registerCustomFont(rec);
      await saveCustomFontToDB(rec);
      this.S.customFontRecords = [...this.S.customFontRecords.filter((f) => f.name !== name), rec];
      this.S.customFonts = [...this.S.customFonts.filter((f) => f.family !== name), opt];
      this.toast(`Fonte "${name}" adicionada e pronta para uso!`);
      this.notify();
      return opt;
    } catch {
      this.toast("Não foi possível carregar este arquivo de fonte. Use .ttf, .otf ou .woff2.");
      return null;
    }
  }

  async removeCustomFont(id: string): Promise<void> {
    const rec = this.S.customFontRecords.find((f) => f.id === id);
    if (!rec) return;
    await deleteCustomFontFromDB(id);
    this.S.customFontRecords = this.S.customFontRecords.filter((f) => f.id !== id);
    this.S.customFonts = this.S.customFonts.filter((f) => f.family !== rec.name);
    this.toast(`Fonte "${rec.name}" removida.`);
    this.notify();
  }

  getAllFonts(): FontOption[] {
    return [...this.S.customFonts, ...BUILTIN_FONTS];
  }

  toast(msg: string): void {
    this.S.toastMsg = msg;
    this.notify();
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.S.toastMsg = null;
      this.notify();
    }, 3600);
  }

  /* ---------- helpers de modelo ---------- */
  mediaOf(c: Clip): MediaItem | undefined {
    return this.S.media.find((m) => m.id === c.mid);
  }
  clipLen(c: Clip): number {
    return (c.b - c.a) / c.spd;
  }
  clipEnd(c: Clip): number {
    return c.s + this.clipLen(c);
  }
  trackOf(id: string): Track | undefined {
    return this.S.tracks.find((t) => t.id === id);
  }
  clipKind(c: Clip): "video" | "audio" | "image" {
    const m = this.mediaOf(c);
    return c.ao ? "audio" : m ? m.kind : "video";
  }
  trackOK(c: Clip, tk: Track): boolean {
    const k = this.clipKind(c);
    return tk.kind === "a" ? k === "audio" : tk.kind === "v" ? k !== "audio" : false;
  }
  cloneClip(c: Clip): Clip {
    return JSON.parse(JSON.stringify(c));
  }
  layout(): void {
    let t = 0;
    for (const c of this.S.clips) t = Math.max(t, this.clipEnd(c));
    for (const x of this.S.texts) t = Math.max(t, x.end);
    this.S.total = t;
  }
  isActive(c: Clip, t: number): boolean {
    const e = this.clipEnd(c);
    return t >= c.s - 1e-6 && (t < e - 1e-6 || (this.S.total > 0 && t >= this.S.total - 1e-6 && e >= this.S.total - 1e-6));
  }

  newClip(m: MediaItem, tr: string, s: number): Clip {
    return {
      id: nid(),
      mid: m.id,
      name: m.name,
      tr,
      s,
      a: 0,
      b: m.kind === "image" ? 5 : m.dur,
      spd: 1,
      vol: 1,
      mute: false,
      ao: false,
      fi: 0,
      fo: 0,
      fx: "none",
      br: 1,
      exp: 0,
      ct: 1,
      sa: 1,
      hue: 0,
      blur: 0,
      sharp: 0,
      vig: 0,
      temp: 0,
      tint: 0,
      flip: false,
      flipV: false,
      cropL: 0,
      cropR: 0,
      cropT: 0,
      cropB: 0,
      cornerR: 0,
      borderW: 0,
      borderColor: "#ffffff",
      mos: 0,
      gl: 0,
      shk: 0,
      grain: 0,
      x: 0,
      y: 0,
      sc: 1,
      rot: 0,
      op: 1,
      blend: "source-over",
      ain: "none",
      aout: "none",
      adur: 0.5,
      mask: "none",
      msz: 1,
      maskX: 0,
      maskY: 0,
      kf: [],
      ease: false,
      trans: "dissolve",
      td: 1,
      ck: { on: false, color: "#00ff00", sim: 40, smooth: 30, spill: 50 },
      preset: "none",
      pan: 0,
      ...APRESETS.none,
    };
  }

  xf(c: Clip, local: number) {
    const k = c.kf;
    if (!k || !k.length) return { x: c.x, y: c.y, sc: c.sc, rot: c.rot, op: c.op };
    const P = (q: typeof k[0]) => ({ x: q.x, y: q.y, sc: q.sc, rot: q.rot, op: q.op });
    if (local <= k[0].t) return P(k[0]);
    const z = k[k.length - 1];
    if (local >= z.t) return P(z);
    for (let i = 0; i < k.length - 1; i++) {
      if (local < k[i + 1].t) {
        let u = (local - k[i].t) / (k[i + 1].t - k[i].t);
        if (c.ease) u = u * u * (3 - 2 * u);
        const a = k[i],
          b = k[i + 1],
          L = (p: number, q: number) => p + (q - p) * u;
        return { x: L(a.x, b.x), y: L(a.y, b.y), sc: L(a.sc, b.sc), rot: L(a.rot, b.rot), op: L(a.op, b.op) };
      }
    }
    return P(z);
  }

  setMotion(c: Clip, key: "x" | "y" | "sc" | "rot" | "op", v: number): void {
    if (c.kf && c.kf.length) {
      const lt = clamp(this.S.t - c.s, 0, this.clipLen(c));
      let k = c.kf.find((q) => Math.abs(q.t - lt) < 0.04);
      if (!k) {
        const cur = this.xf(c, lt);
        k = { t: lt, x: cur.x, y: cur.y, sc: cur.sc, rot: cur.rot, op: cur.op };
        c.kf.push(k);
        c.kf.sort((p, q) => p.t - q.t);
      }
      k[key] = v;
    } else {
      c[key] = v;
    }
    this.S.dirty = true;
    this.notify();
  }

  fadeAt(c: Clip, local: number): number {
    const len = this.clipLen(c);
    let f = 1;
    if (c.fi > 0) f = Math.min(f, local / c.fi);
    if (c.fo > 0) f = Math.min(f, (len - local) / c.fo);
    return clamp(f, 0, 1);
  }

  trInfo(c: Clip, t: number) {
    const e = this.clipEnd(c);
    let inP: number | null = null,
      outP: number | null = null,
      inType: string | null = null,
      outType: string | null = null;
    for (const d of this.S.clips) {
      if (d === c || d.tr !== c.tr) continue;
      const de = this.clipEnd(d),
        os = Math.max(c.s, d.s),
        oe = Math.min(e, de);
      if (oe - os <= 0.001 || t < os || t >= oe) continue;
      const dIn = d.s > c.s || (d.s === c.s && this.S.clips.indexOf(d) > this.S.clips.indexOf(c));
      const p = (t - os) / (oe - os);
      if (dIn) {
        outP = p;
        outType = d.trans;
      } else {
        inP = p;
        inType = c.trans;
      }
    }
    return { inP, inType, outP, outType };
  }

  tgain(c: Clip, t: number): number {
    const i = this.trInfo(c, t);
    let g = 1;
    if (i.inP != null) g *= i.inType === "dip" ? Math.max(0, 2 * i.inP - 1) : i.inP;
    if (i.outP != null) g *= i.outType === "dip" ? Math.max(0, 1 - 2 * i.outP) : 1 - i.outP;
    return g;
  }

  /* ---------- histórico ---------- */
  private snap(): string {
    return JSON.stringify({
      clips: this.S.clips,
      texts: this.S.texts,
      markers: this.S.markers,
      tracks: this.S.tracks,
      media: this.S.media.map((m) => m.id),
    });
  }

  checkpoint(): void {
    const s = this.snap();
    if (this.hist.u[this.hist.u.length - 1] === s) return;
    this.hist.u.push(s);
    if (this.hist.u.length > 120) this.hist.u.shift();
    this.hist.r.length = 0;
    this.S.dirty = true;
    this.notify();
  }

  canUndo(): boolean {
    return this.hist.u.length > 0;
  }

  canRedo(): boolean {
    return this.hist.r.length > 0;
  }

  private restore(s: string): void {
    const o = JSON.parse(s);
    if (o.media) {
      const all = [...this.S.media, ...this.S.trash];
      this.S.media = o.media.map((id: string) => all.find((m) => m.id === id)).filter(Boolean);
      this.S.trash = all.filter((m) => !o.media.includes(m.id));
    }
    this.S.clips = o.clips;
    this.S.texts = o.texts;
    this.S.markers = o.markers;
    this.S.tracks = o.tracks;
    this.normalizeSel();
    this.layout();
    this.S.t = clamp(this.S.t, 0, this.S.total);
    this.syncMedia();
    this.notify();
  }

  undo(): void {
    if (this.S.exporting || !this.hist.u.length) return;
    this.hist.r.push(this.snap());
    this.restore(this.hist.u.pop()!);
  }

  redo(): void {
    if (this.S.exporting || !this.hist.r.length) return;
    this.hist.u.push(this.snap());
    this.restore(this.hist.r.pop()!);
  }

  /* ---------- áudio ---------- */
  audioInit(): void {
    try {
      if (!this.AC) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.AC = new AudioCtx();
        this.DEST = this.AC.createMediaStreamDestination();
        this.SPK = this.AC.createGain();
        this.SPK.connect(this.AC.destination);
      }
    } catch {
      // ignore
    }
  }

  private buildChain(r: RuntimeEntry): void {
    if (!this.AC || r.ch || r.el.tagName !== "VIDEO") return;
    try {
      const src = this.AC.createMediaElementSource(r.el as HTMLVideoElement);
      const bq = (type: BiquadFilterType, f: number, q?: number) => {
        const n = this.AC!.createBiquadFilter();
        n.type = type;
        n.frequency.value = f;
        if (q) n.Q.value = q;
        return n;
      };
      const hp = bq("highpass", 20, 0.7),
        bass = bq("lowshelf", 150),
        pres = bq("peaking", 3200, 0.9);
      const ana = this.AC.createAnalyser();
      ana.fftSize = 1024;
      const gate = this.AC.createGain(),
        comp = this.AC.createDynamicsCompressor(),
        mk = this.AC.createGain(),
        vol = this.AC.createGain(),
        pan = this.AC.createStereoPanner(),
        lim = this.AC.createDynamicsCompressor();
      lim.threshold.value = -2;
      lim.knee.value = 0;
      lim.ratio.value = 20;
      lim.attack.value = 0.003;
      lim.release.value = 0.1;
      vol.gain.value = 0;
      src.connect(hp);
      hp.connect(bass);
      bass.connect(pres);
      pres.connect(ana);
      pres.connect(gate);
      gate.connect(comp);
      comp.connect(mk);
      mk.connect(vol);
      vol.connect(pan);
      pan.connect(lim);
      if (this.DEST) lim.connect(this.DEST);
      if (this.SPK) lim.connect(this.SPK);
      r.ch = { src, hp, bass, pres, ana, gate, comp, mk, vol, pan, lim, buf: new Float32Array(ana.fftSize), hold: 0 };
    } catch {
      r.ch = null;
    }
  }

  rt(c: Clip): RuntimeEntry | null {
    let r = this.RT.get(c.id);
    if (r) return r;
    const m = this.mediaOf(c);
    if (!m || m.missing) return null;
    if (m.kind === "image" && m.img) {
      r = { el: m.img, img: true };
      this.RT.set(c.id, r);
      return r;
    }
    const v = document.createElement("video");
    v.preload = "auto";
    v.playsInline = true;
    v.src = m.url;
    r = { el: v, ch: null };
    this.RT.set(c.id, r);
    this.buildChain(r);
    this.applyAudio(c);
    return r;
  }

  disposeRT(id: string): void {
    const r = this.RT.get(id);
    if (!r) return;
    this.RT.delete(id);
    if (r.img) return;
    const v = r.el as HTMLVideoElement;
    try {
      v.pause();
      if (r.ch) {
        r.ch.src.disconnect();
        r.ch.lim.disconnect();
      }
      v.removeAttribute("src");
      v.load();
    } catch {
      // ignore
    }
  }

  applyAudio(c: Clip): void {
    const r = this.RT.get(c.id),
      ch = r && r.ch;
    if (!ch) return;
    ch.hp.frequency.value = c.hp;
    ch.bass.gain.value = c.bass;
    ch.pres.gain.value = c.pres;
    const a = c.comp;
    ch.comp.threshold.value = a ? -6 - a * 0.3 : 0;
    ch.comp.ratio.value = 1 + a * 0.07;
    ch.comp.knee.value = a ? 12 : 0;
    ch.comp.attack.value = 0.01;
    ch.comp.release.value = 0.2;
    ch.mk.gain.value = Math.pow(10, c.gain / 20);
    ch.pan.pan.value = clamp((c.pan || 0) / 100, -1, 1);
  }

  private setVol(c: Clip, v: number): void {
    const r = this.RT.get(c.id);
    if (!r || r.img) return;
    if (r.ch && this.AC) r.ch.vol.gain.setTargetAtTime(v, this.AC.currentTime, 0.015);
    else (r.el as HTMLVideoElement).volume = clamp(v, 0, 1);
  }

  private gateUpdate(c: Clip): void {
    const r = this.RT.get(c.id),
      ch = r && r.ch;
    if (!ch || !this.AC) return;
    let target = 1;
    if (c.gate > 0) {
      ch.ana.getFloatTimeDomainData(ch.buf);
      let s = 0;
      for (let i = 0; i < ch.buf.length; i++) s += ch.buf[i] * ch.buf[i];
      const db = 10 * Math.log10(s / ch.buf.length + 1e-12),
        thr = -75 + c.gate * 0.4,
        now = performance.now();
      if (db > thr) ch.hold = now + 180;
      target = now < ch.hold ? 1 : 0.06;
    }
    ch.gate.gain.setTargetAtTime(target, this.AC.currentTime, target === 1 ? 0.008 : 0.1);
  }

  async normalize(c: Clip): Promise<boolean> {
    const m = this.mediaOf(c);
    if (!m || m.missing) return false;
    try {
      this.toast("Analisando o áudio…");
      this.audioInit();
      const ab = await this.AC!.decodeAudioData(await m.file.arrayBuffer()),
        sr = ab.sampleRate,
        d = ab.getChannelData(0);
      const i0 = Math.max(0, Math.floor(c.a * sr)),
        i1 = Math.min(d.length, Math.floor(c.b * sr));
      let sum = 0,
        n = 0;
      for (let i = i0; i < i1; i += 2) {
        sum += d[i] * d[i];
        n++;
      }
      const rms = n ? Math.sqrt(sum / n) : 0;
      if (rms < 1e-5) {
        this.toast("Esse trecho está em silêncio.");
        return false;
      }
      this.checkpoint();
      c.gain = clamp(Math.round((-18 - 20 * Math.log10(rms)) * 2) / 2, -12, 18);
      this.applyAudio(c);
      this.toast("Ganho ajustado para " + (c.gain > 0 ? "+" : "") + c.gain + " dB.");
      this.notify();
      return true;
    } catch {
      this.toast("Não consegui analisar o áudio deste arquivo.");
      return false;
    }
  }

  async analyze(m: MediaItem): Promise<void> {
    if (m.kind === "image" || !this.AC || m.file.size > 200e6) return;
    try {
      const ab = await this.AC.decodeAudioData(await m.file.arrayBuffer());
      const d = ab.getChannelData(0),
        n = Math.min(6000, Math.max(200, Math.ceil(ab.duration * 40))),
        pk = new Float32Array(n),
        step = d.length / n;
      for (let i = 0; i < n; i++) {
        let mx = 0;
        const a = Math.floor(i * step),
          b = Math.min(d.length, Math.floor((i + 1) * step)),
          inc = Math.max(1, Math.floor((b - a) / 64));
        for (let j = a; j < b; j += inc) {
          const v = Math.abs(d[j]);
          if (v > mx) mx = v;
        }
        pk[i] = mx;
      }
      m.peaks = pk;
      this.notify();
    } catch {
      // ignore
    }
  }

  /* ---------- reprodução ---------- */
  syncMedia(): void {
    const t = this.S.t;
    for (const c of this.S.clips) {
      const m = this.mediaOf(c);
      if (!m || m.missing) continue;
      if (m.kind === "image") {
        if (this.isActive(c, t)) this.rt(c);
        continue;
      }
      const act = this.isActive(c, t),
        near = !act && c.s > t && c.s - t < 0.8;
      let r = this.RT.get(c.id);
      if (!act && !near) {
        if (r) {
          const el = r.el as HTMLVideoElement;
          if (!el.paused) el.pause();
          this.setVol(c, 0);
        }
        continue;
      }
      if (!r) r = this.rt(c) || undefined;
      if (!r) continue;
      const el = r.el as HTMLVideoElement;
      if (near) {
        if (!el.paused) el.pause();
        if (el.readyState > 0 && !el.seeking && Math.abs(el.currentTime - c.a) > 0.05) el.currentTime = c.a;
        this.setVol(c, 0);
        continue;
      }
      const want = c.a + (t - c.s) * c.spd;
      const rate = clamp(c.spd * (this.S.playing && !this.S.exporting ? this.S.playbackRate : 1), 0.1, 8);
      if (Math.abs(el.playbackRate - rate) > 0.01) el.playbackRate = rate;
      if (this.S.playing) {
        if (el.paused) {
          el.currentTime = want;
          el.play().catch(() => {});
        } else if (!el.seeking && Math.abs(el.currentTime - want) > 0.3) el.currentTime = want;
      } else {
        if (!el.paused) el.pause();
        if (!el.seeking && Math.abs(el.currentTime - want) > 0.04) el.currentTime = want;
      }
      const tk = this.trackOf(c.tr);
      const tv = tk && tk.vol != null ? tk.vol : 1;
      const v = c.mute || (tk && tk.mute) ? 0 : c.vol * tv * this.fadeAt(c, t - c.s) * this.tgain(c, t);
      this.setVol(c, this.S.playing ? v : 0);
      if (this.S.playing) this.gateUpdate(c);
    }
  }

  seek(t: number): void {
    this.S.t = clamp(t, 0, this.S.total);
    if (this.S.playing) {
      for (const r of this.RT.values()) if (!r.img) (r.el as HTMLVideoElement).pause();
    }
    this.syncMedia();
    this.notifyTime();
    const c = this.selClip();
    if (c && c.kf.length && !this.S.exporting && !this.S.drag) this.notify();
  }

  play(): void {
    if (!this.S.clips.length && !this.S.texts.length) return;
    this.layout();
    if (this.S.t >= this.S.total - 0.02) this.S.t = 0;
    if (this.AC) this.AC.resume().catch(() => {});
    this.S.playing = true;
    this.notify();
  }

  pause(): void {
    this.S.playing = false;
    for (const r of this.RT.values()) if (!r.img) (r.el as HTMLVideoElement).pause();
    this.notify();
  }

  private finish(): void {
    this.S.playing = false;
    for (const r of this.RT.values()) if (!r.img) (r.el as HTMLVideoElement).pause();
    this.S.t = this.S.total;
    this.notify();
    if (this.onend) {
      const f = this.onend;
      this.onend = null;
      f();
    }
  }

  /* ---------- composição + NITIDEZ (SHARPEN) ---------- */
  private ensureLayers(W: number, H: number): void {
    if (this.Lc.width !== W || this.Lc.height !== H) {
      for (const c of [this.Lc, this.Tc, this.L2c]) {
        c.width = W;
        c.height = H;
      }
    }
  }

  private filterStr(c: Clip, H: number): string {
    const expMul = Math.pow(2, c.exp || 0);
    return (
      (PRESETS[c.fx] || "") +
      " brightness(" +
      (c.br * expMul).toFixed(3) +
      ") contrast(" +
      c.ct +
      ") saturate(" +
      c.sa +
      ")" +
      (c.hue ? " hue-rotate(" + c.hue + "deg)" : "") +
      (c.blur ? " blur(" + (c.blur * H) / 720 + "px)" : "")
    ).trim();
  }

  private applySharpen(x: CanvasRenderingContext2D, W: number, H: number, amountPct: number): void {
    if (amountPct <= 0 || W < 3 || H < 3) return;
    const id = x.getImageData(0, 0, W, H);
    const src = id.data;
    const len = src.length;
    if (this.sharpScratch.length < len) {
      this.sharpScratch = new Uint8ClampedArray(len);
    }
    this.sharpScratch.set(src);
    const buf = this.sharpScratch;
    // Unsharp strength: gentle & crisp up to 1.8x high-frequency boost
    const k = (amountPct / 100) * 1.85;
    const rowStride = W * 4;

    for (let y = 1; y < H - 1; y++) {
      let i = (y * W + 1) * 4;
      for (let px = 1; px < W - 1; px++) {
        const a = buf[i + 3];
        if (a > 0) {
          const top = i - rowStride;
          const bot = i + rowStride;
          const lft = i - 4;
          const rgt = i + 4;

          const r = buf[i];
          const g = buf[i + 1];
          const b = buf[i + 2];

          const nr = (buf[top] + buf[bot] + buf[lft] + buf[rgt]) * 0.25;
          const ng = (buf[top + 1] + buf[bot + 1] + buf[lft + 1] + buf[rgt + 1]) * 0.25;
          const nb = (buf[top + 2] + buf[bot + 2] + buf[lft + 2] + buf[rgt + 2]) * 0.25;

          src[i] = r + (r - nr) * k;
          src[i + 1] = g + (g - ng) * k;
          src[i + 2] = b + (b - nb) * k;
        }
        i += 4;
      }
    }
    x.putImageData(id, 0, 0);
  }

  private chroma(x: CanvasRenderingContext2D, W: number, H: number, ck: Clip["ck"]): void {
    const id = x.getImageData(0, 0, W, H),
      d = id.data,
      [kr, kg, kb] = hexRgb(ck.color);
    const cbk = -0.169 * kr - 0.331 * kg + 0.5 * kb,
      crk = 0.5 * kr - 0.419 * kg - 0.081 * kb;
    const sim = ck.sim * 1.6,
      sm = Math.max(1, ck.smooth * 1.6),
      sp = ck.spill / 100;
    const dom = kg >= kr && kg >= kb ? 1 : kb >= kr ? 2 : 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i],
        g = d[i + 1],
        b = d[i + 2];
      const cb = -0.169 * r - 0.331 * g + 0.5 * b,
        cr = 0.5 * r - 0.419 * g - 0.081 * b;
      const dist = Math.sqrt((cb - cbk) * (cb - cbk) + (cr - crk) * (cr - crk));
      const a = dist < sim ? 0 : dist < sim + sm ? (dist - sim) / sm : 1;
      d[i + 3] = d[i + 3] * a;
      if (sp > 0 && a > 0) {
        const o1 = dom === 1 ? Math.max(r, b) : dom === 2 ? Math.max(r, g) : Math.max(g, b),
          v = dom === 1 ? g : dom === 2 ? b : r;
        if (v > o1) {
          const nv = v - (v - o1) * sp;
          if (dom === 1) d[i + 1] = nv;
          else if (dom === 2) d[i + 2] = nv;
          else d[i] = nv;
        }
      }
    }
    x.putImageData(id, 0, 0);
  }

  private grainPattern(): CanvasPattern | null {
    if (this.grainPat) return this.grainPat;
    const g = document.createElement("canvas");
    g.width = g.height = 256;
    const gx = g.getContext("2d")!,
      id = gx.createImageData(256, 256);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = Math.random() * 255;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = 255;
    }
    gx.putImageData(id, 0, 0);
    this.grainPat = this.Lx.createPattern(g, "repeat");
    return this.grainPat;
  }

  private buildLayer(c: Clip, src: CanvasImageSource, W: number, H: number, dw: number, dh: number, t: number, ckOn: boolean): void {
    this.ensureLayers(W, H);
    const Lx = this.Lx;
    Lx.setTransform(1, 0, 0, 1, 0, 0);
    Lx.globalCompositeOperation = "source-over";
    Lx.globalAlpha = 1;
    Lx.filter = "none";
    Lx.clearRect(0, 0, W, H);
    Lx.filter = this.filterStr(c, H);
    Lx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
    Lx.filter = "none";
    if ((c.sharp || 0) > 0) this.applySharpen(Lx, W, H, c.sharp);
    if (ckOn) this.chroma(Lx, W, H, c.ck);
    if (c.temp || c.tint) {
      Lx.globalCompositeOperation = "source-atop";
      if (c.temp) {
        Lx.fillStyle = c.temp > 0 ? `rgba(255,160,60,${(c.temp / 100) * 0.28})` : `rgba(60,140,255,${(-c.temp / 100) * 0.28})`;
        Lx.fillRect(0, 0, W, H);
      }
      if (c.tint) {
        Lx.fillStyle = c.tint > 0 ? `rgba(255,60,200,${(c.tint / 100) * 0.22})` : `rgba(60,255,120,${(-c.tint / 100) * 0.22})`;
        Lx.fillRect(0, 0, W, H);
      }
      Lx.globalCompositeOperation = "source-over";
    }
    if (c.mos > 0) {
      const blk = Math.max(2, Math.round((c.mos * H) / 720)),
        tw = Math.ceil(W / blk),
        th = Math.ceil(H / blk);
      this.Mc.width = tw;
      this.Mc.height = th;
      this.Mx.drawImage(this.Lc, 0, 0, tw, th);
      Lx.clearRect(0, 0, W, H);
      Lx.imageSmoothingEnabled = false;
      Lx.drawImage(this.Mc, 0, 0, tw, th, 0, 0, tw * blk, th * blk);
      Lx.imageSmoothingEnabled = true;
    }
    if (c.gl > 0) {
      const q = Math.floor(t * 18),
        d = ((c.gl * W) / 1280) * (0.4 + rnd(q) * 0.9) * (rnd(q + 5) > 0.5 ? 1 : -1);
      this.L2x.setTransform(1, 0, 0, 1, 0, 0);
      this.L2x.globalCompositeOperation = "source-over";
      this.L2x.clearRect(0, 0, W, H);
      const ch: Array<[string, number]> = [
        ["#ff0000", -d],
        ["#00ff00", 0],
        ["#0000ff", d],
      ];
      for (const k of ch) {
        this.Tx.globalCompositeOperation = "source-over";
        this.Tx.clearRect(0, 0, W, H);
        this.Tx.drawImage(this.Lc, 0, 0);
        this.Tx.globalCompositeOperation = "multiply";
        this.Tx.fillStyle = k[0];
        this.Tx.fillRect(0, 0, W, H);
        this.Tx.globalCompositeOperation = "destination-in";
        this.Tx.drawImage(this.Lc, 0, 0);
        this.Tx.globalCompositeOperation = "source-over";
        this.L2x.globalCompositeOperation = "lighter";
        this.L2x.drawImage(this.Tc, k[1], 0);
      }
      Lx.clearRect(0, 0, W, H);
      Lx.drawImage(this.L2c, 0, 0);
    }
    if (c.vig > 0) {
      Lx.globalCompositeOperation = "source-atop";
      const g = Lx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) / 2);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0," + c.vig + ")");
      Lx.fillStyle = g;
      Lx.fillRect(0, 0, W, H);
      Lx.globalCompositeOperation = "source-over";
    }
    if (c.grain > 0) {
      Lx.save();
      Lx.globalCompositeOperation = "source-atop";
      Lx.globalAlpha = (c.grain / 100) * 0.35;
      Lx.translate(Math.floor(rnd(Math.floor(t * 24)) * 256), Math.floor(rnd(Math.floor(t * 24) + 7) * 256));
      const pat = this.grainPattern();
      if (pat) {
        Lx.fillStyle = pat;
        Lx.fillRect(-256, -256, W + 512, H + 512);
      }
      Lx.restore();
    }
    Lx.globalCompositeOperation = "source-over";
  }

  private animFx(kind: string, u: number) {
    const e = 1 - Math.pow(1 - u, 3);
    switch (kind) {
      case "fade":
        return { al: u };
      case "zoom":
        return { sc: 0.3 + 0.7 * e, al: Math.min(1, u * 2) };
      case "zoomout":
        return { sc: 1.8 - 0.8 * e, al: Math.min(1, u * 2) };
      case "pop": {
        const q = u - 1;
        return { sc: Math.max(0.01, 1 + 2.70158 * q * q * q + 1.70158 * q * q), al: Math.min(1, u * 3) };
      }
      case "esq":
        return { x: -(1 - e) * 100 };
      case "dir":
        return { x: (1 - e) * 100 };
      case "cima":
        return { y: -(1 - e) * 100 };
      case "baixo":
        return { y: (1 - e) * 100 };
      case "girar":
        return { rot: -(1 - e) * 180, sc: 0.2 + 0.8 * e, al: Math.min(1, u * 2) };
    }
    return {};
  }

  private maskPath(x: CanvasRenderingContext2D, kind: string, w: number, h: number, sz: number, mx = 0, my = 0): void {
    const cx = (mx / 100) * w;
    const cy = (my / 100) * h;
    const r = (Math.min(w, h) / 2) * sz;
    if (kind === "circle") {
      x.arc(cx, cy, r, 0, Math.PI * 2);
    } else if (kind === "oval") {
      x.ellipse(cx, cy, (w / 2) * sz, (h / 2) * sz, 0, 0, Math.PI * 2);
    } else if (kind === "rect") {
      const ww = w * sz,
        hh = h * sz;
      x.rect(cx - ww / 2, cy - hh / 2, ww, hh);
    } else if (kind === "rounded") {
      const ww = w * sz,
        hh = h * sz;
      x.roundRect(cx - ww / 2, cy - hh / 2, ww, hh, Math.min(ww, hh) * 0.15);
    } else if (kind === "diamond") {
      const ww = (w / 2) * sz,
        hh = (h / 2) * sz;
      x.moveTo(cx, cy - hh);
      x.lineTo(cx + ww, cy);
      x.lineTo(cx, cy + hh);
      x.lineTo(cx - ww, cy);
      x.closePath();
    } else if (kind === "heart") {
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2,
          px = 16 * Math.pow(Math.sin(a), 3),
          py = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)),
          k = r / 17;
        if (i) x.lineTo(cx + px * k, cy + py * k + r * 0.05);
        else x.moveTo(cx + px * k, cy + py * k + r * 0.05);
      }
      x.closePath();
    } else if (kind === "star") {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5,
          rr = i % 2 ? r * 0.45 : r;
        if (i) x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        else x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      x.closePath();
    }
  }

  private drawClip(c: Clip, t: number): void {
    if (!this.ctx || !this.cv) return;
    const ctx = this.ctx;
    const fs = this.S.fastSrc && this.S.fastSrc.get(c.id);
    const r = fs ? { el: fs } : this.RT.get(c.id);
    if (!r) return;
    const src = r.el as HTMLVideoElement & HTMLImageElement & HTMLCanvasElement;
    if (!src) return;
    const isV = src.tagName === "VIDEO";
    if (isV && !(src.readyState >= 2 && src.videoWidth)) return;
    const sw = isV ? src.videoWidth : src.naturalWidth || src.width,
      sh = isV ? src.videoHeight : src.naturalHeight || src.height;
    if (!sw || !sh) return;
    const W = this.cv.width,
      H = this.cv.height,
      local = t - c.s,
      tr = this.trInfo(c, t),
      m = this.xf(c, local);
    let alpha = m.op * this.fadeAt(c, local);
    if (tr.outP != null && tr.outType === "dip") alpha *= Math.max(0, 1 - 2 * tr.outP);
    let tx = 0,
      sk = 1,
      rect: [number, number, number, number] | null = null;
    if (tr.inP != null) {
      const p = tr.inP;
      switch (tr.inType) {
        case "dissolve":
          alpha *= p;
          break;
        case "dip":
          alpha *= Math.max(0, 2 * p - 1);
          break;
        case "wipel":
          rect = [0, 0, W * p, H];
          break;
        case "wiper":
          rect = [W * (1 - p), 0, W * p, H];
          break;
        case "slidel":
          tx = -(1 - p) * W;
          break;
        case "slider":
          tx = (1 - p) * W;
          break;
        case "zoom":
          alpha *= p;
          sk = 1.6 - 0.6 * p;
          break;
      }
    }
    let ax = 0,
      ay = 0,
      asc = 1,
      arot = 0;
    const adur = c.adur || 0.5,
      len = this.clipLen(c);
    const ap = (kind: string, u: number) => {
      if (!kind || kind === "none" || u >= 1) return;
      const f = this.animFx(kind, u);
      ax += f.x || 0;
      ay += f.y || 0;
      asc *= f.sc || 1;
      arot += f.rot || 0;
      if (f.al != null) alpha *= f.al;
    };
    ap(c.ain, clamp(local / adur, 0, 1));
    ap(c.aout, clamp((len - local) / adur, 0, 1));
    if (alpha <= 0.001) return;
    const k = this.S.fit === "cover" ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh),
      dw = sw * k,
      dh = sh * k;
    const ckOn = c.ck.on && !(this.S.pick && this.selClip() === c);
    const layer = ckOn || (c.sharp || 0) > 0 || !!c.temp || !!c.tint || c.mos > 0 || c.gl > 0 || c.vig > 0 || c.grain > 0;
    let shx = 0,
      shy = 0;
    if (c.shk) {
      const q = Math.floor(t * 30);
      shx = ((rnd(q) - 0.5) * c.shk * W) / 100 * 0.6;
      shy = ((rnd(q + 99) - 0.5) * c.shk * H) / 100 * 0.6;
    }
    if (this.S.fit === "blur" && c.tr === "V1" && (dw < W - 1 || dh < H - 1)) {
      ctx.save();
      if (rect) {
        ctx.beginPath();
        ctx.rect(rect[0], rect[1], rect[2], rect[3]);
        ctx.clip();
      }
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.filter = "blur(" + (28 * H) / 720 + "px) brightness(.75)";
      const kc = Math.max(W / sw, H / sh) * 1.12;
      ctx.drawImage(src, (W - sw * kc) / 2 + tx, (H - sh * kc) / 2, sw * kc, sh * kc);
      ctx.restore();
    }
    ctx.save();
    if (rect) {
      ctx.beginPath();
      ctx.rect(rect[0], rect[1], rect[2], rect[3]);
      ctx.clip();
    }
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.globalCompositeOperation = c.blend;
    ctx.translate(W / 2 + ((m.x + ax) / 100) * W + tx + shx, H / 2 + ((m.y + ay) / 100) * H + shy);
    ctx.rotate(((m.rot + arot) * Math.PI) / 180);
    if (c.flip || c.flipV) ctx.scale(c.flip ? -1 : 1, c.flipV ? -1 : 1);
    const s = m.sc * sk * asc;
    ctx.scale(s, s);
    const cl = clamp(c.cropL || 0, 0, 45) / 100;
    const cr = clamp(c.cropR || 0, 0, 45) / 100;
    const ct = clamp(c.cropT || 0, 0, 45) / 100;
    const cb = clamp(c.cropB || 0, 0, 45) / 100;
    const rx = -dw / 2 + cl * dw;
    const ry = -dh / 2 + ct * dh;
    const rw = Math.max(4, dw * (1 - cl - cr));
    const rh = Math.max(4, dh * (1 - ct - cb));
    const hasCrop = cl > 0 || cr > 0 || ct > 0 || cb > 0;
    const cornerPx = ((c.cornerR || 0) * Math.min(dw, dh)) / 400;

    if (c.mask && c.mask !== "none") {
      ctx.beginPath();
      this.maskPath(ctx, c.mask, dw, dh, c.msz || 1, c.maskX || 0, c.maskY || 0);
      ctx.clip();
    } else if (hasCrop || cornerPx > 0) {
      ctx.beginPath();
      if (cornerPx > 0) ctx.roundRect(rx, ry, rw, rh, Math.min(rw / 2, rh / 2, cornerPx));
      else ctx.rect(rx, ry, rw, rh);
      ctx.clip();
    }

    if (!layer) {
      ctx.filter = this.filterStr(c, H);
      ctx.drawImage(src, -dw / 2, -dh / 2, dw, dh);
    } else {
      this.buildLayer(c, src, W, H, dw, dh, t, ckOn);
      ctx.drawImage(this.Lc, -W / 2, -H / 2);
    }

    if ((c.borderW || 0) > 0) {
      ctx.save();
      ctx.filter = "none";
      ctx.strokeStyle = c.borderColor || "#ffffff";
      ctx.lineWidth = ((c.borderW || 0) * H) / 720;
      ctx.beginPath();
      if (c.mask && c.mask !== "none") {
        this.maskPath(ctx, c.mask, dw, dh, c.msz || 1, c.maskX || 0, c.maskY || 0);
      } else if (cornerPx > 0) {
        ctx.roundRect(rx, ry, rw, rh, Math.min(rw / 2, rh / 2, cornerPx));
      } else {
        ctx.rect(rx, ry, rw, rh);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private transformCase(str: string, textCase: TextCase): string {
    if (textCase === "upper") return str.toUpperCase();
    if (textCase === "lower") return str.toLowerCase();
    if (textCase === "title") {
      return str.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    }
    return str;
  }

  private wrapLines(ctx: CanvasRenderingContext2D, raw: string, maxPx: number, letterSpacing: number): string[] {
    const paragraphs = raw.split("\n");
    const lines: string[] = [];
    const measure = (txt: string) => ctx.measureText(txt).width + Math.max(0, txt.length - 1) * letterSpacing;
    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) {
        lines.push("");
        continue;
      }
      let cur = words[0];
      for (let i = 1; i < words.length; i++) {
        const test = cur + " " + words[i];
        if (measure(test) <= maxPx) {
          cur = test;
        } else {
          lines.push(cur);
          cur = words[i];
        }
      }
      lines.push(cur);
    }
    return lines.length ? lines : [" "];
  }

  private drawSpacedText(
    ctx: CanvasRenderingContext2D,
    txt: string,
    x: number,
    y: number,
    letterSpacing: number,
    align: TextAlign,
    mode: "fill" | "stroke"
  ): void {
    if (!letterSpacing || Math.abs(letterSpacing) < 0.2) {
      if (mode === "stroke") ctx.strokeText(txt, x, y);
      else ctx.fillText(txt, x, y);
      return;
    }
    const chars = Array.from(txt);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * letterSpacing;
    let curX = align === "center" ? x - totalW / 2 : align === "right" ? x - totalW : x;
    const prevAlign = ctx.textAlign;
    ctx.textAlign = "left";
    for (let i = 0; i < chars.length; i++) {
      if (mode === "stroke") ctx.strokeText(chars[i], curX, y);
      else ctx.fillText(chars[i], curX, y);
      curX += widths[i] + letterSpacing;
    }
    ctx.textAlign = prevAlign;
  }

  private drawText(t: TextOverlay, W: number, H: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const R = Math.min(W, H);
    const px = (t.size / 100) * R;
    const fam = t.font || "Space Grotesk";
    const wg = t.weight || (fam === "Anton" || fam === "Bebas Neue" || fam === "Bangers" || fam === "Luckiest Guy" || fam === "Righteous" || fam === "Permanent Marker" ? 400 : 700);
    const ls = ((t.letterSpacing || 0) * px) / 40;
    const lh = px * (t.lineHeight || 1.2);
    const maxW = ((t.maxWidth || 88) / 100) * W;

    ctx.save();
    ctx.font = `${wg} ${px}px "${fam}","Plus Jakarta Sans",sans-serif`;
    ctx.textBaseline = "middle";
    const align: TextAlign = t.align || "center";
    ctx.textAlign = align;

    let displayRaw = this.transformCase(String(t.text || " "), t.textCase || "original");
    const dur = Math.max(0.1, t.end - t.start);
    const lt = this.S.t - t.start;
    const rem = t.end - this.S.t;

    if (t.anim === "typewriter") {
      const revealDur = Math.min(dur * 0.85, Math.max(0.25, t.animDur || 0.6));
      const ratio = clamp(lt / revealDur, 0, 1);
      const count = Math.max(1, Math.floor(displayRaw.length * ratio));
      displayRaw = displayRaw.slice(0, count);
    }

    const lines = this.wrapLines(ctx, displayRaw, maxW, ls);
    const measureLine = (l: string) => ctx.measureText(l).width + Math.max(0, l.length - 1) * ls;
    let wmax = 0;
    for (const l of lines) wmax = Math.max(wmax, measureLine(l));

    const padX = ((t.bgPad ?? 14) / 40) * px;
    const padY = ((t.bgPad ?? 14) / 55) * px;
    const bw = wmax + padX * 2;
    const bh = lh * lines.length + padY * 1.4;

    const cx = t.x * W;
    const cy = t.y * H;
    const boxLeft = align === "center" ? cx - bw / 2 : align === "left" ? cx - padX : cx - bw + padX;
    const boxTop = cy - bh / 2;
    this.S.tb[t.id] = [boxLeft, boxTop, boxLeft + bw, boxTop + bh];

    const ad = Math.min(t.animDur || 0.35, dur / 2);
    ctx.globalAlpha = clamp(t.opacity ?? 1, 0, 1);
    ctx.translate(cx, cy);
    if (t.rot) ctx.rotate((t.rot * Math.PI) / 180);

    if (t.anim && t.anim !== "none" && t.anim !== "typewriter") {
      const u = clamp(Math.min(lt, rem) / Math.max(0.01, ad), 0, 1);
      const uIn = clamp(lt / Math.max(0.01, ad), 0, 1);
      const easeOut = 1 - Math.pow(1 - uIn, 3);
      if (t.anim === "fade") {
        ctx.globalAlpha *= u;
      } else if (t.anim === "subir") {
        ctx.globalAlpha *= u;
        ctx.translate(0, (1 - easeOut) * px * 0.9);
      } else if (t.anim === "descer") {
        ctx.globalAlpha *= u;
        ctx.translate(0, -(1 - easeOut) * px * 0.9);
      } else if (t.anim === "esq") {
        ctx.globalAlpha *= u;
        ctx.translate(-(1 - easeOut) * px * 2.2, 0);
      } else if (t.anim === "dir") {
        ctx.globalAlpha *= u;
        ctx.translate((1 - easeOut) * px * 2.2, 0);
      } else if (t.anim === "zoom") {
        ctx.globalAlpha *= u;
        const sc = 0.72 + 0.28 * easeOut;
        ctx.scale(sc, sc);
      } else if (t.anim === "pop") {
        ctx.globalAlpha *= Math.min(1, u * 2.5);
        const q = uIn - 1;
        const sc = Math.max(0.2, 1 + 2.70158 * q * q * q + 1.70158 * q * q);
        ctx.scale(sc, sc);
      } else if (t.anim === "pulso") {
        ctx.globalAlpha *= u;
        const sc = 1 + Math.sin(lt * 7) * 0.05;
        ctx.scale(sc, sc);
      }
    }

    const relLeft = align === "center" ? -bw / 2 : align === "left" ? -padX : -bw + padX;
    const relTop = -bh / 2;
    const topY = -((lines.length - 1) * lh) / 2;

    if (t.style === "caixa" || t.style === "subtitulo") {
      const [br, bg, bb] = hexRgb(t.bgColor || "#0b0d11");
      const boxOp = t.style === "subtitulo" ? clamp(t.bgOpacity ?? 0.6, 0, 1) : clamp(t.bgOpacity ?? 0.76, 0, 1);
      const rad = t.style === "subtitulo" ? Math.min(bh / 2, px * 0.22) : Math.min(bh / 2, ((t.bgRadius ?? 12) / 40) * px);
      ctx.fillStyle = `rgba(${br},${bg},${bb},${boxOp})`;
      ctx.beginPath();
      ctx.roundRect(relLeft, relTop, bw, bh, rad);
      ctx.fill();
    }

    if (t.style === "sombra" || t.style === "subtitulo") {
      ctx.shadowColor = t.shadowColor || "rgba(0,0,0,0.85)";
      ctx.shadowBlur = ((t.shadowBlur ?? 14) / 100) * px * (t.style === "subtitulo" ? 0.9 : 1.4);
      ctx.shadowOffsetX = px * 0.03;
      ctx.shadowOffsetY = px * 0.07;
    }

    if (t.style === "neon") {
      ctx.shadowColor = t.glowColor || "#3ee6a8";
      ctx.shadowBlur = ((t.glowSize ?? 18) / 100) * px * 2.2;
    }

    const strokeW = ((t.strokeWidth ?? 12) / 100) * px * 1.2;
    const isKaraokeStyle = t.style === "karaoke" || t.style === "caixa-karaoke";
    const hasWordEmphasis = Boolean(t.words?.some((w) => w.emphasis));

    if (isKaraokeStyle || hasWordEmphasis) {
      const allWords = displayRaw.trim().split(/\s+/).filter(Boolean);
      let activeIdx = -1;
      if (isKaraokeStyle && allWords.length) {
        if (t.words && t.words.length === allWords.length) {
          activeIdx = t.words.findIndex((w) => this.S.t >= w.start && this.S.t <= w.end);
          if (activeIdx < 0) {
            const passed = t.words.filter((w) => w.start <= this.S.t).length;
            activeIdx = Math.max(0, Math.min(allWords.length - 1, passed - 1));
          }
        } else {
          const progress = clamp(lt / dur, 0, 0.9999);
          activeIdx = Math.floor(progress * allWords.length);
        }
      }
      let globalWordCursor = 0;

      const [cr2, cg2, cb2] = hexRgb(t.color2 || "#8b5cf6");
      const lum2 = (0.299 * cr2 + 0.587 * cg2 + 0.114 * cb2) / 255;
      const pillTextCol = lum2 > 0.62 ? "#090b10" : "#ffffff";

      lines.forEach((line, li) => {
        const y = topY + li * lh;
        const words = line.split(/\s+/).filter(Boolean);
        if (!words.length) return;
        const spaceW = ctx.measureText(" ").width + ls;
        const wordWidths = words.map((w) => measureLine(w));
        const lineTotalW = wordWidths.reduce((a, b) => a + b, 0) + Math.max(0, words.length - 1) * spaceW;
        let wx = align === "center" ? -lineTotalW / 2 : align === "left" ? 0 : -lineTotalW;
        const prevAlign = ctx.textAlign;
        ctx.textAlign = "left";

        words.forEach((w, wi) => {
          const wordMeta = t.words?.[globalWordCursor];
          const isEmphasized = Boolean(wordMeta?.emphasis);
          const isCurrent = isKaraokeStyle && globalWordCursor === activeIdx;
          const isSpoken = isKaraokeStyle && globalWordCursor < activeIdx;
          const wWidth = wordWidths[wi];
          const centerX = wx + wWidth / 2;

          ctx.save();
          if (isCurrent) {
            ctx.translate(centerX, y);
            ctx.scale(t.style === "caixa-karaoke" ? 1.07 : 1.12, t.style === "caixa-karaoke" ? 1.07 : 1.12);
            ctx.translate(-centerX, -y);
          }

          if (t.style === "caixa-karaoke" && isCurrent) {
            const pPadX = px * 0.22;
            const pH = px * 1.18;
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.fillStyle = t.color2 || "#8b5cf6";
            ctx.beginPath();
            ctx.roundRect(wx - pPadX, y - pH / 2, wWidth + pPadX * 2, pH, Math.min(pH / 2, px * 0.22));
            ctx.fill();
            ctx.restore();
          }

          if (t.style === "3d") {
            ctx.fillStyle = t.strokeColor || "#000000";
            const steps = Math.max(3, Math.round(px * 0.08));
            for (let s = steps; s >= 1; s--) {
              this.drawSpacedText(ctx, w, wx + s * 1.1, y + s * 1.1, ls, "left", "fill");
            }
          }

          if (
            strokeW > 0 &&
            (isKaraokeStyle || t.style === "contorno" || t.style === "gradiente" || t.style === "neon") &&
            !(t.style === "caixa-karaoke" && isCurrent)
          ) {
            ctx.lineJoin = "round";
            ctx.lineWidth = strokeW;
            ctx.strokeStyle = t.strokeColor || "#000000";
            this.drawSpacedText(ctx, w, wx, y, ls, "left", "stroke");
          }

          if (t.style === "caixa-karaoke" && isCurrent) {
            ctx.fillStyle = pillTextCol;
          } else if (t.style === "karaoke" && isCurrent) {
            ctx.fillStyle = t.color2 || "#3ee6a8";
          } else if (isEmphasized) {
            ctx.fillStyle = t.color2 || "#38bdf8";
          } else {
            ctx.fillStyle = t.color;
          }

          if (t.style === "karaoke" && !isCurrent && !isSpoken && !isEmphasized) {
            ctx.globalAlpha *= 0.78;
          }
          this.drawSpacedText(ctx, w, wx, y, ls, "left", "fill");
          ctx.restore();

          wx += wWidth + spaceW;
          globalWordCursor++;
        });
        ctx.textAlign = prevAlign;
      });
    } else {
      lines.forEach((l, i) => {
        const y = topY + i * lh;
        if (t.style === "3d") {
          ctx.fillStyle = t.strokeColor || "#000000";
          const steps = Math.max(3, Math.round(px * 0.08));
          for (let s = steps; s >= 1; s--) {
            this.drawSpacedText(ctx, l, s * 1.1, y + s * 1.1, ls, align, "fill");
          }
        }
        if ((t.style === "contorno" || t.style === "gradiente" || t.style === "neon") && strokeW > 0) {
          ctx.lineJoin = "round";
          ctx.lineWidth = strokeW;
          ctx.strokeStyle = t.strokeColor || "#000000";
          this.drawSpacedText(ctx, l, 0, y, ls, align, "stroke");
        }
        if (t.style === "gradiente") {
          const grad = ctx.createLinearGradient(0, y - px * 0.55, 0, y + px * 0.55);
          grad.addColorStop(0, t.color || "#ffffff");
          grad.addColorStop(1, t.color2 || "#3ee6a8");
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = t.color;
        }
        this.drawSpacedText(ctx, l, 0, y, ls, align, "fill");
        if (t.style === "neon") {
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#ffffff";
          ctx.globalAlpha *= 0.45;
          this.drawSpacedText(ctx, l, 0, y, ls, align, "fill");
        }
      });
    }

    // Draw interactive selection frame & snap guides when selected in preview
    if (!this.S.exporting && this.S.msel.includes(t.id)) {
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = "#3ee6a8";
      ctx.lineWidth = Math.max(1.5, R * 0.0028);
      ctx.setLineDash([Math.max(4, R * 0.008), Math.max(3, R * 0.006)]);
      ctx.strokeRect(relLeft - 4, relTop - 4, bw + 8, bh + 8);
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  private drawOverlayGuides(W: number, H: number): void {
    if (!this.ctx || this.S.exporting) return;
    const ctx = this.ctx;
    const mode: GuideMode = this.S.guideMode !== "off" ? this.S.guideMode : this.S.safeZones ? "safe" : "off";

    if (mode !== "off") {
      ctx.save();
      const lw = Math.max(1, W * 0.0014);

      if (mode === "thirds" || mode === "all") {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.42)";
        ctx.lineWidth = lw;
        ctx.setLineDash([4, 4]);
        for (const f of [1 / 3, 2 / 3]) {
          ctx.beginPath();
          ctx.moveTo(W * f, 0);
          ctx.lineTo(W * f, H);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, H * f);
          ctx.lineTo(W, H * f);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(56, 189, 248, 0.72)";
        for (const fx of [1 / 3, 2 / 3]) {
          for (const fy of [1 / 3, 2 / 3]) {
            ctx.beginPath();
            ctx.arc(W * fx, H * fy, Math.max(2.5, lw * 2.2), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (mode === "center" || mode === "all") {
        ctx.strokeStyle = "rgba(139, 92, 246, 0.55)";
        ctx.lineWidth = lw;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(W / 2, 0);
        ctx.lineTo(W / 2, H);
        ctx.moveTo(0, H / 2);
        ctx.lineTo(W, H / 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeRect(W / 2 - 14, H / 2 - 14, 28, 28);
      }

      if (mode === "safe" || mode === "all") {
        ctx.strokeStyle = "rgba(62, 230, 168, 0.45)";
        ctx.lineWidth = lw;
        ctx.setLineDash([6, 6]);
        const mX = W * 0.05,
          mY = H * 0.05;
        ctx.strokeRect(mX, mY, W - mX * 2, H - mY * 2); // Action safe (90%)
        const tX = W * 0.1,
          tY = H * 0.1;
        ctx.strokeStyle = "rgba(250, 204, 21, 0.35)";
        ctx.strokeRect(tX, tY, W - tX * 2, H - tY * 2); // Title safe (80%)
        if (H > W) {
          // Vertical TikTok/Shorts UI obstruction zones
          ctx.fillStyle = "rgba(255, 90, 112, 0.14)";
          ctx.fillRect(0, H * 0.78, W, H * 0.22);
          ctx.fillRect(W * 0.84, H * 0.4, W * 0.16, H * 0.38);
        }
      }

      ctx.restore();
    }

    if (this.S.drag && this.S.drag.kind === "text") {
      const t = this.S.texts.find((q) => q.id === this.S.drag!.id);
      if (t) {
        ctx.save();
        ctx.strokeStyle = "rgba(62, 230, 168, 0.65)";
        ctx.lineWidth = Math.max(1, W * 0.0018);
        if (Math.abs(t.x - 0.5) < 0.015) {
          ctx.beginPath();
          ctx.moveTo(W / 2, 0);
          ctx.lineTo(W / 2, H);
          ctx.stroke();
        }
        if (Math.abs(t.y - 0.5) < 0.015) {
          ctx.beginPath();
          ctx.moveTo(0, H / 2);
          ctx.lineTo(W, H / 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  draw(): void {
    if (!this.cv || !this.ctx) return;
    const W = this.cv.width,
      H = this.cv.height,
      t = this.S.t;
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    for (let i = this.S.tracks.length - 1; i >= 0; i--) {
      const tk = this.S.tracks[i];
      if (tk.kind !== "v" || tk.hide) continue;
      const list = this.S.clips.filter((c) => c.tr === tk.id && !c.ao && this.isActive(c, t)).sort((a, b) => a.s - b.s);
      for (const c of list) this.drawClip(c, t);
    }
    this.S.tb = {};
    for (const x of this.S.texts) {
      const tk = this.trackOf(x.tr);
      if (tk && tk.hide) continue;
      if (t >= x.start && t < x.end) this.drawText(x, W, H);
    }
    this.drawOverlayGuides(W, H);
  }

  pickChromaAt(px: number, py: number): void {
    if (!this.ctx || !this.cv) return;
    const c = this.selClip();
    this.S.pick = false;
    if (c) {
      const d = this.ctx.getImageData(clamp(Math.floor(px), 0, this.cv.width - 1), clamp(Math.floor(py), 0, this.cv.height - 1), 1, 1).data;
      this.checkpoint();
      c.ck.color = toHex(d[0], d[1], d[2]);
      c.ck.on = true;
      this.toast("Cor escolhida: " + c.ck.color);
    }
    this.notify();
  }

  dims(R?: number): [number, number] {
    const res = R || this.S.previewRes || 720;
    const r = this.S.aspect.split(":").map(Number);
    return r[0] >= r[1] ? [Math.round(((res * r[0]) / r[1]) / 2) * 2, res] : [res, Math.round(((res * r[1]) / r[0]) / 2) * 2];
  }

  applySize(R?: number): void {
    if (!this.cv) return;
    const d = this.dims(R || this.S.previewRes || 720);
    this.cv.width = d[0];
    this.cv.height = d[1];
    this.fitCanvas();
  }

  fitCanvas(): void {
    if (!this.cv || !this.cv.parentElement) return;
    const box = this.cv.parentElement.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const pad = 24;
    const k = Math.min(Math.max(10, box.width - pad) / this.cv.width, Math.max(10, box.height - pad) / this.cv.height);
    this.cv.style.width = Math.floor(this.cv.width * k) + "px";
    this.cv.style.height = Math.floor(this.cv.height * k) + "px";
  }

  private tick(now: number): void {
    try {
      const dt = this.lastNow ? Math.min(now - this.lastNow, 250) : 16;
      this.lastNow = now;
      if (this.S.playing) {
        const mul = this.S.exporting ? 1 : this.S.playbackRate || 1;
        this.S.t += (dt / 1000) * mul;
        const endT = this.S.exporting && this.S.expB != null ? this.S.expB : this.S.total;
        if (this.S.t >= endT) {
          if (this.S.loop && !this.S.exporting && endT > 0) {
            this.S.t = 0;
            this.syncMedia();
          } else {
            this.S.t = endT;
            this.finish();
          }
        }
      }
      if (!this.S.fast) {
        this.syncMedia();
        this.draw();
      }
      this.notifyTime();
      if (this.S.exporting) {
        const b = this.S.expB != null ? this.S.expB : this.S.total;
        const a = this.S.expA || 0;
        this.S.expProgress = b > a ? clamp((this.S.t - a) / Math.max(0.01, b - a), 0, 1) * 100 : 0;
        this.updateEta();
      }
      if (++this.frameN % 120 === 0 && this.RT.size > 8) {
        for (const [id, r] of [...this.RT]) {
          const c = this.S.clips.find((q) => q.id === id);
          if (!c) {
            this.disposeRT(id);
            continue;
          }
          if (!r.img && !this.isActive(c, this.S.t) && Math.abs(c.s - this.S.t) > 3 && Math.abs(this.clipEnd(c) - this.S.t) > 3) {
            this.disposeRT(id);
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
    this.rafId = requestAnimationFrame((n) => this.tick(n));
  }

  /* ---------- seleção ---------- */
  selClip(): Clip | null {
    return this.S.sel && this.S.sel.type === "clip" ? this.S.clips.find((c) => c.id === this.S.sel!.id) || null : null;
  }
  selText(): TextOverlay | null {
    return this.S.sel && this.S.sel.type === "text" ? this.S.texts.find((t) => t.id === this.S.sel!.id) || null : null;
  }
  itemById(id: string): { type: "clip"; it: Clip } | { type: "text"; it: TextOverlay } | null {
    const c = this.S.clips.find((x) => x.id === id);
    if (c) return { type: "clip", it: c };
    const t = this.S.texts.find((x) => x.id === id);
    return t ? { type: "text", it: t } : null;
  }
  normalizeSel(): void {
    this.S.msel = this.S.msel.filter((id) => this.itemById(id));
    if (this.S.sel && !this.itemById(this.S.sel.id)) this.S.sel = null;
    if (!this.S.sel) this.S.msel = [];
    else if (!this.S.msel.includes(this.S.sel.id)) this.S.msel = [this.S.sel.id];
  }
  selItems() {
    this.normalizeSel();
    return this.S.msel.map((id) => this.itemById(id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
  }
  setSel(ids: string[], primaryId?: string): void {
    this.S.msel = ids.slice();
    const pid = primaryId || ids[ids.length - 1],
      o = pid ? this.itemById(pid) : null;
    this.S.sel = o ? { type: o.type, id: pid } : null;
    this.notify();
  }
  toggleSel(id: string): void {
    this.normalizeSel();
    const ids = this.S.msel.slice(),
      i = ids.indexOf(id);
    if (i >= 0) ids.splice(i, 1);
    else ids.push(id);
    this.setSel(ids, i >= 0 ? ids[ids.length - 1] : id);
  }
  selectAll(): void {
    const ids: string[] = [];
    for (const c of this.S.clips) {
      const tk = this.trackOf(c.tr);
      if (!(tk && tk.lock)) ids.push(c.id);
    }
    for (const t of this.S.texts) {
      const tk = this.trackOf(t.tr);
      if (!(tk && tk.lock)) ids.push(t.id);
    }
    if (!ids.length) return;
    this.setSel(ids);
    this.toast(ids.length + " itens selecionados.");
  }
  select(type: "clip" | "text" | null, id?: string): void {
    this.S.msel = type && id ? [id] : [];
    this.S.sel = type && id ? { type, id } : null;
    this.notify();
  }

  /* ---------- ações de edição ---------- */
  relayout(): void {
    this.layout();
    this.S.t = clamp(this.S.t, 0, this.S.total);
    this.syncMedia();
    this.notifyTime();
    this.notify();
  }

  splitAtHead(): void {
    this.layout();
    if (!this.S.clips.length) return;
    const t = this.S.t,
      sc = this.selClip();
    this.normalizeSel();
    const multi =
      this.S.msel.length > 1
        ? this.selItems()
            .filter((o) => o.type === "clip")
            .map((o) => o.it as Clip)
            .filter((c) => this.isActive(c, t))
        : [];
    const targets = multi.length
      ? multi
      : sc && this.isActive(sc, t)
      ? [sc]
      : this.S.clips.filter((c) => this.isActive(c, t) && !(this.trackOf(c.tr) || {}).lock);
    const ok = targets.filter((c) => {
      const l = t - c.s;
      return l >= 0.1 && this.clipLen(c) - l >= 0.1;
    });
    if (!ok.length) {
      this.toast("Posicione o cursor no meio de um clipe para dividir.");
      return;
    }
    this.checkpoint();
    let last: Clip | null = null;
    for (const c of ok) {
      const local = t - c.s,
        src = c.a + local * c.spd,
        c2 = this.cloneClip(c);
      c2.id = nid();
      c2.s = t;
      c2.a = src;
      c.b = src;
      c2.fi = 0;
      c.fo = 0;
      c2.kf = c.kf.map((k) => ({ ...k, t: k.t - local }));
      this.S.clips.push(c2);
      last = c2;
    }
    if (last) {
      this.S.sel = { type: "clip", id: last.id };
      this.S.msel = [last.id];
    }
    this.relayout();
  }

  duplicateSel(): void {
    const many = this.selItems();
    if (many.length > 1) {
      this.checkpoint();
      const st = (o: typeof many[0]) => (o.type === "clip" ? o.it.s : o.it.start);
      const en = (o: typeof many[0]) => (o.type === "clip" ? this.clipEnd(o.it) : o.it.end);
      const minS = Math.min(...many.map(st)),
        maxE = Math.max(...many.map(en)),
        off = maxE - minS,
        ids: string[] = [];
      for (const o of many) {
        if (o.type === "clip") {
          const d = this.cloneClip(o.it);
          d.id = nid();
          d.s += off;
          this.S.clips.push(d);
          ids.push(d.id);
        } else {
          const d = { ...o.it, id: nid(), start: o.it.start + off, end: o.it.end + off };
          this.S.texts.push(d);
          ids.push(d.id);
        }
      }
      this.S.msel = ids;
      const last = this.itemById(ids[ids.length - 1]);
      if (last) this.S.sel = { type: last.type, id: ids[ids.length - 1] };
      this.relayout();
      return;
    }
    const c = this.selClip();
    if (c) {
      this.checkpoint();
      const d = this.cloneClip(c);
      d.id = nid();
      d.s = this.clipEnd(c);
      this.S.clips.push(d);
      this.S.sel = { type: "clip", id: d.id };
      this.S.msel = [d.id];
      this.relayout();
      return;
    }
    const t = this.selText();
    if (t) {
      this.checkpoint();
      const d = { ...t, id: nid(), start: t.end, end: t.end + (t.end - t.start) };
      this.S.texts.push(d);
      this.S.sel = { type: "text", id: d.id };
      this.S.msel = [d.id];
      this.relayout();
    }
  }

  deleteSel(ripple: boolean): void {
    const many = this.selItems();
    if (many.length > 1) {
      this.checkpoint();
      const rm = many
        .filter((o) => o.type === "clip")
        .map((o) => o.it as Clip)
        .sort((a, b) => b.s - a.s);
      this.S.clips = this.S.clips.filter((x) => !rm.includes(x));
      for (const c of rm) this.disposeRT(c.id);
      if (ripple) {
        for (const c of rm) {
          const len = this.clipLen(c);
          for (const x of this.S.clips) if (x.tr === c.tr && x.s >= c.s + len - 1e-6) x.s = Math.max(0, x.s - len);
        }
      }
      const tx = many.filter((o) => o.type === "text").map((o) => o.it as TextOverlay);
      this.S.texts = this.S.texts.filter((x) => !tx.includes(x));
      this.S.sel = null;
      this.S.msel = [];
      this.relayout();
      return;
    }
    const c = this.selClip();
    if (c) {
      this.checkpoint();
      const len = this.clipLen(c),
        s0 = c.s,
        tr = c.tr;
      this.S.clips = this.S.clips.filter((x) => x !== c);
      this.disposeRT(c.id);
      if (ripple) for (const x of this.S.clips) if (x.tr === tr && x.s >= s0 + len - 1e-6) x.s = Math.max(0, x.s - len);
      this.S.sel = null;
      this.S.msel = [];
      this.relayout();
      return;
    }
    const t = this.selText();
    if (t) {
      this.checkpoint();
      this.S.texts = this.S.texts.filter((x) => x !== t);
      this.S.sel = null;
      this.S.msel = [];
      this.relayout();
    }
  }

  separateAudio(): void {
    const c = this.selClip();
    if (!c || this.clipKind(c) !== "video") return;
    this.checkpoint();
    const a2 = this.cloneClip(c);
    a2.id = nid();
    a2.ao = true;
    a2.name = c.name + " (áudio)";
    a2.kf = [];
    const free = (id: string) => !this.S.clips.some((x) => x.tr === id && x.s < this.clipEnd(a2) - 1e-6 && this.clipEnd(x) > a2.s + 1e-6);
    a2.tr = free("A1") ? "A1" : "A2";
    c.mute = true;
    this.S.clips.push(a2);
    this.S.sel = { type: "clip", id: a2.id };
    this.S.msel = [a2.id];
    this.relayout();
    this.toast("Áudio separado na trilha " + a2.tr + ". O vídeo original foi silenciado.");
  }

  addText(custom?: Partial<TextOverlay>): void {
    this.checkpoint();
    this.layout();
    const busy = (id: string) => this.S.texts.some((x) => x.tr === id && x.start < this.S.t + 3 && x.end > this.S.t);
    const t = createDefaultTextOverlay({
      start: this.S.t,
      end: this.S.t + 3,
      tr: busy("T1") ? "T2" : "T1",
      y: this.dims(720)[1] > this.dims(720)[0] ? 0.75 : 0.82,
      ...custom,
    });
    this.S.texts.push(t);
    this.select("text", t.id);
    this.relayout();
  }

  addSticker(e: string): void {
    this.addText({
      text: e,
      y: 0.4,
      size: 16,
      style: "nenhum",
      anim: "pop",
      font: "Plus Jakarta Sans",
    });
  }

  addMarkerAt(t?: number): void {
    this.checkpoint();
    this.S.markers.push({ t: t ?? this.S.t });
    this.S.markers.sort((a, b) => a.t - b.t);
    this.notify();
  }

  appendClip(m: MediaItem, startAt?: number): void {
    if (m.missing) {
      this.toast("Esta mídia ainda não foi reconectada.");
      return;
    }
    this.checkpoint();
    let tr = m.kind === "audio" ? "A1" : "V1";
    let s = 0;
    if (startAt != null) {
      s = Math.max(0, startAt);
      const len = m.kind === "image" ? 5 : m.dur;
      const busy = (id: string) => this.S.clips.some((x) => x.tr === id && x.s < s + len - 1e-6 && this.clipEnd(x) > s + 1e-6);
      if (m.kind === "audio") {
        tr = busy("A1") ? "A2" : "A1";
      } else {
        tr = busy("V1") ? (busy("V2") ? "V3" : "V2") : "V1";
      }
    } else {
      for (const c of this.S.clips) if (c.tr === tr) s = Math.max(s, this.clipEnd(c));
    }
    const c = this.newClip(m, tr, s);
    this.S.clips.push(c);
    this.S.sel = { type: "clip", id: c.id };
    this.S.msel = [c.id];
    this.relayout();
  }

  hasCopiedStyle(): boolean {
    return this.copiedStyle !== null;
  }

  copyClipStyle(c: Clip): void {
    this.copiedStyle = {
      fx: c.fx,
      br: c.br,
      exp: c.exp || 0,
      ct: c.ct,
      sa: c.sa,
      hue: c.hue,
      blur: c.blur,
      sharp: c.sharp,
      vig: c.vig,
      temp: c.temp,
      tint: c.tint,
      cropL: c.cropL || 0,
      cropR: c.cropR || 0,
      cropT: c.cropT || 0,
      cropB: c.cropB || 0,
      cornerR: c.cornerR || 0,
      borderW: c.borderW || 0,
      borderColor: c.borderColor || "#ffffff",
      mask: c.mask,
      msz: c.msz,
      maskX: c.maskX || 0,
      maskY: c.maskY || 0,
      blend: c.blend,
      preset: c.preset,
      gate: c.gate,
      hp: c.hp,
      bass: c.bass,
      pres: c.pres,
      comp: c.comp,
      gain: c.gain,
      pan: c.pan || 0,
    };
    this.toast("Estilo do clipe copiado!");
    this.notify();
  }

  pasteClipStyle(c: Clip): void {
    if (!this.copiedStyle) {
      this.toast("Copie o estilo de um clipe primeiro.");
      return;
    }
    this.checkpoint();
    Object.assign(c, this.copiedStyle);
    this.applyAudio(c);
    this.toast("Estilo colado no clipe!");
    this.notify();
  }

  resetColor(c: Clip): void {
    this.checkpoint();
    Object.assign(c, {
      fx: "none",
      br: 1,
      exp: 0,
      ct: 1,
      sa: 1,
      hue: 0,
      temp: 0,
      tint: 0,
      blur: 0,
      sharp: 0,
      vig: 0,
    });
    this.toast("Correção de cores resetada.");
    this.notify();
  }

  addTrack(kind: "v" | "a" | "t"): void {
    this.checkpoint();
    const same = this.S.tracks.filter((tk) => tk.kind === kind);
    const nums = same.map((tk) => parseInt(tk.id.replace(/\D+/g, ""), 10) || 0);
    const nextN = Math.max(0, ...nums) + 1;
    if (kind === "v") {
      const id = `V${nextN}`;
      const newTr: Track = { id, kind: "v", name: id, mute: false, hide: false, lock: false, vol: 1 };
      const firstV = this.S.tracks.findIndex((tk) => tk.kind === "v");
      this.S.tracks.splice(firstV >= 0 ? firstV : 0, 0, newTr);
      this.toast(`Faixa de vídeo ${id} adicionada.`);
    } else if (kind === "a") {
      const id = `A${nextN}`;
      const newTr: Track = { id, kind: "a", name: id, mute: false, hide: false, lock: false, vol: 1 };
      this.S.tracks.push(newTr);
      this.toast(`Faixa de áudio ${id} adicionada.`);
    } else {
      const id = `T${nextN}`;
      const newTr: Track = { id, kind: "t", name: `Texto ${nextN}`, mute: false, hide: false, lock: false };
      const firstT = this.S.tracks.findIndex((tk) => tk.kind === "t" && tk.id !== "CC");
      this.S.tracks.splice(firstT >= 0 ? firstT : 1, 0, newTr);
      this.toast(`Camada de texto ${id} adicionada.`);
    }
    this.notify();
  }

  removeTrack(id: string): void {
    const tk = this.trackOf(id);
    if (!tk || tk.id === "CC" || tk.id === "V1" || tk.id === "A1" || tk.id === "T1") return;
    const used =
      this.S.clips.some((c) => c.tr === id) || this.S.texts.some((t) => t.tr === id);
    if (used) {
      this.toast("Esvazie a faixa antes de removê-la.");
      return;
    }
    this.checkpoint();
    this.S.tracks = this.S.tracks.filter((x) => x.id !== id);
    this.notify();
  }

  applyLayoutPreset(
    c: Clip,
    preset: "full" | "pip-tr" | "pip-br" | "pip-bl" | "split-l" | "split-r" | "split-t" | "split-b"
  ): void {
    this.checkpoint();
    c.kf = [];
    c.rot = 0;
    if (preset === "full") {
      Object.assign(c, { x: 0, y: 0, sc: 1, cropL: 0, cropR: 0, cropT: 0, cropB: 0, cornerR: 0, borderW: 0 });
    } else if (preset === "pip-tr") {
      Object.assign(c, { x: 29, y: -27, sc: 0.32, cropL: 0, cropR: 0, cropT: 0, cropB: 0, cornerR: 28, borderW: 4, borderColor: "#ffffff" });
    } else if (preset === "pip-br") {
      Object.assign(c, { x: 29, y: 27, sc: 0.32, cropL: 0, cropR: 0, cropT: 0, cropB: 0, cornerR: 28, borderW: 4, borderColor: "#ffffff" });
    } else if (preset === "pip-bl") {
      Object.assign(c, { x: -29, y: 27, sc: 0.32, cropL: 0, cropR: 0, cropT: 0, cropB: 0, cornerR: 28, borderW: 4, borderColor: "#ffffff" });
    } else if (preset === "split-l") {
      Object.assign(c, { x: -25, y: 0, sc: 1, cropL: 0, cropR: 50, cropT: 0, cropB: 0, cornerR: 0, borderW: 0 });
      c.cropR = 45;
    } else if (preset === "split-r") {
      Object.assign(c, { x: 25, y: 0, sc: 1, cropL: 45, cropR: 0, cropT: 0, cropB: 0, cornerR: 0, borderW: 0 });
    } else if (preset === "split-t") {
      Object.assign(c, { x: 0, y: -25, sc: 1, cropL: 0, cropR: 0, cropT: 0, cropB: 45, cornerR: 0, borderW: 0 });
    } else if (preset === "split-b") {
      Object.assign(c, { x: 0, y: 25, sc: 1, cropL: 0, cropR: 0, cropT: 45, cropB: 0, cornerR: 0, borderW: 0 });
    }
    this.notify();
  }

  applyKenBurns(c: Clip, kind: "zoom-in" | "zoom-out" | "pan-lr" | "clear"): void {
    this.checkpoint();
    const len = Math.max(0.5, this.clipLen(c));
    if (kind === "clear") {
      c.kf = [];
      c.ease = false;
      this.toast("Movimento Ken Burns removido.");
      this.notify();
      return;
    }
    c.ease = true;
    if (kind === "zoom-in") {
      c.kf = [
        { t: 0, x: 0, y: 0, sc: 1, rot: 0, op: 1 },
        { t: len, x: 0, y: 0, sc: 1.24, rot: 0, op: 1 },
      ];
    } else if (kind === "zoom-out") {
      c.kf = [
        { t: 0, x: 0, y: 0, sc: 1.24, rot: 0, op: 1 },
        { t: len, x: 0, y: 0, sc: 1, rot: 0, op: 1 },
      ];
    } else if (kind === "pan-lr") {
      c.kf = [
        { t: 0, x: -7, y: 0, sc: 1.18, rot: 0, op: 1 },
        { t: len, x: 7, y: 0, sc: 1.18, rot: 0, op: 1 },
      ];
    }
    this.toast("Movimento Ken Burns aplicado!");
    this.notify();
  }

  async addGeneratedGraphic(kind: "black" | "white" | "violet" | "cinema" | "green"): Promise<void> {
    const cvs = document.createElement("canvas");
    cvs.width = 1920;
    cvs.height = 1080;
    const x = cvs.getContext("2d");
    if (!x) return;

    let fileName = "fundo.png";
    if (kind === "black") {
      x.fillStyle = "#000000";
      x.fillRect(0, 0, 1920, 1080);
      fileName = "fundo-preto.png";
    } else if (kind === "white") {
      x.fillStyle = "#ffffff";
      x.fillRect(0, 0, 1920, 1080);
      fileName = "fundo-branco.png";
    } else if (kind === "green") {
      x.fillStyle = "#00ff00";
      x.fillRect(0, 0, 1920, 1080);
      fileName = "fundo-chroma-verde.png";
    } else if (kind === "violet") {
      const g = x.createLinearGradient(0, 0, 1920, 1080);
      g.addColorStop(0, "#1e1b4b");
      g.addColorStop(0.5, "#6d28d9");
      g.addColorStop(1, "#0284c7");
      x.fillStyle = g;
      x.fillRect(0, 0, 1920, 1080);
      fileName = "fundo-gradiente.png";
    } else if (kind === "cinema") {
      x.clearRect(0, 0, 1920, 1080);
      x.fillStyle = "#000000";
      x.fillRect(0, 0, 1920, 132);
      x.fillRect(0, 1080 - 132, 1920, 132);
      fileName = "barras-cinema.png";
    }

    const blob = await new Promise<Blob | null>((r) => cvs.toBlob(r, "image/png"));
    if (!blob) return;
    const item = await this.decodeFileToMediaItem(blob, nid(), fileName);
    if (!item) return;
    this.checkpoint();
    this.S.media.push(item);
    const len = 5;
    let tr = "V1";
    let s = this.S.t;
    if (kind === "cinema") {
      const busy = (id: string) => this.S.clips.some((cl) => cl.tr === id && cl.s < s + len - 1e-6 && this.clipEnd(cl) > s + 1e-6);
      tr = busy("V3") ? "V2" : "V3";
    } else {
      s = 0;
      for (const cl of this.S.clips) if (cl.tr === "V1") s = Math.max(s, this.clipEnd(cl));
    }
    const c = this.newClip(item, tr, s);
    this.S.clips.push(c);
    this.S.sel = { type: "clip", id: c.id };
    this.S.msel = [c.id];
    this.relayout();
    this.toast(`"${fileName}" adicionado na linha do tempo!`);
  }

  async addRecordedMedia(blob: Blob, name: string, atPlayhead = true): Promise<boolean> {
    const item = await this.decodeFileToMediaItem(blob, nid(), name);
    if (!item) {
      this.toast("Não consegui processar a gravação.");
      return false;
    }
    this.S.media.push(item);
    this.analyze(item);
    this.appendClip(item, atPlayhead ? this.S.t : undefined);
    this.toast(`Gravação "${name}" adicionada na linha do tempo!`);
    return true;
  }

  downloadSrt(): void {
    const srt = this.capsAsSrt();
    if (!srt) {
      this.toast("Adicione textos ou legendas primeiro para baixar o arquivo .SRT.");
      return;
    }
    const blob = new Blob([srt], { type: "text/plain;charset=utf-8" });
    this.saveBlobToDisk(blob, safeName(this.S.projectName) + ".srt");
  }

  applyOverlap(c: Clip): void {
    const prevs = this.S.clips.filter((x) => x !== c && x.tr === c.tr && x.s < c.s - 1e-6).sort((a, b) => b.s - a.s);
    const prev = prevs[0];
    if (!prev) {
      this.toast("Não há clipe anterior nessa trilha.");
      return;
    }
    const pe = this.clipEnd(prev),
      d = Math.min(c.td, this.clipLen(prev) - 0.1, this.clipLen(c) - 0.1);
    const ns = Math.max(prev.s + 0.1, pe - d),
      shift = c.s - ns;
    if (shift <= 0.001) {
      this.toast("Esse clipe já está sobreposto ao anterior.");
      return;
    }
    this.checkpoint();
    const s0 = c.s;
    for (const x of this.S.clips) if (x !== c && x.tr === c.tr && x.s > s0 + 1e-6) x.s -= shift;
    c.s = ns;
    this.relayout();
  }

  addKey(c: Clip): void {
    const lt = this.S.t - c.s;
    if (lt < 0 || lt > this.clipLen(c)) {
      this.toast("Posicione o cursor dentro do clipe.");
      return;
    }
    this.checkpoint();
    const cur = this.xf(c, lt);
    const ex = c.kf.find((q) => Math.abs(q.t - lt) < 0.04);
    if (ex) Object.assign(ex, cur);
    else {
      c.kf.push({ t: lt, ...cur });
      c.kf.sort((a, b) => a.t - b.t);
    }
    this.notify();
  }

  delKey(c: Clip): void {
    const lt = this.S.t - c.s;
    let best = -1,
      bd = 0.25;
    c.kf.forEach((k, i) => {
      const d = Math.abs(k.t - lt);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best < 0) {
      this.toast("Não há keyframe perto do cursor.");
      return;
    }
    this.checkpoint();
    c.kf.splice(best, 1);
    this.notify();
  }

  jumpKey(c: Clip, dir: -1 | 1): void {
    const lt = this.S.t - c.s,
      ks = c.kf.map((k) => k.t);
    const n = dir > 0 ? ks.find((t) => t > lt + 0.02) : [...ks].reverse().find((t) => t < lt - 0.02);
    if (n != null) this.seek(c.s + n);
  }

  clearAnim(c: Clip): void {
    this.checkpoint();
    const cur = this.xf(c, clamp(this.S.t - c.s, 0, this.clipLen(c)));
    Object.assign(c, { x: cur.x, y: cur.y, sc: cur.sc, rot: cur.rot, op: cur.op, kf: [] });
    this.notify();
  }

  hasKeyAt(c: Clip, t = this.S.t): boolean {
    const lt = t - c.s;
    return c.kf.some((k) => Math.abs(k.t - lt) < 0.045);
  }

  toggleKeyAt(c: Clip): void {
    const lt = this.S.t - c.s;
    if (lt < 0 || lt > this.clipLen(c)) {
      this.toast("Posicione o cursor dentro do clipe para marcar um keyframe.");
      return;
    }
    if (this.hasKeyAt(c)) {
      this.delKey(c);
    } else {
      this.addKey(c);
    }
  }

  /* ---------- importação ---------- */
  async addFiles(files: FileList | File[]): Promise<void> {
    const list = [...files].filter((f) => isSupportedMediaFile(f));
    if (!list.length) {
      this.toast("Escolha arquivos de vídeo (MP4, MOV, MKV, AVI, WebM, MPEG, M4V, WMV, FLV, TS, MXF), áudio ou imagem.");
      return;
    }
    this.audioInit();
    let n = 0;
    for (const f of list) {
      this.toast("Carregando " + f.name + "…");
      const m = await this.decodeFileToMediaItem(f, nid());
      if (!m) {
        this.toast("Não consegui abrir " + f.name + ".");
        continue;
      }
      this.S.media.push(m);
      n++;
      this.appendClip(m);
      this.analyze(m);
    }
    if (n) this.toast(n + (n > 1 ? " arquivos adicionados" : " arquivo adicionado") + " à linha do tempo.");
  }

  private async probeMediaInBackground(f: Blob, item: MediaItem): Promise<void> {
    if (f.size > 120 * 1024 * 1024) return;
    try {
      const resp = await fetch("/api/media/probe", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Filename": encodeURIComponent(item.name),
        },
        body: f,
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        container?: string;
        videoCodec?: string;
        audioCodec?: string;
      };
      if (data.container && !item.container) item.container = formatContainerLabel(data.container);
      if (data.videoCodec) item.codec = formatCodecBadge(data.videoCodec);
      if (data.audioCodec) item.audioCodec = data.audioCodec;
      this.notify();
    } catch {
      // ignore probe errors
    }
  }

  private async transcodeMediaOnServer(
    f: Blob,
    name: string
  ): Promise<{ blob: Blob; container: string; codec: string; audioCodec: string } | null> {
    try {
      this.toast(`Convertendo ${name} para reprodução…`);
      const resp = await fetch("/api/media/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Filename": encodeURIComponent(name),
        },
        body: f,
      });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      if (!blob.size) return null;
      const srcContainer = decodeURIComponent(resp.headers.get("X-Source-Container") || detectFileExtension(name));
      const srcCodec = decodeURIComponent(resp.headers.get("X-Source-Codec") || "");
      const audioCodec = decodeURIComponent(resp.headers.get("X-Audio-Codec") || "");
      return {
        blob,
        container: formatContainerLabel(srcContainer || detectFileExtension(name)),
        codec: formatCodecBadge(srcCodec),
        audioCodec,
      };
    } catch {
      return null;
    }
  }

  private async probeElementMedia(url: string): Promise<{ ok: boolean; dur: number; w: number; h: number }> {
    const v = document.createElement("video");
    v.preload = "auto";
    v.playsInline = true;
    v.src = url;
    return await new Promise((res) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        v.onloadedmetadata = null;
        v.onerror = null;
        res({
          ok,
          dur: v.duration,
          w: v.videoWidth,
          h: v.videoHeight,
        });
      };
      const timer = setTimeout(() => done(false), 5000);
      v.onloadedmetadata = () => done(true);
      v.onerror = () => done(false);
    });
  }

  private async decodeFileToMediaItem(f: File | Blob, id: string, overrideName?: string): Promise<MediaItem | null> {
    const name = overrideName || (f instanceof File ? f.name : "mídia");
    const ext = detectFileExtension(name);
    const url = URL.createObjectURL(f);
    const isImg = /^image\//.test(f.type) || /\.(png|jpe?g|gif|webp|bmp)$/i.test(name);
    if (isImg) {
      const img = new Image();
      img.src = url;
      const ok = await img.decode().then(
        () => true,
        () => false
      );
      if (ok) {
        return {
          id,
          name,
          url,
          kind: "image",
          img,
          dur: Infinity,
          w: img.naturalWidth,
          h: img.naturalHeight,
          file: f,
          container: ext ? ext.toUpperCase() : "IMG",
        };
      }
      URL.revokeObjectURL(url);
      return null;
    }

    const isVideoExt = isKnownVideoExtension(name);
    const native = await this.probeElementMedia(url);
    const nativePlayable = native.ok && isFinite(native.dur) && (!isVideoExt || native.w > 0);
    if (nativePlayable) {
      const item: MediaItem = {
        id,
        name,
        url,
        kind: native.w ? "video" : "audio",
        dur: native.dur,
        w: native.w,
        h: native.h,
        file: f,
        container: formatContainerLabel(ext),
      };
      void this.probeMediaInBackground(f, item);
      return item;
    }

    URL.revokeObjectURL(url);

    // Server-side FFmpeg fallback for MKV, AVI, WMV, FLV, TS, MXF, MPEG, MOV (ProRes/DNxHR/HEVC), etc.
    const converted = await this.transcodeMediaOnServer(f, name);
    if (!converted) return null;

    const convUrl = URL.createObjectURL(converted.blob);
    const convProbe = await this.probeElementMedia(convUrl);
    if (convProbe.ok && isFinite(convProbe.dur)) {
      return {
        id,
        name,
        url: convUrl,
        kind: convProbe.w ? "video" : "audio",
        dur: convProbe.dur,
        w: convProbe.w,
        h: convProbe.h,
        file: converted.blob,
        container: converted.container || formatContainerLabel(ext),
        codec: converted.codec,
        audioCodec: converted.audioCodec,
      };
    }
    URL.revokeObjectURL(convUrl);
    return null;
  }

  mediaUse(m: MediaItem): Clip[] {
    return this.S.clips.filter((c) => c.mid === m.id);
  }

  deleteMedia(m: MediaItem): void {
    const used = this.mediaUse(m);
    this.checkpoint();
    for (const c of used) this.disposeRT(c.id);
    this.S.clips = this.S.clips.filter((c) => c.mid !== m.id);
    this.S.media = this.S.media.filter((x) => x !== m);
    this.S.trash.push(m);
    this.normalizeSel();
    this.relayout();
    this.toast(
      `“${m.name}” apagado da biblioteca` + (used.length ? ` e de ${used.length} clipe(s) na linha do tempo` : "") + ". Ctrl+Z desfaz."
    );
  }

  deleteUnused(): void {
    const un = this.S.media.filter((m) => !this.mediaUse(m).length);
    if (!un.length) {
      this.toast("Todos os arquivos da biblioteca estão em uso.");
      return;
    }
    this.checkpoint();
    this.S.media = this.S.media.filter((m) => !un.includes(m));
    this.S.trash.push(...un);
    this.notify();
    this.toast(un.length + " arquivo(s) sem uso apagado(s) da biblioteca. Ctrl+Z desfaz.");
  }

  /* ---------- SALVAR / ABRIR PROJETO ---------- */
  async serializeProject(embedMedia = false): Promise<SerializedProjectPayload> {
    this.layout();
    const mediaMeta = [];
    for (const m of this.S.media) {
      let dataUrl: string | undefined;
      if (embedMedia && !m.missing && m.file && m.file.size <= 10 * 1024 * 1024) {
        try {
          dataUrl = await blobToDataUrl(m.file);
        } catch {
          // ignore
        }
      }
      mediaMeta.push({
        id: m.id,
        name: m.name,
        kind: m.kind,
        dur: isFinite(m.dur) ? m.dur : 5,
        w: m.w,
        h: m.h,
        size: m.file ? m.file.size : 0,
        type: m.file ? m.file.type : "",
        container: m.container,
        codec: m.codec,
        audioCodec: m.audioCodec,
        dataUrl,
      });
    }
    return {
      version: 2,
      id: this.S.projectId,
      name: this.S.projectName || "Meu Projeto FreeCutFast",
      updatedAt: Date.now(),
      aspect: this.S.aspect,
      fit: this.S.fit,
      pxs: this.S.pxs,
      snap: this.S.snap,
      sil: { ...this.S.sil },
      beat: this.S.beat,
      tracks: JSON.parse(JSON.stringify(this.S.tracks)),
      markers: JSON.parse(JSON.stringify(this.S.markers)),
      range: this.S.range ? { ...this.S.range } : null,
      clips: JSON.parse(JSON.stringify(this.S.clips)),
      texts: JSON.parse(JSON.stringify(this.S.texts)),
      cap: JSON.parse(JSON.stringify(this.S.cap)),
      exp: JSON.parse(JSON.stringify(this.S.exp)),
      mediaMeta,
    };
  }

  async saveCurrentProject(customName?: string): Promise<boolean> {
    if (customName && customName.trim()) {
      this.S.projectName = customName.trim();
    }
    try {
      const payload = await this.serializeProject(false);
      await saveProjectToDB(payload, this.S.media, this.S.total);
      this.S.lastSavedAt = payload.updatedAt;
      this.S.dirty = false;
      this.toast(`Projeto "${this.S.projectName}" salvo no navegador!`);
      this.notify();
      return true;
    } catch (e) {
      console.error(e);
      this.toast("Não foi possível salvar no armazenamento local (espaço insuficiente ou bloqueado). Use baixar arquivo .freecut.");
      return false;
    }
  }

  async saveProjectAsNew(newName: string): Promise<boolean> {
    this.S.projectId = "proj_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5);
    this.S.projectName = newName.trim() || "Cópia do Projeto";
    return this.saveCurrentProject();
  }

  async downloadProjectFile(customName?: string): Promise<void> {
    if (customName && customName.trim()) this.S.projectName = customName.trim();
    const payload = await this.serializeProject(true);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = safeName(this.S.projectName) + ".freecut.json";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.toast(`Arquivo "${a.download}" baixado!`);
  }

  async getSavedProjectsList() {
    return listSavedProjects();
  }

  async deleteSavedProject(id: string): Promise<void> {
    await deleteProjectFromDB(id);
  }

  async openProjectFromDB(projectId: string): Promise<boolean> {
    const res = await loadProjectFromDB(projectId);
    if (!res) {
      this.toast("Projeto não encontrado.");
      return false;
    }
    return this.hydrateProject(res.payload, res.blobs);
  }

  async importProjectFile(file: File): Promise<boolean> {
    try {
      const text = await file.text();
      const payload = JSON.parse(text) as SerializedProjectPayload;
      if (!payload || !Array.isArray(payload.clips) || !Array.isArray(payload.mediaMeta)) {
        this.toast("Arquivo de projeto inválido.");
        return false;
      }
      const blobs = new Map<string, Blob>();
      for (const meta of payload.mediaMeta) {
        if (meta.dataUrl) {
          blobs.set(meta.id, dataUrlToBlob(meta.dataUrl));
        }
      }
      return this.hydrateProject(payload, blobs);
    } catch {
      this.toast("Não consegui ler este arquivo de projeto.");
      return false;
    }
  }

  async hydrateProject(payload: SerializedProjectPayload, blobs: Map<string, Blob>): Promise<boolean> {
    this.pause();
    for (const id of [...this.RT.keys()]) this.disposeRT(id);
    for (const m of this.S.media) {
      if (m.url) URL.revokeObjectURL(m.url);
    }
    this.audioInit();

    const restoredMedia: MediaItem[] = [];
    const missing: SerializedProjectPayload["mediaMeta"] = [];

    for (const meta of payload.mediaMeta) {
      const blob = blobs.get(meta.id);
      if (blob) {
        const item = await this.decodeFileToMediaItem(blob, meta.id, meta.name);
        if (item) {
          if (meta.container) item.container = meta.container;
          if (meta.codec) item.codec = meta.codec;
          if (meta.audioCodec) item.audioCodec = meta.audioCodec;
          restoredMedia.push(item);
          this.analyze(item);
          continue;
        }
      }
      missing.push(meta);
      restoredMedia.push({
        id: meta.id,
        name: meta.name,
        url: "",
        kind: meta.kind,
        dur: meta.dur,
        w: meta.w,
        h: meta.h,
        file: new Blob([]),
        container: meta.container,
        codec: meta.codec,
        audioCodec: meta.audioCodec,
        missing: true,
      });
    }

    this.S.projectId = payload.id || "proj_" + Date.now().toString(36);
    this.S.projectName = payload.name || "Projeto Carregado";
    this.S.lastSavedAt = payload.updatedAt || null;
    this.S.dirty = false;
    this.S.aspect = payload.aspect || "16:9";
    this.S.fit = payload.fit || "contain";
    this.S.pxs = payload.pxs || 50;
    this.S.snap = payload.snap ?? true;
    this.S.sil = payload.sil || { min: 0.5, pad: 0.1 };
    this.S.beat = payload.beat ?? 5;
    this.S.tracks = payload.tracks?.length ? payload.tracks : TRACKS0.map((t) => ({ ...t }));
    this.S.markers = payload.markers || [];
    this.S.range = payload.range || null;
    this.S.media = restoredMedia;
    this.S.clips = (payload.clips || []).map((c) => ({ ...c, sharp: c.sharp ?? 0 }));
    this.S.texts = (payload.texts || []).map((t) => ({ ...createDefaultTextOverlay(), ...t }));
    this.S.cap = { ...createDefaultCap(), ...(payload.cap || {}) };
    this.S.exp = { ...this.S.exp, ...(payload.exp || {}), codec: payload.exp?.codec || "h264" };
    this.S.sel = null;
    this.S.msel = [];
    this.hist = { u: [], r: [] };
    this.applySize();
    this.layout();
    this.S.t = 0;
    this.syncMedia();

    if (missing.length) {
      this.S.missingMediaPrompt = { payload, missing };
      this.toast(`Projeto aberto! Faltam ${missing.length} arquivo(s) de mídia para reconectar.`);
    } else {
      this.S.missingMediaPrompt = null;
      this.toast(`Projeto "${this.S.projectName}" aberto com sucesso!`);
    }
    this.notify();
    return true;
  }

  async relinkMissingFiles(files: FileList | File[]): Promise<void> {
    const fileArr = [...files];
    let linked = 0;
    for (const m of this.S.media) {
      if (!m.missing) continue;
      const match = fileArr.find((f) => f.name === m.name) || fileArr.find((f) => f.size === m.file.size);
      if (match) {
        const decoded = await this.decodeFileToMediaItem(match, m.id, m.name);
        if (decoded) {
          Object.assign(m, decoded, { missing: false });
          this.analyze(m);
          linked++;
        }
      }
    }
    const stillMissing = this.S.media.filter((m) => m.missing);
    if (!stillMissing.length) {
      this.S.missingMediaPrompt = null;
    } else if (this.S.missingMediaPrompt) {
      this.S.missingMediaPrompt = {
        ...this.S.missingMediaPrompt,
        missing: this.S.missingMediaPrompt.missing.filter((mm) => stillMissing.some((sm) => sm.id === mm.id)),
      };
    }
    this.syncMedia();
    this.notify();
    this.toast(linked ? `${linked} arquivo(s) reconectado(s)!` : "Nenhum dos arquivos escolhidos corresponde aos nomes faltantes.");
  }

  newBlankProject(): void {
    this.pause();
    for (const id of [...this.RT.keys()]) this.disposeRT(id);
    for (const m of this.S.media) if (m.url) URL.revokeObjectURL(m.url);
    this.S.projectId = "proj_" + Date.now().toString(36);
    this.S.projectName = "Novo Projeto";
    this.S.lastSavedAt = null;
    this.S.dirty = false;
    this.S.media = [];
    this.S.clips = [];
    this.S.texts = [];
    this.S.markers = [];
    this.S.range = null;
    this.S.sel = null;
    this.S.msel = [];
    this.S.t = 0;
    this.S.total = 0;
    this.hist = { u: [], r: [] };
    this.notify();
    this.toast("Novo projeto em branco iniciado.");
  }

  /* ---------- zoom, marcações e shorts ---------- */
  setZoom(np: number): void {
    this.S.pxs = clamp(np, PXS_MIN, PXS_MAX);
    this.notify();
  }

  markIn(t: number): void {
    this.layout();
    const b = this.S.range && this.S.range.b > t + 0.2 ? this.S.range.b : this.S.total;
    if (b - t < 0.2) {
      this.toast("Marque a entrada antes do fim do projeto.");
      return;
    }
    this.S.range = { a: t, b };
    this.notify();
    this.toast("Entrada do trecho em " + fmt(t) + ". Use O para marcar a saída.");
  }

  markOut(t: number): void {
    const a = this.S.range && this.S.range.a < t - 0.2 ? this.S.range.a : 0;
    if (t - a < 0.2) {
      this.toast("Marque a saída depois da entrada.");
      return;
    }
    this.S.range = { a, b: t };
    this.notify();
    this.toast("Trecho de " + fmt(a) + " a " + fmt(t) + " (" + fmt(t - a) + ").");
  }

  /* ---------- legendas automáticas ---------- */
  capY(pos: string): number {
    if (pos === "alto" || pos === "top-left" || pos === "top-center" || pos === "top-right") return 0.16;
    if (pos === "meio" || pos === "mid-left" || pos === "mid-center" || pos === "mid-right") return 0.5;
    const vert = this.cv ? this.cv.width < this.cv.height : false;
    return vert ? 0.76 : 0.85;
  }

  capX(pos: string): number {
    if (pos.endsWith("-left")) return 0.14;
    if (pos.endsWith("-right")) return 0.86;
    return 0.5;
  }

  applyCapStyle(t: TextOverlay, includePos = true): void {
    this.checkpoint();
    for (const x of this.S.texts) {
      if (x.tr === "CC") {
        x.font = t.font;
        x.weight = t.weight;
        x.size = t.size;
        x.maxWidth = t.maxWidth;
        x.align = t.align;
        x.letterSpacing = t.letterSpacing;
        x.lineHeight = t.lineHeight;
        x.color = t.color;
        x.color2 = t.color2;
        x.style = t.style;
        x.strokeColor = t.strokeColor;
        x.strokeWidth = t.strokeWidth;
        x.shadowColor = t.shadowColor;
        x.shadowBlur = t.shadowBlur;
        x.bgColor = t.bgColor;
        x.bgOpacity = t.bgOpacity;
        x.bgRadius = t.bgRadius;
        x.bgPad = t.bgPad;
        x.glowColor = t.glowColor;
        x.glowSize = t.glowSize;
        x.anim = t.anim;
        x.animDur = t.animDur;
        x.opacity = t.opacity;
        x.rot = t.rot;
        x.textCase = t.textCase;
        if (includePos) {
          x.x = t.x;
          x.y = t.y;
        }
      }
    }
    this.toast("Estilo" + (includePos ? " e posição" : "") + " aplicados a todas as legendas!");
    this.notify();
  }

  applyPositionToAllCaptions(xPos: number, yPos: number): void {
    this.checkpoint();
    for (const x of this.S.texts) {
      if (x.tr === "CC") {
        x.x = xPos;
        x.y = yPos;
      }
    }
    this.toast("Posição aplicada a todas as legendas.");
    this.notify();
  }

  parseSub(text: string): Array<{ start: number; end: number; text: string }> {
    const parseTime = (str: string) => {
      const m = /(?:(\d+):)?(\d+):(\d+)[.,](\d+)/.exec(str);
      if (!m) return null;
      return +(m[1] || 0) * 3600 + +m[2] * 60 + +m[3] + +("0." + m[4]);
    };
    const out: Array<{ start: number; end: number; text: string }> = [];
    for (const blk of text.replace(/\r/g, "").split(/\n{2,}/)) {
      const lines = blk.split("\n").filter((l) => l.trim() !== ""),
        i = lines.findIndex((l) => l.includes("-->"));
      if (i < 0) continue;
      const [a, b] = lines[i].split("-->"),
        t0 = parseTime(a),
        t1 = parseTime(b);
      if (t0 == null || t1 == null || t1 <= t0) continue;
      const txt = lines
        .slice(i + 1)
        .join(" ")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (txt) out.push({ start: t0, end: t1, text: txt });
    }
    return out;
  }

  async decodeMedia(m: MediaItem): Promise<AudioBuffer> {
    if (m._ab) return m._ab;
    this.audioInit();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = this.AC || new AudioCtx();
    m._ab = await ctx.decodeAudioData(await m.file.arrayBuffer());
    return m._ab;
  }

  async detectSpeechSrc(c: Clip): Promise<Array<{ a: number; b: number }>> {
    const m = this.mediaOf(c);
    if (!m) return [{ a: c.a, b: c.b }];
    const ab = await this.decodeMedia(m),
      sr = ab.sampleRate;
    let d = ab.getChannelData(0);
    if (ab.numberOfChannels > 1) {
      let bestE = -1;
      for (let ch = 0; ch < ab.numberOfChannels; ch++) {
        const chData = ab.getChannelData(ch);
        let e = 0;
        const step = Math.max(1, Math.floor(chData.length / 4000));
        for (let k = 0; k < chData.length; k += step) e += chData[k] * chData[k];
        if (e > bestE) {
          bestE = e;
          d = chData;
        }
      }
    }
    const i0 = Math.max(0, Math.floor(c.a * sr)),
      i1 = Math.min(d.length, Math.floor(c.b * sr)),
      win = Math.round(sr * 0.02),
      n = Math.floor((i1 - i0) / win);
    if (n < 5) return [{ a: c.a, b: c.b }];
    const db = new Float32Array(n);
    for (let w = 0; w < n; w++) {
      let sum = 0;
      const o = i0 + w * win;
      for (let i = 0; i < win; i++) {
        const v = d[o + i];
        sum += v * v;
      }
      db[w] = 10 * Math.log10(sum / win + 1e-12);
    }
    const sorted = Array.from(db).sort((x, y) => x - y),
      lo = sorted[Math.floor(n * 0.1)],
      hi = sorted[Math.floor(n * 0.95)];
    const thr = lo + Math.max(8, 0.3 * (hi - lo));
    let segs: Array<{ a: number; b: number }> = [],
      cur: { a: number; b: number } | null = null;
    for (let w = 0; w < n; w++) {
      if (db[w] > thr) {
        if (!cur) cur = { a: w, b: w + 1 };
        else cur.b = w + 1;
      } else if (cur && w - cur.b >= 13) {
        segs.push(cur);
        cur = null;
      }
    }
    if (cur) segs.push(cur);
    segs = segs.filter((q) => (q.b - q.a) * 0.02 >= 0.15);
    if (!segs.length) return [{ a: c.a, b: c.b }];
    return segs.map((q) => ({ a: c.a + (q.a * win) / sr, b: c.a + (q.b * win) / sr }));
  }

  async detectSpeech(c: Clip): Promise<Array<{ start: number; end: number }>> {
    const sg = await this.detectSpeechSrc(c);
    return sg.map((q) => ({ start: c.s + (q.a - c.a) / c.spd, end: c.s + (q.b - c.a) / c.spd }));
  }

  private normalizeToken(w: string): string {
    return w
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  }

  alignWords(
    words: string[],
    segs: Array<{ start: number; end: number }>,
    keywords: string[] = []
  ): CaptionWord[] {
    const kwSet = new Set(keywords.map((k) => this.normalizeToken(k)).filter(Boolean));
    const wt = words.map((w) => w.length + 1),
      W = wt.reduce((a, b) => a + b, 0),
      D = segs.reduce((a, q) => a + (q.end - q.start), 0);
    const pos = (p: number) => {
      let r = p;
      for (let i = 0; i < segs.length; i++) {
        const L = segs[i].end - segs[i].start;
        if (r <= L + 1e-9 || i === segs.length - 1) return { t: segs[i].start + Math.min(r, L), i };
        r -= L;
      }
      return { t: segs[segs.length - 1].end, i: segs.length - 1 };
    };
    const out: CaptionWord[] = [];
    let cum = 0;
    for (let k = 0; k < words.length; k++) {
      const a = pos((cum / W) * D),
        b = pos(((cum + wt[k]) / W) * D);
      const token = this.normalizeToken(words[k]);
      out.push({
        text: words[k],
        start: a.t,
        end: b.i === a.i ? b.t : segs[a.i].end,
        emphasis: token.length >= 2 && kwSet.has(token),
      });
      cum += wt[k];
    }
    return out;
  }

  chunkWords(ws: CaptionWord[], N: number, maxc: number) {
    const chunks: Array<{ start: number; end: number; text: string; words: CaptionWord[] }> = [];
    let cur: CaptionWord[] = [];
    const flush = () => {
      if (cur.length) {
        chunks.push({
          start: cur[0].start,
          end: cur[cur.length - 1].end,
          text: cur.map((x) => x.text).join(" "),
          words: cur.map((x) => ({ ...x })),
        });
        cur = [];
      }
    };
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i];
      if (cur.length && (cur.length >= N || (cur.map((x) => x.text).join(" ") + " " + w.text).length > maxc || w.start - cur[cur.length - 1].end > 0.6))
        flush();
      cur.push(w);
      if (/[.?!…]$/.test(w.text) && N > 2) flush();
    }
    flush();
    return chunks;
  }

  splitSeg(seg: { start: number; end: number; text: string }, N: number, maxc: number, keywords: string[] = []) {
    const kwSet = new Set(keywords.map((k) => this.normalizeToken(k)).filter(Boolean));
    const words = seg.text.split(/\s+/).filter(Boolean);
    const wt = words.map((w) => w.length + 1),
      W = wt.reduce((a, b) => a + b, 0),
      dur = seg.end - seg.start,
      ws: CaptionWord[] = [];
    let cum = 0;
    for (let i = 0; i < words.length; i++) {
      const token = this.normalizeToken(words[i]);
      ws.push({
        text: words[i],
        start: seg.start + (cum / W) * dur,
        end: seg.start + ((cum + wt[i]) / W) * dur,
        emphasis: token.length >= 2 && kwSet.has(token),
      });
      cum += wt[i];
    }
    if (N >= 99 && seg.text.length <= maxc) {
      return [{ start: seg.start, end: seg.end, text: seg.text, words: ws }];
    }
    return this.chunkWords(ws, N, maxc);
  }

  ensureCaptionWords(t: TextOverlay): CaptionWord[] {
    const tokens = String(t.text || "").trim().split(/\s+/).filter(Boolean);
    if (t.words && t.words.length === tokens.length) {
      return t.words.map((w, idx) => ({ ...w, text: tokens[idx] }));
    }
    const dur = Math.max(0.2, t.end - t.start);
    const step = tokens.length ? dur / tokens.length : dur;
    const kwSet = new Set((this.S.cap.keywords || []).map((k) => this.normalizeToken(k)).filter(Boolean));
    return tokens.map((word, idx) => {
      const prev = t.words?.[idx];
      return {
        text: word,
        start: t.start + idx * step,
        end: t.start + (idx + 1) * step,
        emphasis: prev?.emphasis ?? kwSet.has(this.normalizeToken(word)),
      };
    });
  }

  toggleCaptionWordEmphasis(textId: string, wordIdx: number): void {
    const t = this.S.texts.find((x) => x.id === textId);
    if (!t) return;
    this.checkpoint();
    const words = this.ensureCaptionWords(t);
    if (words[wordIdx]) {
      words[wordIdx].emphasis = !words[wordIdx].emphasis;
      t.words = words;
      this.notify();
    }
  }

  private encodeWavChunkBase64(
    ab: AudioBuffer,
    startSec: number,
    endSec: number
  ): { silent: boolean; base64: string } {
    const targetSr = 16000;
    const sr = ab.sampleRate;
    const i0 = Math.max(0, Math.floor(startSec * sr));
    const i1 = Math.min(ab.length, Math.ceil(endSec * sr));
    const srcLen = i1 - i0;
    if (srcLen <= 0) return { silent: true, base64: "" };

    const outLen = Math.max(1, Math.round((srcLen / sr) * targetSr));
    const numCh = Math.max(1, ab.numberOfChannels);
    const channels: Float32Array[] = [];
    for (let ch = 0; ch < numCh; ch++) channels.push(ab.getChannelData(ch));

    // Pick channel with highest RMS energy to avoid stereo phase cancellation or silent-channel halving
    let bestCh = 0;
    if (numCh > 1) {
      let bestEnergy = -1;
      const stride = Math.max(1, Math.floor(srcLen / 4000));
      for (let ch = 0; ch < numCh; ch++) {
        const d = channels[ch];
        let e = 0;
        for (let i = i0; i < i1; i += stride) {
          const v = d[i];
          e += v * v;
        }
        if (e > bestEnergy) {
          bestEnergy = e;
          bestCh = ch;
        }
      }
    }

    const monoFloat = new Float32Array(outLen);
    const step = sr / targetSr;
    const dBest = channels[bestCh];
    let peak = 0;
    let sumSq = 0;

    for (let i = 0; i < outLen; i++) {
      const srcPos = i0 + i * step;
      const idx = Math.floor(srcPos);
      const frac = srcPos - idx;
      const idx2 = Math.min(ab.length - 1, idx + 1);
      const sample = dBest[idx] * (1 - frac) + dBest[idx2] * frac;
      monoFloat[i] = sample;
      sumSq += sample * sample;
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
    }

    if (peak < 0.00025) return { silent: true, base64: "" };

    // RMS-based gain normalization with soft limiter so quiet speech stays loud even with transient peaks
    const rms = Math.sqrt(sumSq / outLen);
    const rmsGain = rms > 0.0002 ? 0.18 / rms : 1;
    const peakGain = peak > 0 ? 0.92 / peak : 1;
    const gain = Math.min(40, Math.max(peakGain, rmsGain));
    const pcm = new Int16Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const amplified = monoFloat[i] * gain;
      const soft = Math.abs(amplified) > 0.85 ? Math.tanh(amplified) : amplified;
      const clamped = Math.max(-1, Math.min(1, soft));
      pcm[i] = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    }

    const dataBytes = pcm.byteLength;
    const buf = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buf);
    const writeStr = (off: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, targetSr, true);
    view.setUint32(28, targetSr * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, dataBytes, true);

    new Uint8Array(buf, 44).set(new Uint8Array(pcm.buffer));

    const bytes = new Uint8Array(buf);
    let binary = "";
    const sliceSize = 8192;
    for (let i = 0; i < bytes.length; i += sliceSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + sliceSize));
    }
    return { silent: false, base64: btoa(binary) };
  }

  async recognize(
    c: Clip,
    lang: string,
    onStatus: (s: string) => void,
    ctl: { cancel: boolean },
    options?: { autoPunctuate?: boolean; identifyWords?: boolean }
  ): Promise<{ text: string; keywords: string[]; reason?: string }> {
    const m = this.mediaOf(c);
    if (!m) throw new Error("Clipe sem arquivo de mídia.");
    if (ctl.cancel) throw new Error("cancel");

    onStatus("Extraindo áudio do clipe…");
    let ab: AudioBuffer;
    try {
      ab = await this.decodeMedia(m);
    } catch {
      throw new Error("Não há faixa de áudio legível neste clipe.");
    }

    const start = Math.max(0, c.a);
    const end = Math.min(ab.duration, c.b);
    if (end - start < 0.15) throw new Error("O trecho selecionado é curto demais.");

    // Prefer padded active speech intervals so silent intros don't confuse transcription
    let rawIntervals: Array<[number, number]> = [];
    try {
      const detected = await this.detectSpeechSrc(c);
      for (const seg of detected) {
        const sa = Math.max(start, seg.a - 0.35);
        const sb = Math.min(end, seg.b + 0.35);
        if (sb - sa < 0.2) continue;
        const last = rawIntervals[rawIntervals.length - 1];
        if (last && sa - last[1] <= 2.5 && sb - last[0] <= 45) {
          last[1] = Math.max(last[1], sb);
        } else {
          rawIntervals.push([sa, sb]);
        }
      }
    } catch {
      rawIntervals = [];
    }

    if (!rawIntervals.length) {
      rawIntervals = [[start, end]];
    }

    const CHUNK_SEC = 45;
    const ranges: Array<[number, number]> = [];
    for (const [ia, ib] of rawIntervals) {
      for (let t = ia; t < ib; t += CHUNK_SEC) {
        ranges.push([t, Math.min(ib, t + CHUNK_SEC)]);
      }
    }

    const transcripts: string[] = [];
    const keywordsSet = new Set<string>();
    let hasAudibleAudio = false;
    let lastReason = "";
    const autoPunctuate = options?.autoPunctuate ?? this.S.cap.autoPunctuate;
    const identifyWords = options?.identifyWords ?? this.S.cap.highlightKeywords;

    for (let idx = 0; idx < ranges.length; idx++) {
      if (ctl.cancel) throw new Error("cancel");
      const [a, b] = ranges[idx];
      const wav = this.encodeWavChunkBase64(ab, a, b);
      if (wav.silent) continue;
      hasAudibleAudio = true;

      onStatus(
        ranges.length > 1
          ? `Reconhecendo fala e pontuando (${idx + 1}/${ranges.length})…`
          : "Reconhecendo fala, pontuando e identificando palavras…"
      );

      const abort = new AbortController();
      const cancelWatch = window.setInterval(() => {
        if (ctl.cancel) abort.abort();
      }, 150);

      try {
        const res = await fetch("/api/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64: wav.base64,
            mimeType: "audio/wav",
            lang,
            autoPunctuate,
            identifyWords,
          }),
          signal: abort.signal,
        });
        const data = (await res.json().catch(() => ({}))) as {
          text?: string;
          keywords?: string[];
          reason?: string;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || `Falha no servidor (${res.status}).`);
        }
        if (data.text && data.text.trim()) {
          transcripts.push(data.text.trim());
        } else if (data.reason) {
          lastReason = data.reason;
        }
        if (Array.isArray(data.keywords)) {
          for (const kw of data.keywords) {
            if (typeof kw === "string" && kw.trim()) keywordsSet.add(kw.trim());
          }
        }
      } catch (err: unknown) {
        if (ctl.cancel || (err instanceof DOMException && err.name === "AbortError")) {
          throw new Error("cancel");
        }
        throw err instanceof Error ? err : new Error("Falha ao comunicar com o reconhecimento de fala.");
      } finally {
        clearInterval(cancelWatch);
      }
    }

    if (!hasAudibleAudio) {
      throw new Error("O áudio deste clipe está em silêncio.");
    }
    return {
      text: transcripts.join(" ").replace(/\s+/g, " ").trim(),
      keywords: Array.from(keywordsSet),
      reason: lastReason || undefined,
    };
  }

  async smartFormatScript(
    text: string,
    lang: string,
    autoPunctuate = true,
    identifyWords = true
  ): Promise<{ text: string; keywords: string[] }> {
    const res = await fetch("/api/smart-text", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang, autoPunctuate, identifyWords }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      text?: string;
      keywords?: string[];
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || `Erro ao analisar texto (${res.status}).`);
    }
    return {
      text: (data.text || text).trim(),
      keywords: Array.isArray(data.keywords) ? data.keywords : [],
    };
  }

  capsAsSrt(): string {
    const srtTime = (t: number) => {
      t = Math.max(0, t);
      const h_ = Math.floor(t / 3600),
        m = Math.floor((t % 3600) / 60),
        sec = Math.floor(t % 60),
        ms = Math.round((t - Math.floor(t)) * 1000);
      const p = (n: number, l: number) => String(n).padStart(l, "0");
      return p(h_, 2) + ":" + p(m, 2) + ":" + p(sec, 2) + "," + p(Math.min(ms, 999), 3);
    };
    return this.S.texts
      .filter((t) => t.tr === "CC")
      .sort((a, b) => a.start - b.start)
      .map((t, i) => i + 1 + "\n" + srtTime(t.start) + " --> " + srtTime(t.end) + "\n" + t.text + "\n")
      .join("\n");
  }

  /* ---------- silêncios, batidas, congelar quadro ---------- */
  async cutSilence(c: Clip, minSil: number, pad: number): Promise<void> {
    const raw = await this.detectSpeechSrc(c),
      segs: Array<{ a: number; b: number }> = [];
    for (const q of raw) {
      const a = Math.max(c.a, q.a - pad),
        b = Math.min(c.b, q.b + pad),
        last = segs[segs.length - 1];
      if (last && a - last.b < minSil) last.b = Math.max(last.b, b);
      else segs.push({ a, b });
    }
    const kept = segs.reduce((x, q) => x + (q.b - q.a), 0),
      removed = c.b - c.a - kept;
    if (removed < 0.3) {
      this.toast("Não achei silêncios longos para cortar. Diminua o tempo mínimo.");
      return;
    }
    this.checkpoint();
    const eq = (x: number, y: number) => Math.abs(x - y) < 1e-3;
    const group = this.S.clips.filter((x) => x.mid === c.mid && eq(x.s, c.s) && eq(x.a, c.a) && eq(x.b, c.b) && x.spd === c.spd);
    const oldEnd = this.clipEnd(c),
      oldS = c.s,
      cut = removed / c.spd,
      newSel: string[] = [];
    for (const g of group) {
      for (const x of this.S.clips) if (!group.includes(x) && x.tr === g.tr && x.s >= oldEnd - 1e-6) x.s -= cut;
      let pos = oldS;
      segs.forEach((q, i) => {
        const n = this.cloneClip(g);
        n.id = nid();
        n.a = q.a;
        n.b = q.b;
        n.s = pos;
        n.kf = [];
        if (i > 0) n.fi = 0;
        if (i < segs.length - 1) n.fo = 0;
        this.S.clips.push(n);
        pos += (q.b - q.a) / g.spd;
        if (g === c) newSel.push(n.id);
      });
    }
    this.S.clips = this.S.clips.filter((x) => !group.includes(x));
    for (const g of group) this.disposeRT(g.id);
    this.S.t = clamp(this.S.t, 0, Math.max(0, oldS));
    this.layout();
    this.setSel(newSel);
    this.toast("Cortei " + durTxt(cut) + " de silêncio. O clipe virou " + segs.length + " parte(s).");
  }

  async markBeats(c: Clip, sens: number): Promise<number> {
    const m = this.mediaOf(c);
    if (!m) return 0;
    const ab = await this.decodeMedia(m),
      sr = ab.sampleRate,
      d = ab.getChannelData(0);
    const i0 = Math.max(0, Math.floor(c.a * sr)),
      i1 = Math.min(d.length, Math.floor(c.b * sr)),
      hop = Math.round(sr * 0.01),
      n = Math.floor((i1 - i0) / hop);
    if (n < 30) return 0;
    const al = 1 - Math.exp((-2 * Math.PI * 180) / sr),
      env = new Float32Array(n);
    let y = 0;
    for (let k = 0; k < n; k++) {
      let sum = 0;
      const o = i0 + k * hop;
      for (let i = 0; i < hop; i++) {
        y += al * (d[o + i] - y);
        sum += y * y;
      }
      env[k] = Math.sqrt(sum / hop);
    }
    const on = new Float32Array(n),
      ps = new Float64Array(n + 1);
    for (let k = 1; k < n; k++) on[k] = Math.max(0, env[k] - env[k - 1]);
    for (let k = 0; k < n; k++) ps[k + 1] = ps[k] + on[k];
    const mul = 2.4 - 0.15 * sens,
      beats: number[] = [];
    let last = -1e9;
    for (let k = 2; k < n - 2; k++) {
      const a = Math.max(0, k - 60),
        b = Math.min(n, k + 60),
        mean = (ps[b] - ps[a]) / (b - a);
      if (on[k] <= mul * mean + 1e-5) continue;
      let top = true;
      for (let j = Math.max(1, k - 8); j <= Math.min(n - 1, k + 8); j++) {
        if (on[j] > on[k]) {
          top = false;
          break;
        }
      }
      if (top && k - last >= 25) {
        beats.push(k);
        last = k;
      }
    }
    this.checkpoint();
    let added = 0;
    for (const k of beats) {
      const t = c.s + (k * hop) / sr / c.spd;
      if (!this.S.markers.some((mk) => Math.abs(mk.t - t) < 0.05)) {
        this.S.markers.push({ t });
        added++;
      }
    }
    this.S.markers.sort((a, b) => a.t - b.t);
    this.notify();
    return added;
  }

  async freezeFrame(): Promise<void> {
    if (this.S.exporting) return;
    let c = this.selClip();
    if (!c || c.ao || this.clipKind(c) !== "video" || !this.isActive(c, this.S.t)) {
      c =
        this.S.clips
          .filter((x) => !x.ao && this.clipKind(x) === "video" && this.isActive(x, this.S.t))
          .sort((a, b) => b.s - a.s)[0] || null;
    }
    if (!c) {
      this.toast("Posicione o cursor sobre um clipe de vídeo para congelar o quadro.");
      return;
    }
    this.pause();
    const r = this.rt(c);
    if (!r || r.img) return;
    const el = r.el as HTMLVideoElement;
    await this.waitSeek(el, c.a + (this.S.t - c.s) * c.spd);
    const fc = document.createElement("canvas");
    fc.width = el.videoWidth;
    fc.height = el.videoHeight;
    fc.getContext("2d")!.drawImage(el, 0, 0);
    const blob = await new Promise<Blob | null>((res) => fc.toBlob(res, "image/png"));
    if (!blob) {
      this.toast("Não consegui capturar o quadro.");
      return;
    }
    const url = URL.createObjectURL(blob),
      img = new Image();
    img.src = url;
    if (
      !(await img.decode().then(
        () => true,
        () => false
      ))
    ) {
      this.toast("Não consegui criar a imagem do quadro.");
      return;
    }
    const m: MediaItem = {
      id: nid(),
      name: "Quadro congelado " + fmt(this.S.t),
      url,
      kind: "image",
      img,
      dur: Infinity,
      w: fc.width,
      h: fc.height,
      file: blob,
    };
    this.S.media.push(m);
    this.checkpoint();
    const local = this.S.t - c.s,
      dur = 2;
    let at: number;
    if (local < 0.1) at = c.s;
    else if (this.clipLen(c) - local < 0.1) at = this.clipEnd(c);
    else {
      const src = c.a + local * c.spd,
        c2 = this.cloneClip(c);
      c2.id = nid();
      c2.s = this.S.t;
      c2.a = src;
      c.b = src;
      c2.fi = 0;
      c.fo = 0;
      c2.kf = c.kf.map((k) => ({ ...k, t: k.t - local }));
      this.S.clips.push(c2);
      at = this.S.t;
    }
    const f = this.newClip(m, c.tr, at);
    f.b = dur;
    Object.assign(f, {
      fx: c.fx,
      br: c.br,
      ct: c.ct,
      sa: c.sa,
      hue: c.hue,
      blur: c.blur,
      sharp: c.sharp,
      vig: c.vig,
      temp: c.temp,
      tint: c.tint,
      flip: c.flip,
      x: c.x,
      y: c.y,
      sc: c.sc,
      rot: c.rot,
      op: c.op,
      blend: c.blend,
      mask: c.mask,
      msz: c.msz,
    });
    for (const x of this.S.clips) if (x.tr === c.tr && x.s >= at - 1e-6) x.s += dur;
    this.S.clips.push(f);
    this.S.sel = { type: "clip", id: f.id };
    this.S.msel = [f.id];
    this.relayout();
    this.toast("Quadro congelado por " + dur + " s. Arraste a ponta do clipe para mudar a duração.");
  }

  /* ---------- exportação ---------- */
  private CAL_KEY = "cr_ms_mp_layer";
  getCal(): number | null {
    try {
      const v = parseFloat(localStorage.getItem(this.CAL_KEY) || "");
      return v > 0 ? v : null;
    } catch {
      return null;
    }
  }
  layerLoad(): number {
    this.layout();
    const n = 40;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * this.S.total;
      let l = 0;
      for (const c of this.S.clips) {
        if (c.ao || this.clipKind(c) === "audio" || !this.isActive(c, t)) continue;
        l += 1;
        if (c.ck.on) l += 1;
        if ((c.sharp || 0) > 0) l += 0.6;
        if (c.temp || c.tint || c.mos || c.gl || c.vig || c.grain) l += 0.5;
      }
      sum += Math.max(l, 0.5);
    }
    return sum / n;
  }
  expRange(): { a: number; b: number } {
    this.layout();
    if (this.S.range && this.S.exp.useRange) {
      const a = clamp(this.S.range.a, 0, this.S.total),
        b = clamp(this.S.range.b, 0, this.S.total);
      if (b - a >= 0.2) return { a, b };
    }
    return { a: 0, b: this.S.total };
  }
  estimate(): { secs: number; rt: boolean; cal?: boolean } {
    const E = this.S.exp,
      R = this.expRange(),
      D = R.b - R.a;
    const canFast = Boolean(this.pickMime("fast", E.res));
    if (!canFast) return { secs: D + 2, rt: true };
    const d = this.dims(E.res),
      mp = (d[0] * d[1]) / 1e6,
      k = this.getCal() || 12,
      frames = D * E.fps;
    const needsTranscode = E.fmt !== "fast" && !(E.fmt === "mp4" && E.codec === "h264");
    const extra = needsTranscode ? Math.max(2, D * 0.25) : 0;
    return { secs: (frames * (3 + k * mp * this.layerLoad())) / 1000 + 1 + D * 0.08 + extra, rt: false, cal: !!this.getCal() };
  }
  private updateEta(): void {
    if (!this.S.expT0) return;
    const a = this.S.expA || 0,
      b = this.S.expB != null ? this.S.expB : this.S.total,
      el = (performance.now() - this.S.expT0) / 1000,
      p = b > a ? (this.S.t - a) / (b - a) : 0;
    let txt: string;
    if (this.S.expMode === "rt") txt = "Faltam ≈ " + durTxt(Math.max(0, b - this.S.t)) + " · grava em tempo real";
    else if (p > 0.02 && el > 1) txt = "Faltam ≈ " + durTxt((el * (1 - p)) / p) + " · " + Math.round(((this.S.t - a) * this.S.exp.fps) / el) + " quadros/s";
    else txt = "Começando…";
    if (this.S.expEta !== txt) {
      this.S.expEta = txt;
      this.notify();
    }
  }
  vbitrate(R: number, fps: number, q: string): number {
    const d = this.dims(R),
      f = Q_LIST.find((x) => x[0] === q)?.[2] || 0.11;
    return Math.min(60e6, Math.max(6e5, Math.round(d[0] * d[1] * fps * f)));
  }
  private mimeCandidates(fm: string, hh: number): string[] {
    const avc = hh > 1088 ? "avc1.640033" : "avc1.640028";
    if (fm === "mp4")
      return [
        "video/mp4;codecs=" + avc + ",mp4a.40.2",
        "video/mp4;codecs=avc1.4d0028,mp4a.40.2",
        "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
        "video/mp4;codecs=avc1,mp4a.40.2",
        "video/mp4;codecs=avc1",
        "video/mp4",
      ];
    if (fm === "webm-h264") return ["video/webm;codecs=h264,opus", "video/webm;codecs=avc1,opus"];
    if (fm === "vp9" || fm === "webm") return ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    return ["video/webm;codecs=vp8,opus", "video/webm"];
  }
  pickMime(fm: string, hh: number): string {
    if (fm === "fast") {
      return typeof VideoEncoder !== "undefined" &&
        typeof AudioEncoder !== "undefined" &&
        typeof AudioData !== "undefined" &&
        typeof VideoFrame !== "undefined" &&
        window.Mp4Muxer
        ? "fast"
        : "";
    }
    if (getFormatSpec(fm)) return "server";
    if (typeof MediaRecorder === "undefined") return "";
    return this.mimeCandidates(fm, hh).find((m) => MediaRecorder.isTypeSupported(m)) || "";
  }

  saveBlobToDisk(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    this.toast(`Arquivo "${filename}" salvo nos Downloads!`);
  }

  async captureFrame(): Promise<void> {
    if ((!this.S.clips.length && !this.S.texts.length) || this.S.exporting || !this.cv) return;
    this.pause();
    this.applySize(Math.max(this.S.exp.res, 1080));
    this.draw();
    const blob = await new Promise<Blob | null>((r) => this.cv!.toBlob(r, "image/png"));
    this.applySize();
    this.draw();
    if (!blob) {
      this.toast("Não foi possível capturar o quadro.");
      return;
    }
    this.saveBlobToDisk(blob, safeName(this.S.exp.name) + "-quadro.png");
  }

  private async waitSeek(el: HTMLVideoElement, t: number): Promise<void> {
    if (el.readyState < 1) {
      await new Promise<void>((r) => {
        const f = () => {
          el.removeEventListener("loadedmetadata", f);
          r();
        };
        el.addEventListener("loadedmetadata", f);
        setTimeout(r, 4000);
      });
    }
    t = clamp(t, 0, (el.duration || 1e9) - 0.001);
    if (Math.abs(el.currentTime - t) < 0.0005 && el.readyState >= 2 && !el.seeking) return;
    await new Promise<void>((r) => {
      let done = false;
      const f = () => {
        if (done) return;
        done = true;
        el.removeEventListener("seeked", f);
        r();
      };
      el.addEventListener("seeked", f);
      el.currentTime = t;
      setTimeout(f, 3000);
    });
    if (el.readyState < 2) {
      await new Promise<void>((r) => {
        const f = () => {
          el.removeEventListener("canplay", f);
          r();
        };
        el.addEventListener("canplay", f);
        setTimeout(r, 1500);
      });
    }
  }

  private async seekAll(t: number): Promise<void> {
    this.S.t = t;
    const jobs: Promise<void>[] = [];
    for (const c of this.S.clips) {
      if (c.ao || !this.isActive(c, t) || (this.S.fastIt && this.S.fastIt.has(c.id))) continue;
      const m = this.mediaOf(c);
      if (!m || m.missing) continue;
      const r = this.rt(c);
      if (!r || r.img) continue;
      const el = r.el as HTMLVideoElement;
      el.muted = true;
      jobs.push(this.waitSeek(el, c.a + (t - c.s) * c.spd));
    }
    await Promise.all(jobs);
  }

  private gateBuffer(ab: AudioBuffer, a: number, b: number, gate: number): AudioBuffer {
    const sr = ab.sampleRate,
      i0 = Math.max(0, Math.floor(a * sr)),
      i1 = Math.min(ab.length, Math.floor(b * sr)),
      n = Math.max(1, i1 - i0);
    const out = new AudioBuffer({ length: n, numberOfChannels: ab.numberOfChannels, sampleRate: sr });
    const win = Math.max(1, Math.round(sr * 0.01)),
      nw = Math.ceil(n / win),
      thr = -75 + gate * 0.4,
      gains = new Float32Array(nw + 1);
    const ch0 = ab.getChannelData(0);
    let g = 1,
      hold = -1;
    for (let w = 0; w < nw; w++) {
      let sum = 0,
        cnt = 0;
      const s0 = i0 + w * win,
        s1 = Math.min(i1, s0 + win);
      for (let i = s0; i < s1; i++) {
        sum += ch0[i] * ch0[i];
        cnt++;
      }
      const db = 10 * Math.log10(sum / Math.max(1, cnt) + 1e-12);
      if (db > thr) hold = w + 18;
      const target = w <= hold ? 1 : 0.06;
      g += (target - g) * (target === 1 ? 0.71 : 0.095);
      gains[w] = g;
    }
    gains[nw] = g;
    for (let c = 0; c < ab.numberOfChannels; c++) {
      const src = ab.getChannelData(c),
        dst = out.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const f = i / win,
          k = Math.floor(f),
          u = f - k;
        dst[i] = src[i0 + i] * (gains[k] * (1 - u) + gains[Math.min(nw, k + 1)] * u);
      }
    }
    return out;
  }

  private async renderAudio(total: number): Promise<AudioBuffer | null> {
    const sr = 48000,
      len = Math.max(1, Math.ceil(total * sr)),
      oc = new OfflineAudioContext(2, len, sr);
    const cache = new Map<string, AudioBuffer | null>();
    let any = false;
    const mixBus = oc.createGain();
    mixBus.connect(oc.destination);
    for (const c of this.S.clips) {
      const m = this.mediaOf(c),
        tk = this.trackOf(c.tr);
      if (!m || m.missing || m.kind === "image" || c.mute || (tk && tk.mute)) continue;
      let ab = cache.get(m.id);
      if (ab === undefined) {
        try {
          ab = await oc.decodeAudioData(await m.file.arrayBuffer());
        } catch {
          ab = null;
        }
        cache.set(m.id, ab);
      }
      if (!ab) continue;
      const a = Math.min(c.a, ab.duration),
        b = Math.min(c.b, ab.duration);
      if (b - a < 0.01) continue;
      let buf = ab,
        off = a;
      if (c.gate > 0) {
        buf = this.gateBuffer(ab, a, b, c.gate);
        off = 0;
      }
      const src = oc.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = c.spd;
      const bq = (type: BiquadFilterType, f: number, q?: number) => {
        const n = oc.createBiquadFilter();
        n.type = type;
        n.frequency.value = f;
        if (q) n.Q.value = q;
        return n;
      };
      const hp = bq("highpass", c.hp, 0.7),
        bass = bq("lowshelf", 150),
        pres = bq("peaking", 3200, 0.9);
      bass.gain.value = c.bass;
      pres.gain.value = c.pres;
      const comp = oc.createDynamicsCompressor(),
        a_ = c.comp;
      comp.threshold.value = a_ ? -6 - a_ * 0.3 : 0;
      comp.ratio.value = 1 + a_ * 0.07;
      comp.knee.value = a_ ? 12 : 0;
      comp.attack.value = 0.01;
      comp.release.value = 0.2;
      const mk = oc.createGain();
      mk.gain.value = Math.pow(10, c.gain / 20);
      const vol = oc.createGain();
      const pan = oc.createStereoPanner();
      pan.pan.value = clamp((c.pan || 0) / 100, -1, 1);
      const lim = oc.createDynamicsCompressor();
      lim.threshold.value = -2;
      lim.knee.value = 0;
      lim.ratio.value = 20;
      lim.attack.value = 0.003;
      lim.release.value = 0.1;
      src.connect(hp);
      hp.connect(bass);
      bass.connect(pres);
      pres.connect(comp);
      comp.connect(mk);
      mk.connect(vol);
      vol.connect(pan);
      pan.connect(lim);
      lim.connect(mixBus);
      const tv = tk && tk.vol != null ? tk.vol : 1;
      const cl = this.clipLen(c),
        steps = Math.max(2, Math.ceil(cl * 50)),
        curve = new Float32Array(steps);
      for (let i = 0; i < steps; i++) {
        const lt = (i / (steps - 1)) * cl;
        curve[i] = c.vol * tv * this.fadeAt(c, lt) * this.tgain(c, c.s + lt);
      }
      vol.gain.value = 0;
      vol.gain.setValueCurveAtTime(curve, c.s, Math.max(cl, 0.02));
      src.start(c.s, off, Math.max(0.01, b - a));
      src.stop(c.s + cl);
      any = true;
    }
    if (!any) return null;
    return await oc.startRendering();
  }

  private loadMB() {
    if (!this.MBP) {
      const url = "https://cdn.jsdelivr.net/npm/mediabunny@1.65.0/dist/bundles/mediabunny.min.mjs";
      this.MBP = import(/* @vite-ignore */ url).catch(() => null);
    }
    return this.MBP;
  }

  private async setupDecoders(nFrames: number, fps: number, tA: number) {
    this.S.fastSrc = new Map();
    this.S.fastIt = new Map();
    const inputs: Array<{ dispose?: () => void }> = [];
    const MB = (await this.loadMB()) as {
      Input: new (opts: Record<string, unknown>) => { getPrimaryVideoTrack: () => Promise<{ canDecode: () => Promise<boolean> } | null>; dispose?: () => void };
      BlobSource: new (b: Blob) => unknown;
      ALL_FORMATS: unknown;
      CanvasSink: new (tr: unknown, opts: Record<string, unknown>) => {
        canvasesAtTimestamps: (ts: number[]) => AsyncGenerator<{ canvas: HTMLCanvasElement }, void, unknown>;
      };
    } | null;
    if (!MB || typeof VideoDecoder === "undefined") return inputs;
    const media = new Map<string, { input: { dispose?: () => void }; track: { canDecode: () => Promise<boolean> } | null }>();
    for (const c of this.S.clips) {
      const m = this.mediaOf(c);
      if (!m || m.missing || m.kind !== "video" || c.ao) continue;
      const times: number[] = [];
      for (let i = 0; i < nFrames; i++) {
        const t = tA + i / fps;
        if (this.isActive(c, t)) times.push(clamp(c.a + (t - c.s) * c.spd, 0, Math.max(0, m.dur - 0.002)));
      }
      if (!times.length) continue;
      try {
        let e = media.get(m.id);
        if (!e) {
          const input = new MB.Input({ source: new MB.BlobSource(m.file), formats: MB.ALL_FORMATS });
          const track = await input.getPrimaryVideoTrack();
          const okd = track ? await track.canDecode() : false;
          e = { input, track: okd ? track : null };
          media.set(m.id, e);
          inputs.push(input);
        }
        if (!e.track) continue;
        const sink = new MB.CanvasSink(e.track, { poolSize: 3 });
        this.S.fastIt.set(c.id, sink.canvasesAtTimestamps(times));
      } catch (err) {
        console.warn("decoder", err);
      }
    }
    return inputs;
  }

  private async pullFrames(t: number): Promise<void> {
    const jobs: Promise<void>[] = [];
    for (const c of this.S.clips) {
      const it = this.S.fastIt && this.S.fastIt.get(c.id);
      if (!it || !this.isActive(c, t)) continue;
      jobs.push(
        it.next().then((r) => {
          if (r && r.value && r.value.canvas) this.S.fastSrc!.set(c.id, r.value.canvas);
        })
      );
    }
    await Promise.all(jobs);
  }

  async runExport(): Promise<void> {
    if (!this.cv) return;
    const E = this.S.exp;
    const d = this.dims(E.res);
    const tStart = performance.now();

    const fmtSpec = getFormatSpec(E.fmt);
    const targetFormatId: VideoFormatId = fmtSpec ? fmtSpec.id : "mp4";
    const targetCodec: VideoCodecId = fmtSpec ? getBestCodecForFormat(targetFormatId, E.codec) : "h264";
    const codecSpec = getCodecSpec(targetCodec);
    const isDirectFastMp4 = E.fmt === "fast" || (targetFormatId === "mp4" && targetCodec === "h264");
    const targetLabel =
      E.fmt === "fast"
        ? "MP4 · H.264 / AVC rápido"
        : `${fmtSpec?.name || targetFormatId.toUpperCase()} · ${codecSpec?.name || targetCodec.toUpperCase()}`;

    let intermediate: { blob: Blob; ext: "mp4" | "webm" } | null = null;
    if (this.pickMime("fast", d[1])) {
      const fastBlob = await this.renderFastIntermediate(targetLabel, !isDirectFastMp4);
      if (fastBlob) intermediate = { blob: fastBlob, ext: "mp4" };
    }
    if (this.S.cancel) {
      this.toast("Exportação cancelada.");
      return;
    }

    if (!intermediate) {
      intermediate = await this.recordRealtimeIntermediate(targetLabel, d);
    }
    if (this.S.cancel) {
      this.toast("Exportação cancelada.");
      return;
    }
    if (!intermediate || !intermediate.blob.size) {
      this.toast("Não foi possível renderizar o vídeo. Tente outra qualidade ou resolução.");
      return;
    }

    // If target is already MP4 H.264 and intermediate is MP4 H.264, return immediately
    if (isDirectFastMp4 && intermediate.ext === "mp4") {
      this.S.lastDur = (performance.now() - tStart) / 1000;
      this.S.exportResult = {
        blob: intermediate.blob,
        ext: "mp4",
        label: targetLabel,
      };
      this.notify();
      return;
    }

    // Otherwise transcode via server FFmpeg to the requested container & codec
    try {
      this.S.exporting = true;
      this.S.expInfo = `Codificando ${targetLabel} · ${d[0]}×${d[1]} · ${E.fps} fps`;
      this.S.expEta = "Transcodificando contêiner e codec…";
      this.S.expProgress = 96;
      this.notify();

      const resp = await fetch("/api/media/export", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Format": targetFormatId,
          "X-Codec": targetCodec,
          "X-Quality": E.q,
          "X-Fps": String(E.fps),
          "X-Source-Ext": intermediate.ext,
        },
        body: intermediate.blob,
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => "");
        throw new Error(errText || `Falha HTTP ${resp.status}`);
      }

      const finalBlob = await resp.blob();
      if (!finalBlob.size) throw new Error("Arquivo exportado vazio.");
      const outExt = resp.headers.get("X-Export-Ext") || fmtSpec?.primaryExt || "mp4";
      this.S.lastDur = (performance.now() - tStart) / 1000;
      this.S.exportResult = {
        blob: finalBlob,
        ext: outExt,
        label: targetLabel,
        previewBlob: intermediate.ext === "mp4" && outExt !== "mp4" && outExt !== "webm" ? intermediate.blob : undefined,
      };
    } catch (err) {
      console.error("Transcode export error:", err);
      this.toast(`Erro ao codificar para ${targetLabel}. Verifique os logs ou tente MP4 H.264.`);
    } finally {
      this.S.exporting = false;
      this.S.expProgress = 0;
      this.notify();
    }
  }

  private async recordRealtimeIntermediate(
    targetLabel: string,
    d: [number, number]
  ): Promise<{ blob: Blob; ext: "mp4" | "webm" } | null> {
    if (!this.cv || typeof MediaRecorder === "undefined") return null;
    const E = this.S.exp;
    const mp4Mime = this.mimeCandidates("mp4", d[1]).find((m) => MediaRecorder.isTypeSupported(m));
    const webmMime = this.mimeCandidates("vp9", d[1]).find((m) => MediaRecorder.isTypeSupported(m));
    const mime = mp4Mime || webmMime;
    if (!mime) return null;

    this.S.lastHw = null;
    this.pause();
    this.audioInit();
    if (this.AC) await this.AC.resume().catch(() => {});
    this.S.exporting = true;
    this.S.cancel = false;
    this.S.expInfo = `${targetLabel} · ${d[0]}×${d[1]} · ${E.fps} fps`;
    this.S.expProgress = 0;
    this.S.expEta = "Preparando…";
    this.S.expT0 = null;
    this.notify();
    if (this.SPK) this.SPK.gain.value = 0;
    const R_ = this.expRange();
    this.S.expA = R_.a;
    this.S.expB = R_.b;
    this.applySize(E.res);
    this.S.t = R_.a;
    this.syncMedia();
    await sleep(500);
    const chunks: BlobPart[] = [];
    let stream: MediaStream | null = null,
      done = false;
    try {
      stream = this.cv.captureStream(E.fps);
      if (this.DEST) this.DEST.stream.getAudioTracks().forEach((tr) => stream!.addTrack(tr));
      const rec = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: this.vbitrate(E.res, E.fps, E.q),
        audioBitsPerSecond: 192000,
      });
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size) chunks.push(e.data);
      };
      const stopped = new Promise((r) => (rec.onstop = r));
      rec.start(500);
      this.S.expMode = "rt";
      this.S.expT0 = performance.now();
      await new Promise<void>((res) => {
        this.onend = res;
        this.play();
      });
      await sleep(250);
      try {
        rec.stop();
      } catch {
        // ignore
      }
      await stopped;
      done = true;
    } catch {
      return null;
    } finally {
      if (stream) stream.getTracks().forEach((tr) => tr.stop());
      if (this.SPK) this.SPK.gain.value = 1;
      this.S.expT0 = null;
      this.S.expA = this.S.expB = null;
      this.S.exporting = false;
      this.applySize();
      this.notify();
    }
    if (!done || this.S.cancel) return null;
    const blob = new Blob(chunks, { type: mime.split(";")[0] });
    if (!blob.size) return null;
    return { blob, ext: mime.includes("mp4") ? "mp4" : "webm" };
  }

  private async renderFastIntermediate(targetLabel: string, asIntermediate: boolean): Promise<Blob | null> {
    if (!this.cv || !window.Mp4Muxer) return null;
    const E = this.S.exp,
      d = this.dims(E.res),
      W = d[0],
      H = d[1],
      fps = E.fps;
    this.pause();
    this.S.exporting = true;
    this.S.cancel = false;
    this.S.fast = true;
    this.layout();
    const R_ = this.expRange(),
      total = R_.b,
      tA = R_.a,
      nFrames = Math.max(1, Math.round((R_.b - R_.a) * fps));
    this.S.expA = tA;
    this.S.expB = R_.b;
    this.S.expInfo = `${targetLabel} · ${W}×${H} · ${fps} fps`;
    this.S.expProgress = 0;
    this.S.expEta = "Preparando…";
    this.S.expT0 = null;
    this.notify();
    let venc: VideoEncoder | null = null,
      aenc: AudioEncoder | null = null,
      fail: unknown = null,
      ok = false,
      inputs: Array<{ dispose?: () => void }> = [];
    const cleanup = () => {
      try {
        if (venc && venc.state !== "closed") venc.close();
      } catch {
        // ignore
      }
      try {
        if (aenc && aenc.state !== "closed") aenc.close();
      } catch {
        // ignore
      }
    };
    let blob: Blob | null = null;
    try {
      const lvl = H > 1088 || W > 1920 ? "640033" : fps > 30 && H > 720 ? "64002a" : H > 720 ? "640028" : "64001f";
      const baseRate = this.vbitrate(E.res, fps, asIntermediate ? "maxima" : E.q);
      const base: VideoEncoderConfig = {
        codec: "avc1." + lvl,
        width: W,
        height: H,
        bitrate: baseRate,
        framerate: fps,
        avc: { format: "avc" },
      };
      let vcfg: VideoEncoderConfig | null = null;
      for (const hw of ["prefer-hardware", "no-preference"] as HardwareAcceleration[]) {
        const cfg = { ...base, hardwareAcceleration: hw };
        try {
          const r = await VideoEncoder.isConfigSupported(cfg);
          if (r.supported) {
            vcfg = cfg;
            this.S.lastHw = hw === "prefer-hardware";
            break;
          }
        } catch {
          // ignore
        }
      }
      if (!vcfg) throw new Error("noh264");
      let acfg: AudioEncoderConfig | null = null,
        acodec = "aac";
      for (const c of [
        { codec: "mp4a.40.2", n: "aac" },
        { codec: "opus", n: "opus" },
      ]) {
        const cfg: AudioEncoderConfig = { codec: c.codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 };
        try {
          const r = await AudioEncoder.isConfigSupported(cfg);
          if (r.supported) {
            acfg = cfg;
            acodec = c.n;
            break;
          }
        } catch {
          // ignore
        }
      }
      this.S.expInfo = `${targetLabel} · ${W}×${H} · ${fps} fps · preparando o áudio…`;
      this.notify();
      const abuf = acfg ? await this.renderAudio(total) : null;
      this.S.expInfo = `${targetLabel} · ${W}×${H} · ${fps} fps`;
      if (this.S.cancel) throw new Error("cancel");
      const target = new window.Mp4Muxer.ArrayBufferTarget();
      const muxer = new window.Mp4Muxer.Muxer({
        target,
        video: { codec: "avc", width: W, height: H },
        audio: abuf ? { codec: acodec, numberOfChannels: 2, sampleRate: 48000 } : undefined,
        fastStart: "in-memory",
        firstTimestampBehavior: "offset",
      });
      venc = new VideoEncoder({
        output: (ch, meta) => muxer.addVideoChunk(ch, meta),
        error: (e) => {
          fail = e;
        },
      });
      venc.configure(vcfg);
      this.applySize(E.res);
      inputs = await this.setupDecoders(nFrames, fps, tA);
      this.S.expMode = "fast";
      this.S.expT0 = performance.now();
      for (let i = 0; i < nFrames; i++) {
        if (this.S.cancel) throw new Error("cancel");
        if (fail) throw fail;
        this.S.t = tA + i / fps;
        await this.pullFrames(this.S.t);
        await this.seekAll(this.S.t);
        this.draw();
        const fr = new VideoFrame(this.cv, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
        venc.encode(fr, { keyFrame: i % (fps * 2) === 0 });
        fr.close();
        let guard = 0;
        while (venc.encodeQueueSize > 6 && guard++ < 4000) await sleep(2);
        if (i % 4 === 0) await sleep(0);
      }
      await venc.flush();
      try {
        const mp = (W * H) / 1e6,
          ms = performance.now() - (this.S.expT0 || performance.now()),
          k = (ms / nFrames - 3) / (mp * this.layerLoad());
        if (k > 0.5 && k < 400) {
          const old = this.getCal();
          localStorage.setItem(this.CAL_KEY, String(old ? old * 0.5 + k * 0.5 : k));
        }
      } catch {
        // ignore
      }
      if (abuf && acfg) {
        aenc = new AudioEncoder({
          output: (ch, meta) => muxer.addAudioChunk(ch, meta),
          error: (e) => {
            fail = e;
          },
        });
        aenc.configure(acfg);
        const L = abuf.getChannelData(0),
          R = abuf.numberOfChannels > 1 ? abuf.getChannelData(1) : L,
          step = 4800;
        const oA = Math.round(tA * 48000),
          nTot = Math.max(1, Math.min(abuf.length - oA, Math.round((nFrames / fps) * 48000)));
        for (let o = 0; o < nTot; o += step) {
          if (this.S.cancel) throw new Error("cancel");
          const n = Math.min(step, nTot - o),
            data = new Float32Array(n * 2);
          data.set(L.subarray(oA + o, oA + o + n), 0);
          data.set(R.subarray(oA + o, oA + o + n), n);
          const ad = new AudioData({
            format: "f32-planar",
            sampleRate: 48000,
            numberOfFrames: n,
            numberOfChannels: 2,
            timestamp: Math.round((o / 48000) * 1e6),
            data,
          });
          aenc.encode(ad);
          ad.close();
          if (aenc.encodeQueueSize > 20) await sleep(1);
        }
        await aenc.flush();
      }
      if (fail) throw fail;
      muxer.finalize();
      ok = true;
      blob = new Blob([target.buffer], { type: "video/mp4" });
    } catch (e) {
      if (!this.S.cancel) console.warn("Fast intermediate render fallback:", e);
    } finally {
      cleanup();
      if (this.S.fastIt) {
        for (const it of this.S.fastIt.values()) {
          try {
            it.return();
          } catch {
            // ignore
          }
        }
      }
      for (const inp of inputs) {
        try {
          inp.dispose?.();
        } catch {
          // ignore
        }
      }
      this.S.expT0 = null;
      this.S.expA = this.S.expB = null;
      this.S.fastIt = null;
      this.S.fastSrc = null;
      this.S.fast = false;
      this.S.exporting = false;
      this.applySize();
      this.S.t = 0;
      this.syncMedia();
      this.notify();
    }
    return ok && blob && blob.size ? blob : null;
  }
}

export const engine = new EditorEngine();

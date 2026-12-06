export type MediaKind = "video" | "audio" | "image";

export type VideoFormatId =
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

export type VideoCodecId =
  | "h264"
  | "h265"
  | "av1"
  | "vp9"
  | "prores"
  | "dnxhr"
  | "mpeg2";

export interface MediaItem {
  id: string;
  name: string;
  url: string;
  kind: MediaKind;
  img?: HTMLImageElement;
  dur: number;
  w: number;
  h: number;
  file: File | Blob;
  peaks?: Float32Array;
  _ab?: AudioBuffer;
  missing?: boolean;
  container?: string;
  codec?: string;
  audioCodec?: string;
}

export interface Keyframe {
  t: number;
  x: number;
  y: number;
  sc: number;
  rot: number;
  op: number;
}

export interface ChromaKey {
  on: boolean;
  color: string;
  sim: number;
  smooth: number;
  spill: number;
}

export interface Clip {
  id: string;
  mid: string;
  name: string;
  tr: string;
  s: number;
  a: number;
  b: number;
  spd: number;
  vol: number;
  mute: boolean;
  ao: boolean;
  fi: number;
  fo: number;
  fx: string;
  br: number;
  exp?: number;
  ct: number;
  sa: number;
  hue: number;
  blur: number;
  sharp: number;
  vig: number;
  temp: number;
  tint: number;
  flip: boolean;
  flipV?: boolean;
  cropL?: number;
  cropR?: number;
  cropT?: number;
  cropB?: number;
  cornerR?: number;
  borderW?: number;
  borderColor?: string;
  mos: number;
  gl: number;
  shk: number;
  grain: number;
  x: number;
  y: number;
  sc: number;
  rot: number;
  op: number;
  blend: GlobalCompositeOperation;
  ain: string;
  aout: string;
  adur: number;
  mask: string;
  msz: number;
  maskX?: number;
  maskY?: number;
  kf: Keyframe[];
  ease: boolean;
  trans: string;
  td: number;
  ck: ChromaKey;
  preset: string;
  gate: number;
  hp: number;
  bass: number;
  pres: number;
  comp: number;
  gain: number;
  pan?: number;
}

export type CaptionStyle =
  | "contorno"
  | "sombra"
  | "caixa"
  | "neon"
  | "3d"
  | "gradiente"
  | "karaoke"
  | "caixa-karaoke"
  | "subtitulo"
  | "nenhum";

export type CaptionAnim =
  | "none"
  | "fade"
  | "subir"
  | "descer"
  | "pop"
  | "zoom"
  | "esq"
  | "dir"
  | "typewriter"
  | "pulso";

export type TextAlign = "left" | "center" | "right";
export type TextCase = "original" | "upper" | "lower" | "title";

export interface CaptionWord {
  text: string;
  start: number;
  end: number;
  emphasis?: boolean;
}

export interface TextOverlay {
  id: string;
  text: string;
  words?: CaptionWord[];
  start: number;
  end: number;
  tr: string;
  x: number;
  y: number;
  size: number;
  maxWidth: number;
  font: string;
  weight: number;
  align: TextAlign;
  letterSpacing: number;
  lineHeight: number;
  color: string;
  color2: string;
  style: CaptionStyle;
  strokeColor: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  bgColor: string;
  bgOpacity: number;
  bgRadius: number;
  bgPad: number;
  glowColor: string;
  glowSize: number;
  anim: CaptionAnim;
  animDur: number;
  opacity: number;
  rot: number;
  textCase: TextCase;
}

export interface Track {
  id: string;
  kind: "t" | "v" | "a";
  name: string;
  mute: boolean;
  hide: boolean;
  lock: boolean;
  vol?: number;
}

export interface Marker {
  t: number;
}

export interface TimeRange {
  a: number;
  b: number;
}

export type AspectRatio = "16:9" | "9:16" | "1:1" | "4:5" | "4:3" | "21:9";
export type FitMode = "contain" | "cover" | "blur";

export interface CaptionConfig {
  src: string | null;
  mode: "script" | "speech" | "file";
  lang: string;
  script: string;
  fileText: string;
  fileName: string;
  shift: boolean;
  autoPunctuate: boolean;
  highlightKeywords: boolean;
  keywords: string[];
  words: number;
  maxc: number;
  font: string;
  weight: number;
  size: number;
  maxWidth: number;
  color: string;
  color2: string;
  style: CaptionStyle;
  strokeColor: string;
  strokeWidth: number;
  bgColor: string;
  bgOpacity: number;
  bgRadius: number;
  bgPad: number;
  glowColor: string;
  glowSize: number;
  posX: number;
  posY: number;
  posPreset: string;
  align: TextAlign;
  letterSpacing: number;
  lineHeight: number;
  anim: CaptionAnim;
  animDur: number;
  textCase: TextCase;
  replace: boolean;
  preset: string;
}

export interface ExportConfig {
  useRange: boolean;
  fmt: string;
  codec: VideoCodecId;
  res: number;
  fps: number;
  q: string;
  name: string;
}

export interface CustomFontRecord {
  id: string;
  name: string;
  fileName: string;
  data: ArrayBuffer;
  createdAt: number;
}

export interface SavedProjectMeta {
  id: string;
  name: string;
  updatedAt: number;
  duration: number;
  aspect: AspectRatio;
  mediaCount: number;
  clipCount: number;
  captionCount: number;
}

export interface SerializedMediaMeta {
  id: string;
  name: string;
  kind: MediaKind;
  dur: number;
  w: number;
  h: number;
  size: number;
  type: string;
  container?: string;
  codec?: string;
  audioCodec?: string;
  dataUrl?: string;
}

export interface SerializedProjectPayload {
  version: number;
  id: string;
  name: string;
  updatedAt: number;
  aspect: AspectRatio;
  fit: FitMode;
  pxs: number;
  snap: boolean;
  sil: { min: number; pad: number };
  beat: number;
  tracks: Track[];
  markers: Marker[];
  range: TimeRange | null;
  clips: Clip[];
  texts: TextOverlay[];
  cap: CaptionConfig;
  exp: ExportConfig;
  mediaMeta: SerializedMediaMeta[];
}

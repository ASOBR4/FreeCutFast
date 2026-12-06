import React, { useEffect, useRef, useState } from "react";
import {
  Captions,
  Crop,
  Music,
  Pause,
  Play,
  Plus,
  Scissors,
  Sparkles,
  Star,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { FX_LABEL, PRESETS, clamp, engine, fmt } from "../engine/editorEngine";
import { AUDIO_VIDEO_ACCEPT, MEDIA_FILE_ACCEPT } from "../engine/mediaFormats";
import type { AspectRatio, CaptionStyle, FitMode, TextAlign } from "../types/editor";

interface SimpleModeViewProps {
  onOpenProjects: (tab: "save" | "open") => void;
  onOpenCaptions: () => void;
  onOpenExport: () => void;
  onContextMenuStage: (e: React.MouseEvent) => void;
}

type SimpleTool = "cortar" | "ajustar" | "texto" | "musica" | "efeitos" | null;

const POS_PRESETS: Array<{ id: string; label: string; x: number; y: number; align: TextAlign }> = [
  { id: "tl", label: "↖", x: 0.16, y: 0.15, align: "left" },
  { id: "tc", label: "↑", x: 0.5, y: 0.15, align: "center" },
  { id: "tr", label: "↗", x: 0.84, y: 0.15, align: "right" },
  { id: "ml", label: "←", x: 0.16, y: 0.5, align: "left" },
  { id: "mc", label: "•", x: 0.5, y: 0.5, align: "center" },
  { id: "mr", label: "→", x: 0.84, y: 0.5, align: "right" },
  { id: "bl", label: "↙", x: 0.16, y: 0.84, align: "left" },
  { id: "bc", label: "↓", x: 0.5, y: 0.84, align: "center" },
  { id: "br", label: "↘", x: 0.84, y: 0.84, align: "right" },
];

export const SimpleModeView: React.FC<SimpleModeViewProps> = ({
  onOpenProjects,
  onOpenCaptions,
  onOpenExport,
  onContextMenuStage,
}) => {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);
  const fontRef = useRef<HTMLInputElement>(null);

  const [activeTool, setActiveTool] = useState<SimpleTool>(null);
  const [timeDisplay, setTimeDisplay] = useState(() => ({
    t: engine.S.t,
    total: engine.S.total,
  }));

  const S = engine.S;
  const hasContent = S.clips.length > 0 || S.texts.length > 0;
  const total = Math.max(0.1, S.total);

  // Determine the most relevant visual/audio clip at current time or selected
  const sc =
    engine.selClip() ||
    S.clips.find((c) => engine.clipKind(c) !== "audio" && engine.isActive(c, S.t)) ||
    S.clips.find((c) => engine.clipKind(c) !== "audio") ||
    S.clips[0] ||
    null;

  const activeText =
    engine.selText() ||
    S.texts.find((t) => S.t >= t.start && S.t < t.end) ||
    S.texts[0] ||
    null;

  useEffect(() => {
    engine.attachCanvas(cvRef.current);
    const unsub = engine.subscribeTime((t, tot) => {
      setTimeDisplay((prev) =>
        Math.abs(prev.t - t) > 0.04 || prev.total !== tot ? { t, total: tot } : prev
      );
    });
    const ro = new ResizeObserver(() => engine.fitCanvas());
    if (viewRef.current) ro.observe(viewRef.current);
    return () => {
      unsub();
      ro.disconnect();
      engine.attachCanvas(null);
    };
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = cvRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * cv.width;
    const py = ((e.clientY - r.top) / r.height) * cv.height;

    for (let i = engine.S.texts.length - 1; i >= 0; i--) {
      const t = engine.S.texts[i];
      if (engine.S.t < t.start || engine.S.t >= t.end) continue;
      const b = engine.S.tb[t.id];
      if (b && px >= b[0] && px <= b[2] && py >= b[1] && py <= b[3]) {
        engine.select("text", t.id);
        engine.S.drag = {
          id: t.id,
          dx: px / cv.width - t.x,
          dy: py / cv.height - t.y,
          kind: "text",
        };
        engine.checkpoint();
        cv.setPointerCapture(e.pointerId);
        return;
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = engine.S.drag;
    const cv = cvRef.current;
    if (!d || !cv || d.kind !== "text") return;
    const r = cv.getBoundingClientRect();
    const t = engine.S.texts.find((x) => x.id === d.id);
    if (!t) return;
    let nx = clamp((e.clientX - r.left) / r.width - (d.dx || 0), 0.03, 0.97);
    let ny = clamp((e.clientY - r.top) / r.height - (d.dy || 0), 0.04, 0.96);
    if (Math.abs(nx - 0.5) < 0.015) nx = 0.5;
    if (Math.abs(ny - 0.5) < 0.015) ny = 0.5;
    t.x = nx;
    t.y = ny;
    engine.notify();
  };

  const endCanvasDrag = () => {
    const d = engine.S.drag;
    engine.S.drag = null;
    if (d) engine.notify();
  };

  const scrubStrip = (clientX: number) => {
    const el = stripRef.current;
    if (!el || !hasContent) return;
    const r = el.getBoundingClientRect();
    const ratio = clamp((clientX - r.left) / r.width, 0, 1);
    engine.seek(ratio * total);
  };

  const visualClips = S.clips.filter((c) => engine.clipKind(c) !== "audio");
  const audioClips = S.clips.filter((c) => engine.clipKind(c) === "audio" || (engine.clipKind(c) === "video" && !c.ao && !c.mute));
  const playheadPct = clamp((timeDisplay.t / Math.max(0.1, timeDisplay.total)) * 100, 0, 100);
  const allFonts = engine.getAllFonts();

  return (
    <div className="flex-1 min-h-0 flex items-center justify-center overflow-y-auto py-1">
      <div className="w-full max-w-[780px] h-full max-h-[860px] flex flex-col gap-3 bg-[#11131D] border border-[#252A3D] rounded-2xl p-3.5 shadow-2xl">
        {/* Video Viewport with centered Play Overlay */}
        <div
          ref={viewRef}
          onContextMenu={onContextMenuStage}
          className="relative flex-1 min-h-[220px] bg-[#06070B] rounded-xl overflow-hidden flex items-center justify-center border border-[#202436]"
        >
          <canvas
            ref={cvRef}
            width={1280}
            height={720}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={endCanvasDrag}
            onPointerCancel={endCanvasDrag}
            className="block bg-black shadow-2xl rounded-sm touch-none"
          />

          {/* Centered Big Play Button when paused */}
          {hasContent && !S.playing && !S.exporting && (
            <button
              type="button"
              onClick={() => engine.play()}
              aria-label="Reproduzir vídeo"
              className="absolute inset-0 flex items-center justify-center bg-black/15 hover:bg-black/25 transition-colors group"
            >
              <span className="w-16 h-16 rounded-full bg-white/90 group-hover:scale-105 text-[#090A0F] flex items-center justify-center shadow-2xl transition-transform">
                <Play className="w-7 h-7 ml-1 fill-current" />
              </span>
            </button>
          )}

          {/* Subtle Pause Hitbox while playing */}
          {hasContent && S.playing && !S.exporting && (
            <button
              type="button"
              onClick={() => engine.pause()}
              aria-label="Pausar vídeo"
              className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-black/70 border border-white/15 text-xs font-medium text-white flex items-center gap-1.5 hover:bg-black/85"
            >
              <Pause className="w-3.5 h-3.5" />
              Pausar
            </button>
          )}

          {/* Empty state */}
          {!hasContent && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-[#06070B]/92">
              <div className="max-w-sm flex flex-col items-center gap-3">
                <h2 className="text-lg font-bold text-[#EEF1F8]">Edite de forma fácil e rápida</h2>
                <p className="text-xs text-[#8C95AD] leading-relaxed">
                  Importe seu vídeo, música ou fotos para cortar, adicionar legendas, aumentar nitidez e exportar em alta qualidade.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="fcf-grad-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white shadow"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Escolher arquivos
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProjects("open")}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8]"
                  >
                    Abrir projeto salvo
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Export progress */}
          {S.exporting && (
            <div className="absolute inset-0 bg-[#06070B]/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-6 text-center z-20">
              <div className="text-sm font-semibold text-[#EEF1F8]">Renderizando seu vídeo…</div>
              <div className="text-xs text-[#8C95AD]">{S.expInfo}</div>
              <div className="text-xs font-mono-tabular text-[#38BDF8]">{S.expEta}</div>
              <div className="w-64 max-w-full h-2 rounded-full bg-[#171A27] overflow-hidden border border-[#252A3D]">
                <div
                  className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8]"
                  style={{ width: `${S.expProgress}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  engine.S.cancel = true;
                  engine.pause();
                  engine.notify();
                }}
                className="px-4 py-1.5 rounded-lg text-xs bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>

        {/* Scrubber + Compact Video/Audio Strip matching concept */}
        <div className="flex flex-col gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="font-mono-tabular text-[11px] text-[#EEF1F8] w-10">
              {fmt(timeDisplay.t)}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, timeDisplay.total)}
              step={0.05}
              value={Math.min(timeDisplay.t, Math.max(0.1, timeDisplay.total))}
              disabled={!hasContent}
              onChange={(e) => engine.seek(parseFloat(e.target.value))}
              className="flex-1 h-1.5 bg-[#252A3D] rounded-lg appearance-none cursor-pointer"
            />
            <span className="font-mono-tabular text-[11px] text-[#8C95AD] w-10 text-right">
              {fmt(timeDisplay.total)}
            </span>
          </div>

          <div className="flex flex-col gap-1.5 bg-[#0B0D14] border border-[#22273A] rounded-xl p-2">
            {/* Compact Visual + Audio Rows */}
            <div className="flex items-center gap-2">
              <div className="w-6 flex flex-col items-center gap-3 text-[#8C95AD] shrink-0">
                <Volume2 className="w-3.5 h-3.5" />
                <Music className="w-3.5 h-3.5 text-[#38BDF8]" />
              </div>

              <div
                ref={stripRef}
                onPointerDown={(e) => {
                  scrubStrip(e.clientX);
                }}
                className="relative flex-1 flex flex-col gap-1.5 cursor-pointer select-none"
              >
                {/* Video Strip */}
                <div className="h-9 rounded-lg bg-[#141724] border border-[#252A3D] relative overflow-hidden flex items-center">
                  {visualClips.map((c) => {
                    const leftPct = (c.s / total) * 100;
                    const widthPct = Math.max(2, (engine.clipLen(c) / total) * 100);
                    const isSel = S.sel?.id === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          engine.select("clip", c.id);
                        }}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-0.5 bottom-0.5 rounded-md px-1.5 flex items-center overflow-hidden border transition-colors ${
                          isSel
                            ? "bg-gradient-to-r from-[#4C1D95] to-[#1E3A8A] border-[#8B5CF6]"
                            : "bg-gradient-to-r from-[#2E1A47] to-[#172554] border-[#3B4263]"
                        }`}
                      >
                        <span className="text-[10px] font-medium text-[#EEF1F8] truncate">
                          {c.name}
                        </span>
                      </div>
                    );
                  })}
                  {!visualClips.length && (
                    <span className="text-[10px] text-[#6B748C] px-2.5">Faixa de vídeo</span>
                  )}
                </div>

                {/* Audio Blue Waveform Strip */}
                <div className="h-5 rounded-md bg-[#0E1826] border border-[#1E324D] relative overflow-hidden flex items-center">
                  {audioClips.map((c) => {
                    const leftPct = (c.s / total) * 100;
                    const widthPct = Math.max(2, (engine.clipLen(c) / total) * 100);
                    return (
                      <div
                        key={c.id + "-a"}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className="absolute top-0.5 bottom-0.5 rounded bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#0284C7] opacity-85"
                      />
                    );
                  })}
                  {!audioClips.length && (
                    <span className="text-[10px] text-[#5B7596] px-2.5">Áudio / Música</span>
                  )}
                </div>

                {/* Purple Playhead */}
                {hasContent && (
                  <div
                    style={{ left: `${playheadPct}%` }}
                    className="absolute -top-1 -bottom-1 w-0.5 bg-white pointer-events-none z-10"
                  >
                    <div className="w-2.5 h-2.5 rounded-full bg-[#8B5CF6] border border-white -translate-x-[4px] -translate-y-0.5" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 5 Big Quick-Action Icon Buttons matching concept */}
        <div className="grid grid-cols-5 gap-2 shrink-0">
          {(
            [
              { id: "cortar", label: "Cortar", icon: Scissors },
              { id: "ajustar", label: "Ajustar", icon: Crop },
              { id: "texto", label: "Texto", icon: Type },
              { id: "musica", label: "Música", icon: Music },
              { id: "efeitos", label: "Efeitos", icon: Star },
            ] as Array<{ id: SimpleTool; label: string; icon: typeof Scissors }>
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTool((cur) => (cur === id ? null : id))}
                className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border transition-all ${
                  active
                    ? "bg-[#1D1B36] border-[#8B5CF6] text-white shadow-md"
                    : "bg-[#171A27] hover:bg-[#1E2233] border-[#252A3D] text-[#C8D0E3]"
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? "text-[#8B5CF6]" : "text-[#EEF1F8]"}`} />
                <span className="text-[11px] font-medium">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Contextual Simple Tool Drawer */}
        {activeTool === "cortar" && (
          <div className="p-3 rounded-xl bg-[#171A27] border border-[#252A3D] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="text-xs text-[#9AA3BA]">
              Posicione o cursor na faixa acima e clique em <strong className="text-[#EEF1F8]">Dividir aqui</strong>.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!hasContent}
                onClick={() => engine.splitAtHead()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold fcf-grad-btn text-white disabled:opacity-40"
              >
                <Scissors className="w-3.5 h-3.5" />
                Dividir no cursor
              </button>
              <button
                type="button"
                disabled={!sc}
                onClick={() => engine.deleteSel(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#11131D] border border-[#252A3D] text-rose-400 hover:bg-rose-500/10 disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remover trecho
              </button>
            </div>
          </div>
        )}

        {activeTool === "ajustar" && (
          <div className="p-3 rounded-xl bg-[#171A27] border border-[#252A3D] flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#9AA3BA]">Proporção:</span>
              {(["16:9", "9:16", "1:1", "4:5"] as AspectRatio[]).map((asp) => (
                <button
                  key={asp}
                  type="button"
                  onClick={() => {
                    engine.S.aspect = asp;
                    engine.applySize();
                    engine.notify();
                  }}
                  className={`px-2 py-1 rounded-md text-xs font-mono-tabular border ${
                    S.aspect === asp
                      ? "bg-[#7C3AED] border-[#8B5CF6] text-white"
                      : "bg-[#11131D] border-[#252A3D] text-[#8C95AD]"
                  }`}
                >
                  {asp}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#9AA3BA]">Enquadrar:</span>
              <select
                value={S.fit}
                onChange={(e) => {
                  engine.S.fit = e.target.value as FitMode;
                  engine.notify();
                }}
                className="bg-[#11131D] border border-[#252A3D] rounded-md px-2 py-1 text-xs text-[#EEF1F8]"
              >
                <option value="contain">Ajustar</option>
                <option value="cover">Preencher</option>
                <option value="blur">Fundo desfocado</option>
              </select>
            </div>
            {sc && engine.clipKind(sc) !== "audio" && (
              <div className="flex items-center gap-2 ml-auto">
                <span className="text-xs text-[#9AA3BA]">Zoom</span>
                <input
                  type="range"
                  min={25}
                  max={250}
                  step={1}
                  value={Math.round(sc.sc * 100)}
                  onPointerDown={() => engine.checkpoint()}
                  onChange={(e) => engine.setMotion(sc, "sc", parseFloat(e.target.value) / 100)}
                  className="w-24"
                />
                <span className="text-[11px] font-mono-tabular text-[#EEF1F8] w-9">
                  {Math.round(sc.sc * 100)}%
                </span>
              </div>
            )}
          </div>
        )}

        {activeTool === "texto" && (
          <div className="p-3 rounded-xl bg-[#171A27] border border-[#252A3D] flex flex-col gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => engine.addText()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                Novo texto
              </button>
              <button
                type="button"
                onClick={onOpenCaptions}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#11131D] border border-[#252A3D] text-[#EEF1F8]"
              >
                <Captions className="w-3.5 h-3.5 text-[#38BDF8]" />
                Legendas automáticas
              </button>
              <button
                type="button"
                onClick={() => fontRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#11131D] border border-[#252A3D] text-[#9AA3BA] hover:text-[#EEF1F8]"
              >
                <Upload className="w-3.5 h-3.5 text-[#8B5CF6]" />
                + Fonte (.ttf/.otf)
              </button>
              <input
                ref={fontRef}
                type="file"
                accept=".ttf,.otf,.woff,.woff2"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const opt = await engine.addCustomFontFile(f);
                    if (opt && activeText) {
                      engine.checkpoint();
                      activeText.font = opt.family;
                      engine.notify();
                    }
                  }
                  e.target.value = "";
                }}
              />
            </div>

            {activeText && (
              <div className="grid sm:grid-cols-2 gap-2.5 pt-1 border-t border-[#252A3D]">
                <div className="flex flex-col gap-2">
                  <input
                    type="text"
                    value={activeText.text}
                    onFocus={() => engine.checkpoint()}
                    onChange={(e) => {
                      activeText.text = e.target.value;
                      engine.notify();
                    }}
                    placeholder="Digite o texto ou legenda…"
                    className="bg-[#11131D] border border-[#252A3D] focus:border-[#8B5CF6] rounded-lg px-2.5 py-1.5 text-xs text-[#EEF1F8] outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={activeText.font}
                      onChange={(e) => {
                        engine.checkpoint();
                        activeText.font = e.target.value;
                        engine.notify();
                      }}
                      className="bg-[#11131D] border border-[#252A3D] rounded-lg px-2 py-1.5 text-xs text-[#EEF1F8]"
                    >
                      {allFonts.map((f) => (
                        <option key={f.family} value={f.family}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={activeText.style}
                      onChange={(e) => {
                        engine.checkpoint();
                        activeText.style = e.target.value as CaptionStyle;
                        engine.notify();
                      }}
                      className="bg-[#11131D] border border-[#252A3D] rounded-lg px-2 py-1.5 text-xs text-[#EEF1F8]"
                    >
                      <option value="contorno">Efeito: Contorno</option>
                      <option value="karaoke">Efeito: Karaokê</option>
                      <option value="caixa">Efeito: Caixa</option>
                      <option value="neon">Efeito: Neon</option>
                      <option value="gradiente">Efeito: Gradiente</option>
                      <option value="3d">Efeito: 3D</option>
                      <option value="sombra">Efeito: Sombra</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#9AA3BA]">Tamanho</span>
                    <input
                      type="range"
                      min={3}
                      max={20}
                      step={0.5}
                      value={activeText.size}
                      onPointerDown={() => engine.checkpoint()}
                      onChange={(e) => {
                        activeText.size = parseFloat(e.target.value);
                        engine.notify();
                      }}
                      className="flex-1"
                    />
                    <span className="font-mono-tabular text-[#EEF1F8] w-8 text-right">
                      {activeText.size.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[#9AA3BA] mr-1">Posição:</span>
                    <div className="flex items-center gap-1 flex-wrap">
                      {POS_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            engine.checkpoint();
                            activeText.x = p.x;
                            activeText.y = p.y;
                            activeText.align = p.align;
                            engine.notify();
                          }}
                          className="w-6 h-6 rounded bg-[#11131D] hover:bg-[#7C3AED] border border-[#252A3D] text-[11px] text-[#EEF1F8]"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTool === "musica" && (
          <div className="p-3 rounded-xl bg-[#171A27] border border-[#252A3D] flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => audioRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
            >
              <Upload className="w-3.5 h-3.5" />
              Importar música
            </button>
            <input
              ref={audioRef}
              type="file"
              accept={AUDIO_VIDEO_ACCEPT}
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) engine.addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            {sc && engine.clipKind(sc) !== "image" && (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#9AA3BA]">Volume</span>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    step={2}
                    value={Math.round(sc.vol * 100)}
                    onPointerDown={() => engine.checkpoint()}
                    onChange={(e) => {
                      sc.vol = parseFloat(e.target.value) / 100;
                      engine.notify();
                    }}
                    className="w-28"
                  />
                  <span className="text-[11px] font-mono-tabular text-[#EEF1F8] w-10">
                    {Math.round(sc.vol * 100)}%
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    engine.checkpoint();
                    sc.mute = !sc.mute;
                    engine.notify();
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-[#11131D] border border-[#252A3D] text-[#EEF1F8]"
                >
                  {sc.mute ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#38BDF8]" />}
                  {sc.mute ? "Sem som" : "Com som"}
                </button>
              </>
            )}
          </div>
        )}

        {activeTool === "efeitos" && (
          <div className="p-3 rounded-xl bg-[#171A27] border border-[#252A3D] flex flex-col gap-2.5 shrink-0">
            {!sc || engine.clipKind(sc) === "audio" ? (
              <div className="text-xs text-[#9AA3BA]">
                Adicione ou selecione um vídeo/imagem para ajustar nitidez e filtros.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-[210px]">
                    <Sparkles className="w-4 h-4 text-[#8B5CF6] shrink-0" />
                    <span className="text-xs font-semibold text-[#EEF1F8] whitespace-nowrap">
                      Nitidez da Imagem
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={2}
                      value={sc.sharp || 0}
                      onPointerDown={() => engine.checkpoint()}
                      onChange={(e) => {
                        sc.sharp = parseFloat(e.target.value);
                        engine.notify();
                      }}
                      className="flex-1"
                    />
                    <span className="text-xs font-mono-tabular text-[#38BDF8] w-10 text-right">
                      {sc.sharp || 0}%
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      engine.checkpoint();
                      sc.sharp = 50;
                      sc.ct = Math.max(sc.ct, 1.08);
                      engine.notify();
                      engine.toast("Nitidez HD aplicada!");
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
                  >
                    Realce HD (50%)
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(PRESETS).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        engine.checkpoint();
                        sc.fx = k;
                        engine.notify();
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                        sc.fx === k
                          ? "bg-[#7C3AED] border-[#8B5CF6] text-white"
                          : "bg-[#11131D] border-[#252A3D] text-[#8C95AD] hover:text-[#EEF1F8]"
                      }`}
                    >
                      {FX_LABEL[k]}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Wide Blue Export Button matching concept */}
        <button
          type="button"
          onClick={onOpenExport}
          disabled={!hasContent || S.exporting}
          className="w-full py-3 rounded-xl fcf-blue-btn text-sm font-bold text-white flex items-center justify-center gap-2 disabled:opacity-40 disabled:pointer-events-none shrink-0"
        >
          <Upload className="w-4 h-4" />
          Exportar
        </button>

        <input
          ref={fileRef}
          type="file"
          accept={MEDIA_FILE_ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) engine.addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
};

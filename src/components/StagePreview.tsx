import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Grid3x3,
  Maximize,
  Minimize,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Upload,
} from "lucide-react";
import { GuideMode, PreviewRes, clamp, engine, fmt } from "../engine/editorEngine";
import { MEDIA_FILE_ACCEPT } from "../engine/mediaFormats";
import type { AspectRatio, FitMode } from "../types/editor";

interface StagePreviewProps {
  onOpenProjects: () => void;
  onContextMenuStage: (e: React.MouseEvent) => void;
}

export const StagePreview: React.FC<StagePreviewProps> = ({
  onOpenProjects,
  onContextMenuStage,
}) => {
  const stageRef = useRef<HTMLElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [timeDisplay, setTimeDisplay] = useState(() => ({
    t: engine.S.t,
    total: engine.S.total,
  }));

  const S = engine.S;
  const hasContent = S.clips.length > 0 || S.texts.length > 0;
  const [dimW, dimH] = engine.dims(S.previewRes);

  useEffect(() => {
    engine.attachCanvas(cvRef.current);
    const unsub = engine.subscribeTime((t, total) => {
      setTimeDisplay((prev) =>
        Math.abs(prev.t - t) > 0.04 || prev.total !== total ? { t, total } : prev
      );
    });
    const ro = new ResizeObserver(() => engine.fitCanvas());
    if (viewRef.current) ro.observe(viewRef.current);
    const onFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      requestAnimationFrame(() => engine.fitCanvas());
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      unsub();
      ro.disconnect();
      document.removeEventListener("fullscreenchange", onFs);
      engine.attachCanvas(null);
    };
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      stageRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = cvRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * cv.width;
    const py = ((e.clientY - r.top) / r.height) * cv.height;

    if (engine.S.pick) {
      engine.pickChromaAt(px, py);
      return;
    }

    for (let i = engine.S.texts.length - 1; i >= 0; i--) {
      const t = engine.S.texts[i];
      const tk = engine.trackOf(t.tr);
      if (tk && (tk.hide || tk.lock)) continue;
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

    const c = engine.selClip();
    if (c && engine.clipKind(c) !== "audio" && engine.isActive(c, engine.S.t)) {
      const tk = engine.trackOf(c.tr);
      if (tk && (tk.lock || tk.hide)) return;
      const m0 = engine.xf(c, engine.S.t - c.s);
      engine.S.drag = {
        kind: "clip",
        id: c.id,
        x0: e.clientX,
        y0: e.clientY,
        vx: m0.x,
        vy: m0.y,
        moved: false,
      };
      cv.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = engine.S.drag;
    const cv = cvRef.current;
    if (!d || !cv) return;
    const r = cv.getBoundingClientRect();
    if (d.kind === "text") {
      const t = engine.S.texts.find((x) => x.id === d.id);
      if (!t) return;
      let nx = clamp((e.clientX - r.left) / r.width - (d.dx || 0), 0.03, 0.97);
      let ny = clamp((e.clientY - r.top) / r.height - (d.dy || 0), 0.04, 0.96);
      if (Math.abs(nx - 0.5) < 0.015) nx = 0.5;
      if (Math.abs(ny - 0.5) < 0.015) ny = 0.5;
      t.x = nx;
      t.y = ny;
      engine.notify();
    } else if (d.kind === "clip") {
      const c = engine.S.clips.find((x) => x.id === d.id);
      if (!c) return;
      if (!d.moved) {
        if (Math.hypot(e.clientX - (d.x0 || 0), e.clientY - (d.y0 || 0)) < 3) return;
        d.moved = true;
        engine.checkpoint();
      }
      engine.setMotion(c, "x", (d.vx || 0) + ((e.clientX - (d.x0 || 0)) / r.width) * 100);
      engine.setMotion(c, "y", (d.vy || 0) + ((e.clientY - (d.y0 || 0)) / r.height) * 100);
    }
  };

  const endDrag = () => {
    const d = engine.S.drag;
    engine.S.drag = null;
    if (d) engine.notify();
  };

  return (
    <section
      ref={stageRef}
      className="flex flex-col bg-[#11131D] border border-[#252A3D] rounded-xl min-h-0 overflow-hidden"
    >
      {/* Top Monitor Framing & Resolution Strip */}
      <div className="px-3 py-1.5 border-b border-[#252A3D] bg-[#0D0F17] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-[11px] text-[#8C95AD] whitespace-nowrap shrink-0">
          <span className="font-semibold text-[#EEF1F8]">Monitor</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular tabular-nums">
            {dimW}×{dimH}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-1 bg-[#171A27] border border-[#252A3D] rounded-md px-1.5 py-0.5">
            <Grid3x3 className={`w-3 h-3 ${S.guideMode !== "off" ? "text-[#38BDF8]" : "text-[#8C95AD]"}`} />
            <select
              value={S.guideMode}
              onChange={(e) => {
                const mode = e.target.value as GuideMode;
                engine.S.guideMode = mode;
                engine.S.safeZones = mode === "safe" || mode === "all";
                engine.notify();
              }}
              aria-label="Guias de enquadramento"
              className="bg-transparent text-[11px] text-[#EEF1F8] outline-none cursor-pointer"
            >
              <option value="off" className="bg-[#11131D]">Guias: Desligadas</option>
              <option value="thirds" className="bg-[#11131D]">Regra dos terços</option>
              <option value="safe" className="bg-[#11131D]">Área segura</option>
              <option value="center" className="bg-[#11131D]">Eixo central</option>
              <option value="all" className="bg-[#11131D]">Todas as guias</option>
            </select>
          </div>

          <select
            value={S.fit}
            onChange={(e) => {
              engine.S.fit = e.target.value as FitMode;
              engine.notify();
            }}
            aria-label="Enquadramento"
            title="Modo de enquadramento"
            className="bg-[#171A27] border border-[#252A3D] rounded-md px-2 py-0.5 text-[11px] text-[#EEF1F8] outline-none cursor-pointer"
          >
            <option value="contain">Ajustar</option>
            <option value="cover">Preencher</option>
            <option value="blur">Fundo borrado</option>
          </select>

          <select
            value={S.aspect}
            onChange={(e) => {
              engine.S.aspect = e.target.value as AspectRatio;
              engine.applySize();
              engine.notify();
            }}
            aria-label="Proporção"
            title="Proporção da tela"
            className="bg-[#171A27] border border-[#252A3D] rounded-md px-2 py-0.5 text-[11px] font-mono-tabular text-[#EEF1F8] outline-none cursor-pointer"
          >
            <option value="16:9">16:9</option>
            <option value="9:16">9:16</option>
            <option value="1:1">1:1</option>
            <option value="4:5">4:5</option>
            <option value="4:3">4:3</option>
            <option value="21:9">21:9</option>
          </select>

          <select
            value={S.previewRes}
            onChange={(e) => {
              engine.S.previewRes = Number(e.target.value) as PreviewRes;
              engine.applySize();
              engine.notify();
            }}
            aria-label="Resolução do preview"
            title="Resolução do preview em tempo real"
            className="bg-[#171A27] border border-[#252A3D] rounded-md px-2 py-0.5 text-[11px] font-mono-tabular text-[#38BDF8] outline-none cursor-pointer"
          >
            <option value={360}>360p</option>
            <option value="480">480p</option>
            <option value={720}>720p HD</option>
            <option value={1080}>1080p FHD</option>
          </select>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        ref={viewRef}
        onContextMenu={onContextMenuStage}
        className="flex-1 min-h-0 relative flex items-center justify-center bg-[#06070B] overflow-hidden"
      >
        <canvas
          ref={cvRef}
          width={1280}
          height={720}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={`block bg-black shadow-2xl rounded-sm touch-none ${
            S.pick ? "cursor-crosshair" : "cursor-default"
          }`}
        />

        {!hasContent && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none bg-[#06070B]/92">
            <div className="max-w-md flex flex-col items-center gap-3 pointer-events-auto">
              <h2 className="text-xl font-bold text-[#EEF1F8] tracking-tight" style={{ textWrap: "balance" }}>
                Crie. Edite. Compartilhe.
              </h2>
              <p className="text-xs text-[#8C95AD] leading-relaxed">
                Arraste vídeos, músicas ou imagens para cá. Do básico ao profissional em um só editor no seu navegador.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="fcf-grad-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-all shadow-md whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Escolher arquivos
                </button>
                <button
                  type="button"
                  onClick={onOpenProjects}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#8B5CF6]" />
                  Abrir projeto salvo
                </button>
              </div>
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
        )}

        {S.exporting && (
          <div className="absolute inset-0 bg-[#06070B]/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-6 text-center z-20">
            <div className="text-sm font-semibold text-[#EEF1F8]">
              Renderizando seu vídeo… mantenha esta aba aberta
            </div>
            <div className="text-xs text-[#8C95AD]">{S.expInfo}</div>
            <div className="text-xs font-mono-tabular font-medium text-[#38BDF8]">{S.expEta}</div>
            <div className="w-72 max-w-full h-2 rounded-full bg-[#171A27] overflow-hidden border border-[#252A3D]">
              <div
                className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] transition-all duration-150"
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
              className="mt-1 px-4 py-1.5 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8]"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>

      {/* Violet Scrubber Strip & Transport Controls */}
      <div className="px-3.5 pt-2 pb-2.5 border-t border-[#252A3D] bg-[#11131D] flex flex-col gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="font-mono-tabular tabular-nums text-[11px] text-[#EEF1F8] w-11">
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
            aria-label="Posição do vídeo"
            className="flex-1 h-1.5 bg-[#252A3D] rounded-lg appearance-none cursor-pointer"
          />
          <span className="font-mono-tabular tabular-nums text-[11px] text-[#8C95AD] w-11 text-right">
            {fmt(timeDisplay.total)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => engine.captureFrame()}
              disabled={!hasContent || S.exporting}
              title="Salvar quadro PNG"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] disabled:opacity-35 text-[#8C95AD] hover:text-[#EEF1F8] whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
              PNG
            </button>
            <button
              type="button"
              onClick={() => {
                engine.S.loop = !engine.S.loop;
                engine.notify();
              }}
              title="Repetir reprodução em loop"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                S.loop
                  ? "bg-[#7C3AED]/20 border-[#8B5CF6] text-[#C4B5FD]"
                  : "bg-[#171A27] hover:bg-[#1F2334] border-[#252A3D] text-[#8C95AD] hover:text-[#EEF1F8]"
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              Loop
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => engine.seek(0)}
              disabled={!hasContent}
              title="Início (Home)"
              className="p-1.5 rounded-md bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => engine.seek(engine.S.t - 1 / 30)}
              disabled={!hasContent}
              title="Voltar 1 quadro (←)"
              className="p-1.5 rounded-md bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => (S.playing ? engine.pause() : engine.play())}
              disabled={!hasContent}
              title="Reproduzir / Pausar (Espaço)"
              className="w-8 h-8 rounded-full fcf-grad-btn text-white disabled:opacity-35 flex items-center justify-center shadow shrink-0"
            >
              {S.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => engine.seek(engine.S.t + 1 / 30)}
              disabled={!hasContent}
              title="Avançar 1 quadro (→)"
              className="p-1.5 rounded-md bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => engine.seek(engine.S.total)}
              disabled={!hasContent}
              title="Fim (End)"
              className="p-1.5 rounded-md bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={S.playbackRate}
              onChange={(e) => {
                engine.S.playbackRate = parseFloat(e.target.value);
                engine.syncMedia();
                engine.notify();
              }}
              aria-label="Velocidade da prévia"
              title="Velocidade da reprodução no monitor"
              className="bg-[#171A27] border border-[#252A3D] rounded-md px-2 py-1 text-[11px] font-mono-tabular text-[#EEF1F8] outline-none cursor-pointer"
            >
              <option value={0.5}>0.5×</option>
              <option value={1}>1×</option>
              <option value={1.5}>1.5×</option>
              <option value={2}>2×</option>
            </select>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? "Sair da tela cheia (Esc)" : "Tela cheia"}
              className={`p-1.5 rounded-md border transition-colors ${
                isFullscreen
                  ? "bg-[#7C3AED]/20 border-[#8B5CF6] text-[#C4B5FD]"
                  : "bg-[#171A27] hover:bg-[#1F2334] border-[#252A3D] text-[#8C95AD] hover:text-[#EEF1F8]"
              }`}
            >
              {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

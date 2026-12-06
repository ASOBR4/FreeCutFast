import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bookmark,
  Captions,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Maximize2,
  Music,
  Plus,
  Scissors,
  Snowflake,
  Trash2,
  Type,
  Unlock,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  HDR,
  PXS_MAX,
  PXS_MIN,
  RH,
  clamp,
  engine,
  fmt,
  pxsToSlider,
  sliderToPxs,
} from "../engine/editorEngine";
import type { Clip, MediaItem, TextOverlay, Track } from "../types/editor";

interface WaveformProps {
  media: MediaItem;
  clip: Clip;
  width: number;
  height: number;
  color: string;
}

const WaveformCanvas: React.FC<WaveformProps> = React.memo(({ media, clip, width, height, color }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const cw = Math.min(4096, Math.max(1, Math.round(width)));

  useEffect(() => {
    const cvs = ref.current;
    if (!cvs || !media.peaks || !media.dur) return;
    const x = cvs.getContext("2d");
    if (!x) return;
    x.clearRect(0, 0, cw, height);
    const pk = media.peaks;
    const i0 = Math.floor((clip.a / media.dur) * pk.length);
    const i1 = Math.max(i0 + 1, Math.ceil((clip.b / media.dur) * pk.length));
    x.fillStyle = color;
    for (let px = 0; px < cw; px++) {
      const idx = clamp(i0 + Math.floor((px / cw) * (i1 - i0)), 0, pk.length - 1);
      const v = Math.min(1, pk[idx] * clip.vol);
      const bh = Math.max(2, v * height);
      x.fillRect(px, (height - bh) / 2, 1, bh);
    }
  }, [media.peaks, media.dur, clip.a, clip.b, clip.vol, cw, height, color]);

  return (
    <canvas
      ref={ref}
      width={cw}
      height={height}
      style={{ width: `${width}px`, height: `${height}px` }}
      className="absolute left-0 bottom-0 pointer-events-none opacity-85"
    />
  );
});

interface TimelinePanelProps {
  height: number;
  onChangeHeight: (h: number) => void;
  onOpenCaptions: () => void;
  onContextMenuItem: (e: React.MouseEvent, id: string, timeAtPointer: number) => void;
  onContextMenuLane: (e: React.MouseEvent, timeAtPointer: number) => void;
}

function tickStep(pxs: number): number {
  for (const s of [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600]) {
    if (s * pxs >= 85) return s;
  }
  return 1200;
}

function tickLabel(t: number): string {
  t = Math.max(0, Math.round(t));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(h)}:${p(m)}:${p(s)}`;
}

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  height,
  onChangeHeight,
  onOpenCaptions,
  onContextMenuItem,
  onContextMenuLane,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const [vw, setVw] = useState(800);
  const [splitActive, setSplitActive] = useState(false);

  const S = engine.S;
  const sc = engine.selClip();
  const hasClips = S.clips.length > 0;
  const hasTexts = S.texts.length > 0;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const upd = () => setVw(Math.max(200, el.clientWidth - HDR));
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const updateHead = (t: number) => {
      const x = t * engine.S.pxs;
      if (headRef.current) {
        headRef.current.style.transform = `translateX(${HDR + x}px)`;
      }
      const scEl = scrollRef.current;
      if (scEl && engine.S.playing) {
        if (x > scEl.scrollLeft + scEl.clientWidth - HDR - 40) scEl.scrollLeft = x;
        else if (x < scEl.scrollLeft) scEl.scrollLeft = Math.max(0, x - 40);
      }
    };
    updateHead(engine.S.t);
    return engine.subscribeTime((t) => updateHead(t));
  }, [S.pxs]);

  const laneW = Math.max(S.total * S.pxs + Math.round(vw * 0.8), vw);
  const step = tickStep(S.pxs);
  const minor = step / 5;

  const spanSeconds = Math.max(0.1, vw / S.pxs);
  const zoomLabel =
    spanSeconds >= 60
      ? (spanSeconds / 60).toFixed(1) + " min"
      : (spanSeconds < 10 ? spanSeconds.toFixed(1) : Math.round(spanSeconds)) + " s";

  const applyZoom = (np: number, anchorT?: number, anchorX?: number) => {
    const scEl = scrollRef.current;
    np = clamp(np, PXS_MIN, PXS_MAX);
    let aT = anchorT;
    let aX = anchorX;
    if (aT == null && scEl) {
      const px = S.t * S.pxs - scEl.scrollLeft,
        w = scEl.clientWidth - HDR;
      if (px >= 0 && px <= w) {
        aT = S.t;
        aX = px;
      } else {
        aX = w / 2;
        aT = (scEl.scrollLeft + aX) / S.pxs;
      }
    }
    engine.setZoom(np);
    if (scEl && aT != null && aX != null) {
      requestAnimationFrame(() => {
        scEl.scrollLeft = Math.max(0, aT! * np - aX!);
      });
    }
  };

  const fitRange = (a: number, b: number) => {
    const w = Math.max(100, vw - 40),
      len = Math.max(0.5, b - a);
    const np = clamp(w / len, PXS_MIN, PXS_MAX);
    engine.setZoom(np);
    if (scrollRef.current) {
      const scEl = scrollRef.current;
      requestAnimationFrame(() => {
        scEl.scrollLeft = Math.max(0, a * np - 20);
      });
    }
  };

  const fitAll = () => {
    engine.layout();
    fitRange(0, Math.max(engine.S.total, 2));
  };

  const timeAtX = (clientX: number) => {
    const r = innerRef.current?.getBoundingClientRect();
    if (!r) return 0;
    return (clientX - r.left - HDR) / engine.S.pxs;
  };

  const trackAt = (y: number, kinds: Array<"t" | "v" | "a">): Track | null => {
    const lanes = document.querySelectorAll<HTMLElement>(".fcf-lane[data-tr]");
    for (const l of lanes) {
      const r = l.getBoundingClientRect();
      if (y >= r.top && y <= r.bottom) {
        const tk = engine.trackOf(l.dataset.tr || "");
        return tk && kinds.includes(tk.kind) ? tk : null;
      }
    }
    return null;
  };

  const snapPts = (excl: Array<Clip | TextOverlay>) => {
    const p = [0, engine.S.t];
    for (const m of engine.S.markers) p.push(m.t);
    for (const c of engine.S.clips) {
      if (excl.includes(c)) continue;
      p.push(c.s, engine.clipEnd(c));
    }
    for (const t of engine.S.texts) {
      if (excl.includes(t)) continue;
      p.push(t.start, t.end);
    }
    return p;
  };

  const snapEdges = (edges: number[], excl: Array<Clip | TextOverlay>) => {
    if (!engine.S.snap) return 0;
    const th = 10 / engine.S.pxs,
      pts = snapPts(excl);
    let best = 0,
      bd = th;
    for (const e of edges) {
      for (const q of pts) {
        const d = q - e;
        if (Math.abs(d) < bd) {
          bd = Math.abs(d);
          best = d;
        }
      }
    }
    return best;
  };

  const dragStart = (
    e: React.PointerEvent,
    onmove: (dt: number, ev: PointerEvent) => void,
    onend?: () => void,
    onclick?: () => void
  ) => {
    e.preventDefault();
    const x0 = e.clientX,
      y0 = e.clientY;
    let moved = false;
    const mv = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return;
      if (!moved) {
        moved = true;
        engine.checkpoint();
      }
      onmove((ev.clientX - x0) / engine.S.pxs, ev);
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (moved) {
        engine.relayout();
        onend?.();
      } else {
        onclick?.();
      }
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const moveGroup = (e: React.PointerEvent, anchor: Clip | TextOverlay, type: "clip" | "text") => {
    const items = engine
      .selItems()
      .map((o) => o.it)
      .filter((x) => {
        const tk = engine.trackOf(x.tr);
        return !(tk && tk.lock);
      });
    if (!items.length) return;
    const isClip = (x: Clip | TextOverlay): x is Clip => "s" in x;
    const len = (x: Clip | TextOverlay) => (isClip(x) ? engine.clipLen(x) : x.end - x.start);
    const getS = (x: Clip | TextOverlay) => (isClip(x) ? x.s : x.start);
    const setS = (x: Clip | TextOverlay, v: number) => {
      if (isClip(x)) x.s = v;
      else {
        const l = x.end - x.start;
        x.start = v;
        x.end = v + l;
      }
    };
    const s0 = new Map(items.map((x) => [x.id, getS(x)])),
      minS = Math.min(...s0.values()),
      maxE = Math.max(...items.map((x) => s0.get(x.id)! + len(x)));
    dragStart(
      e,
      (d) => {
        let sh = Math.max(-minS, d);
        sh += snapEdges([minS + sh, maxE + sh], items);
        sh = Math.max(-minS, sh);
        for (const x of items) setS(x, s0.get(x.id)! + sh);
        engine.notify();
      },
      undefined,
      () => engine.select(type, anchor.id)
    );
  };

  const startMoveClip = (e: React.PointerEvent, c: Clip) => {
    e.stopPropagation();
    if (e.button === 2) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      e.preventDefault();
      engine.toggleSel(c.id);
      return;
    }
    engine.normalizeSel();
    if (S.msel.length > 1 && S.msel.includes(c.id)) {
      moveGroup(e, c, "clip");
      return;
    }
    if (!S.sel || S.sel.id !== c.id || S.msel.length !== 1) engine.select("clip", c.id);
    const tk0 = engine.trackOf(c.tr);
    if (tk0 && tk0.lock) return;
    const s0 = c.s,
      len = engine.clipLen(c);
    dragStart(e, (d, ev) => {
      let ns = Math.max(0, s0 + d);
      ns += snapEdges([ns, ns + len], [c]);
      c.s = Math.max(0, ns);
      const tk = trackAt(ev.clientY, ["v", "a"]);
      if (tk && !tk.lock && engine.trackOK(c, tk)) c.tr = tk.id;
      engine.notify();
    });
  };

  const startTrimClip = (e: React.PointerEvent, c: Clip, side: "l" | "r") => {
    e.stopPropagation();
    if (!S.sel || S.sel.id !== c.id) engine.select("clip", c.id);
    const tk0 = engine.trackOf(c.tr);
    if (tk0 && tk0.lock) return;
    const a0 = c.a,
      b0 = c.b,
      s0 = c.s,
      m = engine.mediaOf(c),
      end0 = engine.clipEnd(c);
    dragStart(e, (d) => {
      if (side === "l") {
        let ns = s0 + d;
        ns += snapEdges([ns], [c]);
        const na = clamp(a0 + (ns - s0) * c.spd, 0, b0 - 0.1 * c.spd);
        c.a = na;
        c.s = s0 + (na - a0) / c.spd;
      } else {
        let ne = end0 + d;
        ne += snapEdges([ne], [c]);
        const mx = m && m.kind === "image" ? 1e6 : m ? m.dur : 1e6;
        c.b = clamp(a0 + (ne - s0) * c.spd, a0 + 0.1 * c.spd, mx);
      }
      engine.notify();
    });
  };

  const startMoveText = (e: React.PointerEvent, t: TextOverlay) => {
    e.stopPropagation();
    if (e.button === 2) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      e.preventDefault();
      engine.toggleSel(t.id);
      return;
    }
    engine.normalizeSel();
    if (S.msel.length > 1 && S.msel.includes(t.id)) {
      moveGroup(e, t, "text");
      return;
    }
    if (!S.sel || S.sel.id !== t.id || S.msel.length !== 1) engine.select("text", t.id);
    const tk0 = engine.trackOf(t.tr);
    if (tk0 && tk0.lock) return;
    const s0 = t.start,
      len = t.end - t.start;
    dragStart(e, (d, ev) => {
      let ns = Math.max(0, s0 + d);
      ns += snapEdges([ns, ns + len], [t]);
      ns = Math.max(0, ns);
      t.start = ns;
      t.end = ns + len;
      const tk = trackAt(ev.clientY, ["t"]);
      if (tk && !tk.lock) t.tr = tk.id;
      engine.notify();
    });
  };

  const startTrimText = (e: React.PointerEvent, t: TextOverlay, side: "l" | "r") => {
    e.stopPropagation();
    if (!S.sel || S.sel.id !== t.id) engine.select("text", t.id);
    const tk0 = engine.trackOf(t.tr);
    if (tk0 && tk0.lock) return;
    const s0 = t.start,
      e0 = t.end;
    dragStart(e, (d) => {
      if (side === "l") {
        let v = s0 + d;
        v += snapEdges([v], [t]);
        t.start = clamp(v, 0, t.end - 0.2);
      } else {
        let v = e0 + d;
        v += snapEdges([v], [t]);
        t.end = Math.max(t.start + 0.2, v);
      }
      engine.notify();
    });
  };

  const scrubStart = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    e.preventDefault();
    const go = (ev: MouseEvent | React.PointerEvent) => engine.seek(Math.max(0, timeAtX(ev.clientX)));
    go(e);
    const up = () => {
      window.removeEventListener("pointermove", go);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", go);
    window.addEventListener("pointerup", up);
  };

  const laneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) return;
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    const x0 = e.clientX,
      y0 = e.clientY,
      add = e.ctrlKey || e.metaKey || e.shiftKey,
      base = add ? S.msel.slice() : [];
    let box: HTMLDivElement | null = null,
      moved = false,
      ids = base;
    const mv = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      moved = true;
      if (!box) {
        box = document.createElement("div");
        box.style.cssText =
          "position:fixed;border:1px solid #8b5cf6;background:rgba(139,92,246,0.16);pointer-events:none;z-index:50;border-radius:4px";
        document.body.append(box);
      }
      const L = Math.min(x0, ev.clientX),
        T = Math.min(y0, ev.clientY),
        R = Math.max(x0, ev.clientX),
        B = Math.max(y0, ev.clientY);
      box.style.left = L + "px";
      box.style.top = T + "px";
      box.style.width = R - L + "px";
      box.style.height = B - T + "px";
      ids = base.slice();
      for (const el of document.querySelectorAll<HTMLElement>(".fcf-blk[data-id]")) {
        const r = el.getBoundingClientRect(),
          id = el.dataset.id || "";
        const hit = r.right >= L && r.left <= R && r.bottom >= T && r.top <= B;
        if (hit && !ids.includes(id)) ids.push(id);
      }
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (box) box.remove();
      if (moved) {
        if (ids.length) engine.setSel(ids);
        else engine.select(null);
      } else {
        engine.seek(Math.max(0, timeAtX(ev.clientX)));
        if (!add && S.sel) engine.select(null);
      }
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const rulerTicks = useMemo(() => {
    const arr: Array<{ left: number; label?: string }> = [];
    for (let k = 0; k * minor * S.pxs < laneW; k++) {
      const t = k * minor;
      if (k % 5 === 0) arr.push({ left: t * S.pxs, label: tickLabel(t) });
      else if (minor * S.pxs >= 7) arr.push({ left: t * S.pxs });
    }
    return arr;
  }, [minor, S.pxs, laneW]);

  return (
    <section
      style={{ height: `${height}px` }}
      className="relative flex flex-col bg-[#11131D] border border-[#252A3D] rounded-xl overflow-hidden shrink-0"
    >
      <div
        onPointerDown={(e) => {
          e.preventDefault();
          const y0 = e.clientY,
            h0 = height;
          setSplitActive(true);
          const mv = (ev: PointerEvent) =>
            onChangeHeight(clamp(h0 + (y0 - ev.clientY), 190, Math.round(window.innerHeight * 0.72)));
          const up = () => {
            setSplitActive(false);
            window.removeEventListener("pointermove", mv);
            window.removeEventListener("pointerup", up);
          };
          window.addEventListener("pointermove", mv);
          window.addEventListener("pointerup", up);
        }}
        title="Arraste para redimensionar a linha do tempo"
        className={`h-1.5 w-full cursor-ns-resize transition-colors shrink-0 ${
          splitActive ? "bg-[#8B5CF6]" : "hover:bg-[#8B5CF6]/50"
        }`}
      />

      {/* Timeline Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-[#252A3D] bg-[#11131D] shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => engine.splitAtHead()}
            disabled={!hasClips}
            title="Dividir no cursor (S)"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]"
          >
            <Scissors className="w-3.5 h-3.5 text-[#38BDF8]" />
            Cortar
          </button>
          <button
            type="button"
            onClick={() => engine.duplicateSel()}
            disabled={!S.sel}
            title="Duplicar (D)"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]"
          >
            <Copy className="w-3.5 h-3.5" />
            Duplicar
          </button>
          <button
            type="button"
            onClick={() => engine.deleteSel(false)}
            disabled={!S.sel}
            title="Excluir (Delete)"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#171A27] hover:border-rose-500 hover:text-rose-400 border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Excluir
          </button>
          <button
            type="button"
            onClick={() => engine.deleteSel(true)}
            disabled={!sc && S.msel.length < 2}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#171A27] hover:border-rose-500 hover:text-rose-400 border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]"
          >
            Fechar espaço
          </button>

          <div className="h-4 w-px bg-[#252A3D] mx-0.5" />

          <button
            type="button"
            onClick={() => engine.separateAudio()}
            disabled={!(sc && engine.clipKind(sc) === "video")}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]"
          >
            <Music className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">Separar áudio</span>
          </button>

          <button
            type="button"
            onClick={() => engine.addText()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8]"
          >
            <Type className="w-3.5 h-3.5 text-[#8B5CF6]" />
            + Texto
          </button>

          <button
            type="button"
            onClick={onOpenCaptions}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8]"
          >
            <Captions className="w-3.5 h-3.5 text-[#38BDF8]" />
            Legendas
          </button>

          <button
            type="button"
            onClick={() => engine.freezeFrame()}
            disabled={!hasClips}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]"
          >
            <Snowflake className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Congelar</span>
          </button>

          <button
            type="button"
            onClick={() => engine.addMarkerAt()}
            title="Marcador (M)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8]"
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-400" />
          </button>

          <button
            type="button"
            onClick={() => {
              engine.S.snap = !engine.S.snap;
              engine.notify();
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border whitespace-nowrap shrink-0 ${
              S.snap
                ? "bg-[#7C3AED]/20 border-[#8B5CF6] text-[#C4B5FD]"
                : "bg-[#171A27] border-[#252A3D] text-[#8C95AD]"
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            Ímã
          </button>

          <div className="h-4 w-px bg-[#252A3D] mx-0.5 hidden xl:block" />

          <div className="hidden xl:flex items-center gap-1">
            <button
              type="button"
              onClick={() => engine.addTrack("v")}
              title="Adicionar nova faixa de vídeo (V4, V5…)"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#CBD5E1] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3 text-[#8B5CF6]" />
              Vídeo
            </button>
            <button
              type="button"
              onClick={() => engine.addTrack("a")}
              title="Adicionar nova faixa de áudio (A3, A4…)"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#CBD5E1] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3 text-emerald-400" />
              Áudio
            </button>
            <button
              type="button"
              onClick={() => engine.addTrack("t")}
              title="Adicionar nova camada de texto"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#CBD5E1] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3 text-[#38BDF8]" />
              Texto
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => applyZoom(S.pxs / 1.5)} className="p-1 rounded-md bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={0}
            max={100}
            step={0.5}
            value={pxsToSlider(S.pxs)}
            onChange={(e) => applyZoom(sliderToPxs(parseFloat(e.target.value)))}
            className="w-24 h-1.5 bg-[#252A3D] rounded-lg appearance-none cursor-pointer"
          />
          <button type="button" onClick={() => applyZoom(S.pxs * 1.5)} className="p-1 rounded-md bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-tabular text-[11px] text-[#8C95AD] w-12 text-center">
            {zoomLabel}
          </span>
          <button type="button" onClick={fitAll} disabled={!hasClips && !hasTexts} className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]">
            <Maximize2 className="w-3 h-3" />
            Tudo
          </button>
        </div>
      </div>

      {/* Tracks Area */}
      <div
        ref={scrollRef}
        onWheel={(e) => {
          if (!(e.ctrlKey || e.metaKey)) return;
          e.preventDefault();
          const scEl = scrollRef.current;
          if (!scEl) return;
          const r = scEl.getBoundingClientRect(),
            ax = Math.max(0, e.clientX - r.left - HDR),
            at = (scEl.scrollLeft + ax) / S.pxs;
          applyZoom(S.pxs * Math.exp(-e.deltaY * 0.002), at, ax);
        }}
        className="flex-1 min-h-0 overflow-auto relative bg-[#0B0D14]"
      >
        <div ref={innerRef} style={{ width: `${HDR + laneW}px` }} className="relative min-h-full">
          {/* Time Ruler */}
          <div className="flex w-max min-w-full border-b border-[#252A3D]" style={{ height: "26px" }}>
            <div style={{ width: `${HDR}px` }} className="sticky left-0 z-20 shrink-0 bg-[#11131D] border-r border-[#252A3D]" />
            <div onPointerDown={scrubStart} style={{ width: `${laneW}px` }} className="relative shrink-0 bg-[#141724] cursor-col-resize select-none">
              {rulerTicks.map((tk, i) =>
                tk.label ? (
                  <div key={i} style={{ left: `${tk.left}px` }} className="absolute top-0 bottom-0 border-l border-[#2B3147] pl-1.5 pt-0.5 text-[10px] font-mono-tabular text-[#8C95AD] pointer-events-none">
                    {tk.label}
                  </div>
                ) : (
                  <div key={i} style={{ left: `${tk.left}px` }} className="absolute bottom-0 h-2 border-l border-[#22273A] pointer-events-none" />
                )
              )}
              {S.markers.map((mk, idx) => (
                <div
                  key={idx}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (e.shiftKey) {
                      engine.checkpoint();
                      engine.S.markers.splice(idx, 1);
                      engine.notify();
                    } else engine.seek(mk.t);
                  }}
                  style={{
                    left: `${mk.t * S.pxs}px`,
                    marginLeft: "-5px",
                    borderLeft: "5px solid transparent",
                    borderRight: "5px solid transparent",
                    borderTop: "11px solid #f59e0b",
                  }}
                  className="absolute top-3.5 w-0 h-0 cursor-pointer z-10"
                />
              ))}
            </div>
          </div>

          {S.tracks.map((tk) => {
            const trackVol = tk.vol != null ? tk.vol : 1;
            const canRemove =
              tk.id !== "CC" &&
              tk.id !== "V1" &&
              tk.id !== "A1" &&
              tk.id !== "T1" &&
              !S.clips.some((c) => c.tr === tk.id) &&
              !S.texts.some((t) => t.tr === tk.id);
            return (
            <div key={tk.id} className="flex w-max min-w-full border-b border-[#1D2130]" style={{ height: `${RH[tk.kind]}px` }}>
              {/* Track Header with eye, mute, lock & track volume */}
              <div
                style={{ width: `${HDR}px` }}
                className="sticky left-0 z-20 shrink-0 bg-[#11131D] border-r border-[#252A3D] flex flex-col justify-center gap-0.5 px-2 py-1 text-[11px] font-medium text-[#8C95AD]"
              >
                <div className="flex items-center gap-0.5">
                  <span className={`flex-1 truncate ${tk.hide ? "line-through opacity-50" : "text-[#CBD5E1]"}`}>
                    {tk.name}
                  </span>
                  {tk.kind !== "a" && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        engine.checkpoint();
                        tk.hide = !tk.hide;
                        engine.notify();
                      }}
                      title={tk.hide ? "Mostrar faixa" : "Ocultar faixa"}
                      className={`p-0.5 rounded ${tk.hide ? "text-rose-400" : "text-[#8C95AD] hover:text-[#EEF1F8]"}`}
                    >
                      {tk.hide ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                  )}
                  {tk.kind !== "t" && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        engine.checkpoint();
                        tk.mute = !tk.mute;
                        engine.syncMedia();
                        engine.notify();
                      }}
                      title={tk.mute ? "Ativar som da faixa" : "Silenciar faixa"}
                      className={`p-0.5 rounded ${tk.mute ? "text-rose-400" : "text-[#8C95AD] hover:text-[#EEF1F8]"}`}
                    >
                      {tk.mute ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      engine.checkpoint();
                      tk.lock = !tk.lock;
                      engine.notify();
                    }}
                    title={tk.lock ? "Desbloquear faixa" : "Bloquear faixa"}
                    className={`p-0.5 rounded ${tk.lock ? "text-amber-400" : "text-[#8C95AD] hover:text-[#EEF1F8]"}`}
                  >
                    {tk.lock ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                  {canRemove && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        engine.removeTrack(tk.id);
                      }}
                      title="Remover faixa vazia"
                      className="p-0.5 rounded text-[#64748B] hover:text-rose-400"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {tk.kind !== "t" && (
                  <div
                    className="flex items-center gap-1.5"
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <input
                      type="range"
                      min={0}
                      max={150}
                      step={5}
                      value={Math.round(trackVol * 100)}
                      onChange={(e) => {
                        tk.vol = parseInt(e.target.value, 10) / 100;
                        engine.syncMedia();
                        engine.notify();
                      }}
                      title={`Volume da faixa ${tk.name}: ${Math.round(trackVol * 100)}%`}
                      className="flex-1 h-1 bg-[#252A3D] rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="font-mono-tabular tabular-nums text-[9px] text-[#8C95AD] w-7 text-right">
                      {tk.mute ? "0%" : `${Math.round(trackVol * 100)}%`}
                    </span>
                  </div>
                )}
              </div>

              <div
                data-tr={tk.id}
                onPointerDown={laneDown}
                onContextMenu={(e) => {
                  if (e.target !== e.currentTarget) return;
                  e.preventDefault();
                  onContextMenuLane(e, Math.max(0, timeAtX(e.clientX)));
                }}
                style={{
                  width: `${laneW}px`,
                  backgroundImage: tk.lock
                    ? "repeating-linear-gradient(-45deg, rgba(245,158,11,0.06) 0 6px, transparent 6px 12px)"
                    : undefined,
                }}
                className={`fcf-lane relative shrink-0 ${tk.hide ? "opacity-45" : ""}`}
              >
                {/* Text / Caption Blocks */}
                {tk.kind === "t" &&
                  S.texts
                    .filter((t) => t.tr === tk.id)
                    .map((t) => {
                      const sel = S.msel.includes(t.id);
                      const w = Math.max(10, (t.end - t.start) * S.pxs);
                      return (
                        <div
                          key={t.id}
                          data-id={t.id}
                          onPointerDown={(e) => startMoveText(e, t)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onContextMenuItem(e, t.id, Math.max(0, timeAtX(e.clientX)));
                          }}
                          style={{ left: `${t.start * S.pxs}px`, width: `${w}px` }}
                          className={`fcf-blk absolute top-1 bottom-1 rounded-md px-2.5 flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap select-none cursor-grab border overflow-hidden ${
                            sel
                              ? "bg-[#8B5CF6] border-white text-white shadow-md z-10"
                              : "bg-[#6D28D9] border-[#8B5CF6]/40 text-[#EDE9FE]"
                          }`}
                        >
                          <div onPointerDown={(e) => startTrimText(e, t, "l")} className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize bg-white/20 hover:bg-white/40 z-10" />
                          <div onPointerDown={(e) => startTrimText(e, t, "r")} className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize bg-white/20 hover:bg-white/40 z-10" />
                          <span className="font-bold opacity-80">T</span>
                          <span className="truncate">{t.text.split("\n")[0]}</span>
                        </div>
                      );
                    })}

                {/* Video / Audio Clips */}
                {tk.kind !== "t" &&
                  S.clips
                    .filter((c) => c.tr === tk.id)
                    .map((c) => {
                      const m = engine.mediaOf(c);
                      const len = engine.clipLen(c);
                      const sel = S.msel.includes(c.id);
                      const w = Math.max(8, len * S.pxs);
                      const isA = tk.kind === "a";
                      const isA2 = tk.id === "A2";
                      const muted = c.mute || tk.mute;
                      const overlapPrev = S.clips.some(
                        (d) =>
                          d !== c &&
                          d.tr === c.tr &&
                          d.s < c.s &&
                          engine.clipEnd(d) > c.s + 0.02
                      );
                      const hasColorOrFx =
                        c.fx !== "none" ||
                        (c.sharp || 0) > 0 ||
                        c.ck.on ||
                        c.gl > 0 ||
                        c.vig > 0 ||
                        Math.abs(c.exp || 0) > 0.01;
                      return (
                        <div
                          key={c.id}
                          data-id={c.id}
                          onPointerDown={(e) => startMoveClip(e, c)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onContextMenuItem(e, c.id, Math.max(0, timeAtX(e.clientX)));
                          }}
                          style={{ left: `${c.s * S.pxs}px`, width: `${w}px` }}
                          className={`fcf-blk absolute top-1 bottom-1 rounded-md px-2.5 py-0.5 select-none cursor-grab border overflow-hidden ${
                            muted ? "opacity-55" : ""
                          } ${
                            isA
                              ? isA2
                                ? sel
                                  ? "bg-[#0284C7] border-white text-white shadow-md z-10"
                                  : "bg-[#075985] border-[#38BDF8]/40 text-[#E0F2FE]"
                                : sel
                                ? "bg-[#059669] border-white text-white shadow-md z-10"
                                : "bg-[#065F46] border-[#34D399]/40 text-[#D1FAE5]"
                              : sel
                              ? "bg-[#3B4268] border-[#8B5CF6] text-white shadow-md z-10"
                              : "bg-[#232842] border-[#384066] text-[#E2E8F0]"
                          }`}
                        >
                          {m && m.peaks && w > 8 && (
                            <WaveformCanvas
                              media={m}
                              clip={c}
                              width={w}
                              height={isA ? RH.a - 10 : Math.round((RH.v - 10) * 0.5)}
                              color={isA2 ? "rgba(125, 211, 252, 0.85)" : "rgba(110, 231, 183, 0.85)"}
                            />
                          )}
                          <div onPointerDown={(e) => startTrimClip(e, c, "l")} className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize bg-white/20 hover:bg-white/40 z-20" />
                          <div onPointerDown={(e) => startTrimClip(e, c, "r")} className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize bg-white/20 hover:bg-white/40 z-20" />
                          <div className="relative z-10 flex flex-col justify-center h-full pointer-events-none">
                            <span className="text-[11px] font-medium truncate drop-shadow-sm">{c.name}</span>
                            <span className="text-[10px] font-mono-tabular tabular-nums opacity-80 truncate">
                              {fmt(len)}
                              {Math.abs(c.vol - 1) > 0.02 && !muted ? ` · ${Math.round(c.vol * 100)}%` : ""}
                              {muted ? " · mudo" : ""}
                              {hasColorOrFx ? " · fx" : ""}
                              {c.kf.length > 0 ? ` · ${c.kf.length} kf` : ""}
                            </span>
                          </div>
                          {overlapPrev && !isA && w > 24 && (
                            <div
                              title={`Transição ativa: ${c.trans}`}
                              className="absolute left-1.5 top-1 z-20 inline-flex items-center gap-0.5 px-1 rounded bg-[#7C3AED] text-[9px] text-white font-semibold pointer-events-none"
                            >
                              <ArrowLeftRight className="w-2.5 h-2.5" />
                            </div>
                          )}
                          {!isA &&
                            c.kf.map((k, idx) => {
                              const activeKf = Math.abs(engine.S.t - (c.s + k.t)) < 0.05;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  title={`Ir para keyframe (${fmt(c.s + k.t)})`}
                                  onPointerDown={(e) => {
                                    e.stopPropagation();
                                    engine.select("clip", c.id);
                                    engine.seek(c.s + k.t);
                                  }}
                                  style={{ left: `${k.t * S.pxs}px` }}
                                  className={`absolute bottom-1 w-2.5 h-2.5 -ml-1.25 rotate-45 border z-20 cursor-pointer transition-transform ${
                                    activeKf
                                      ? "bg-[#38BDF8] border-white scale-125"
                                      : "bg-amber-300 border-amber-900 hover:scale-110"
                                  }`}
                                />
                              );
                            })}
                        </div>
                      );
                    })}
              </div>
            </div>
          );
          })}

          {S.range && (
            <div
              style={{
                left: `${HDR + Math.max(0, S.range.a) * S.pxs}px`,
                width: `${Math.max(4, (S.range.b - S.range.a) * S.pxs)}px`,
              }}
              className="absolute top-0 bottom-0 pointer-events-none z-10 bg-[#8B5CF6]/12 border-l-2 border-r-2 border-[#8B5CF6]"
            >
              <span className="absolute top-0.5 left-1 text-[10px] font-mono-tabular font-semibold bg-[#8B5CF6] text-white px-1.5 rounded">
                Trecho {fmt(S.range.b - S.range.a)}
              </span>
            </div>
          )}

          {/* Violet-White Playhead matching concept */}
          <div ref={headRef} style={{ transform: `translateX(${HDR + S.t * S.pxs}px)` }} className="absolute top-0 bottom-0 left-0 w-0 pointer-events-none z-30">
            <div className="absolute -left-px top-2 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(139,92,246,0.9)]" />
            <div className="absolute -left-1.5 top-0.5 w-3 h-3 rounded-full bg-[#8B5CF6] border-2 border-white shadow" />
          </div>
        </div>
      </div>
    </section>
  );
};

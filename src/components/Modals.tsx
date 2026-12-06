import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Captions,
  Circle,
  Download,
  FilePlus,
  FolderOpen,
  HardDrive,
  Mic,
  Monitor,
  Save,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import {
  CAP_PRESETS,
  FPS_LIST,
  Q_LIST,
  RES_LIST,
  durTxt,
  engine,
  fmt,
  nid,
  safeName,
} from "../engine/editorEngine";
import {
  VIDEO_CODECS,
  VIDEO_FORMATS,
  getBestCodecForFormat,
  getCodecSpec,
  getCompatibleCodecs,
  getFormatSpec,
} from "../engine/mediaFormats";
import type {
  CaptionAnim,
  CaptionStyle,
  CaptionWord,
  SavedProjectMeta,
  TextAlign,
  TextCase,
  VideoCodecId,
  VideoFormatId,
} from "../types/editor";

/* ==================== 1. MODAL SALVAR / PROJETOS ==================== */
interface ProjectModalProps {
  initialTab: "save" | "open";
  onClose: () => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({ initialTab, onClose }) => {
  const [tab, setTab] = useState<"save" | "open">(initialTab);
  const [projName, setProjName] = useState(engine.S.projectName);
  const [projects, setProjects] = useState<SavedProjectMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const list = await engine.getSavedProjectsList();
      setProjects(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleSaveLocal = async (asNew = false) => {
    setBusy(true);
    const ok = asNew
      ? await engine.saveProjectAsNew(projName)
      : await engine.saveCurrentProject(projName);
    setBusy(false);
    if (ok) await refresh();
  };

  const handleDownloadJson = async () => {
    setBusy(true);
    await engine.downloadProjectFile(projName);
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#11131D] border border-[#252A3D] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252A3D]">
          <h3 className="text-base font-bold text-[#E7ECF3]">Projetos — FreeCutFast</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#8A96A8] hover:text-[#E7ECF3] hover:bg-[#171A27]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-[#252A3D] bg-[#101319]">
          <button
            type="button"
            onClick={() => setTab("save")}
            className={`py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              tab === "save"
                ? "border-[#8B5CF6] text-[#8B5CF6] bg-[#11131D]"
                : "border-transparent text-[#8A96A8] hover:text-[#E7ECF3]"
            }`}
          >
            Salvar projeto atual
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("open");
              refresh();
            }}
            className={`py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              tab === "open"
                ? "border-[#8B5CF6] text-[#8B5CF6] bg-[#11131D]"
                : "border-transparent text-[#8A96A8] hover:text-[#E7ECF3]"
            }`}
          >
            Abrir / Gerenciar ({projects.length})
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-4">
          {tab === "save" ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#8A96A8]">Nome do projeto</label>
                <input
                  type="text"
                  maxLength={60}
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  className="bg-[#171A27] border border-[#252A3D] focus:border-[#8B5CF6] rounded-lg px-3 py-2 text-sm text-[#E7ECF3] outline-none"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#171A27] border border-[#252A3D] flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#E7ECF3]">
                    <HardDrive className="w-4 h-4 text-[#8B5CF6]" />
                    Salvar neste navegador
                  </div>
                  <p className="text-[11px] text-[#8A96A8] leading-relaxed">
                    Guarda a linha do tempo, legendas, efeitos e os arquivos de vídeo/áudio localmente no navegador para continuar depois.
                  </p>
                  <div className="flex flex-col gap-1.5 mt-auto pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveLocal(false)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold fcf-grad-btn text-white transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Salvar projeto
                    </button>
                    {engine.S.lastSavedAt && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSaveLocal(true)}
                        className="w-full py-1.5 px-3 rounded-lg text-xs font-medium bg-[#11131D] hover:bg-[#222834] border border-[#252A3D] text-[#E7ECF3]"
                      >
                        Salvar como nova cópia
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#171A27] border border-[#252A3D] flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#E7ECF3]">
                    <Download className="w-4 h-4 text-[#8B5CF6]" />
                    Baixar arquivo (.freecut)
                  </div>
                  <p className="text-[11px] text-[#8A96A8] leading-relaxed">
                    Gera um arquivo de backup do projeto para guardar no computador ou abrir em outro dispositivo.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDownloadJson}
                    className="mt-auto w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium bg-[#11131D] hover:bg-[#222834] border border-[#252A3D] text-[#E7ECF3]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar .freecut.json
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => importFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#222834] border border-[#252A3D] text-[#E7ECF3]"
                >
                  <Upload className="w-3.5 h-3.5 text-[#8B5CF6]" />
                  Importar arquivo .freecut.json
                </button>
                <input
                  ref={importFileRef}
                  type="file"
                  accept=".json,.freecut"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const ok = await engine.importProjectFile(f);
                      if (ok) onClose();
                    }
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    engine.newBlankProject();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#222834] border border-[#252A3D] text-[#8A96A8] hover:text-[#E7ECF3]"
                >
                  <FilePlus className="w-3.5 h-3.5" />
                  Novo projeto em branco
                </button>
              </div>

              {loading ? (
                <div className="py-8 text-center text-xs text-[#8A96A8]">Carregando projetos salvos…</div>
              ) : !projects.length ? (
                <div className="py-8 text-center text-xs text-[#8A96A8]">
                  Nenhum projeto salvo ainda neste navegador.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {projects.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#171A27] border border-[#252A3D]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#E7ECF3] truncate">{p.name}</div>
                        <div className="text-[11px] text-[#8A96A8] font-mono-tabular mt-0.5">
                          {p.aspect} · {fmt(p.duration)} · {p.clipCount} clipe(s) · {p.captionCount} texto(s) ·{" "}
                          {new Date(p.updatedAt).toLocaleDateString("pt-BR")}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await engine.openProjectFromDB(p.id);
                            if (ok) onClose();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          Abrir
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await engine.deleteSavedProject(p.id);
                            refresh();
                          }}
                          title="Excluir projeto salvo"
                          className="p-1.5 rounded-lg bg-[#11131D] border border-[#252A3D] text-[#8A96A8] hover:text-[#FF5A70]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==================== 2. MODAL LEGENDAS INTELIGENTES ==================== */
interface CaptionsModalProps {
  onClose: () => void;
}

const CAP_POS_GRID = [
  { id: "top-left", label: "↖ Topo Esq.", x: 0.16, y: 0.15, align: "left" as TextAlign },
  { id: "top-center", label: "↑ Topo Centro", x: 0.5, y: 0.15, align: "center" as TextAlign },
  { id: "top-right", label: "↗ Topo Dir.", x: 0.84, y: 0.15, align: "right" as TextAlign },
  { id: "mid-left", label: "← Meio Esq.", x: 0.16, y: 0.5, align: "left" as TextAlign },
  { id: "mid-center", label: "• Centro", x: 0.5, y: 0.5, align: "center" as TextAlign },
  { id: "mid-right", label: "→ Meio Dir.", x: 0.84, y: 0.5, align: "right" as TextAlign },
  { id: "bottom-left", label: "↙ Base Esq.", x: 0.16, y: 0.84, align: "left" as TextAlign },
  { id: "bottom-center", label: "↓ Base Centro", x: 0.5, y: 0.84, align: "center" as TextAlign },
  { id: "bottom-right", label: "↘ Base Dir.", x: 0.84, y: 0.84, align: "right" as TextAlign },
];

export const CaptionsModal: React.FC<CaptionsModalProps> = ({ onClose }) => {
  const cands = engine.S.clips
    .filter((c) => engine.clipKind(c) !== "image" && engine.mediaOf(c))
    .sort((a, b) => a.s - b.s);
  const cap = engine.S.cap;
  const sc = engine.selClip();
  if (sc && cands.includes(sc) && !cap.src) cap.src = sc.id;
  if (cap.src === "__ALL__" && cands.length <= 1) {
    cap.src = cands[0]?.id ?? null;
  } else if (cap.src !== "__ALL__" && !cands.some((c) => c.id === cap.src)) {
    cap.src = cands.length > 1 ? "__ALL__" : (cands[0]?.id ?? null);
  }

  const [, setTick] = useState(0);
  const bump = () => setTick((x) => x + 1);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [analyzingText, setAnalyzingText] = useState(false);
  const ctlRef = useRef({ cancel: false });
  const fontRef = useRef<HTMLInputElement>(null);

  const allFonts = engine.getAllFonts();
  const existingCaptions = engine.S.texts.filter((t) => t.tr === "CC").sort((a, b) => a.start - b.start);

  const applyPreset = (k: string) => {
    const p = CAP_PRESETS[k];
    if (!p) return;
    cap.preset = k;
    Object.assign(cap, {
      font: p.font,
      color: p.color,
      color2: p.color2,
      style: p.style,
      size: p.size,
      words: p.words,
      anim: p.anim,
      textCase: p.textCase,
      strokeWidth: p.strokeWidth,
      strokeColor: p.strokeColor,
      bgColor: p.bgColor,
      bgOpacity: p.bgOpacity,
    });
    bump();
  };

  const applyCurrentStyleToTimelineCaptions = () => {
    if (!existingCaptions.length) return;
    engine.checkpoint();
    for (const t of existingCaptions) {
      t.font = cap.font;
      t.weight = cap.weight;
      t.size = cap.size;
      t.maxWidth = cap.maxWidth;
      t.align = cap.align;
      t.letterSpacing = cap.letterSpacing;
      t.lineHeight = cap.lineHeight;
      t.color = cap.color;
      t.color2 = cap.color2;
      t.style = cap.style;
      t.strokeColor = cap.strokeColor;
      t.strokeWidth = cap.strokeWidth;
      t.bgColor = cap.bgColor;
      t.bgOpacity = cap.bgOpacity;
      t.bgRadius = cap.bgRadius;
      t.bgPad = cap.bgPad;
      t.glowColor = cap.glowColor;
      t.glowSize = cap.glowSize;
      t.anim = cap.anim;
      t.animDur = cap.animDur;
      t.textCase = cap.textCase;
      t.x = cap.posX;
      t.y = cap.posY;
    }
    engine.notify();
    setStatus(`Estilo aplicado em ${existingCaptions.length} legenda(s) da timeline.`);
    engine.toast("Estilo atualizado em todas as legendas!");
  };

  const handleSmartFormatScript = async () => {
    if (!cap.script.trim()) {
      setStatus("Cole ou digite um texto no roteiro antes de pontuar.");
      return;
    }
    setAnalyzingText(true);
    setStatus("Aplicando pontuação automática e identificando palavras-chave…");
    try {
      const res = await engine.smartFormatScript(
        cap.script,
        cap.lang,
        cap.autoPunctuate,
        cap.highlightKeywords
      );
      cap.script = res.text;
      cap.keywords = res.keywords;
      setStatus(
        res.keywords.length
          ? `Texto formatado! ${res.keywords.length} palavra(s)-chave identificada(s) para destaque.`
          : "Pontuação aplicada ao roteiro com sucesso."
      );
      bump();
    } catch (e) {
      setStatus((e as Error)?.message || "Erro ao pontuar o roteiro.");
    } finally {
      setAnalyzingText(false);
    }
  };

  const handleGenerate = async () => {
    if (busy) {
      ctlRef.current.cancel = true;
      return;
    }
    const targetClips =
      cap.src === "__ALL__" && cap.mode === "speech"
        ? cands
        : cands.filter((x) => x.id === cap.src);
    const c = targetClips[0] || cands[0];
    if (!c) {
      setStatus("Escolha o clipe com a fala.");
      return;
    }
    const N = cap.words,
      maxc = cap.words >= 99 ? cap.maxc : 60;
    let chunks: Array<{ start: number; end: number; text: string; words: CaptionWord[] }> = [];
    setBusy(true);
    ctlRef.current.cancel = false;

    try {
      if (cap.mode === "file") {
        const segs = engine.parseSub(cap.fileText);
        if (!segs.length) throw new Error("Escolha um arquivo .srt ou .vtt com legendas.");
        const off = cap.shift ? c.s : 0;
        const kw = cap.highlightKeywords ? cap.keywords : [];
        for (const sg of segs) {
          chunks.push(...engine.splitSeg({ start: sg.start + off, end: sg.end + off, text: sg.text }, N, maxc, kw));
        }
      } else if (cap.mode === "speech") {
        const allTexts: string[] = [];
        const allKeywords = new Set<string>();
        let lastReason = "";
        let lastErr: Error | null = null;

        for (let ci = 0; ci < targetClips.length; ci++) {
          const clip = targetClips[ci];
          if (targetClips.length > 1) {
            setStatus(`Analisando clipe ${ci + 1}/${targetClips.length}: ${clip.name}…`);
          }
          try {
            const recognized = await engine.recognize(clip, cap.lang, setStatus, ctlRef.current, {
              autoPunctuate: cap.autoPunctuate,
              identifyWords: cap.highlightKeywords,
            });
            if (recognized.reason) lastReason = recognized.reason;
            if (recognized.text) {
              allTexts.push(recognized.text);
              for (const kw of recognized.keywords) allKeywords.add(kw);
              const words = recognized.text.split(/\s+/).filter(Boolean);
              const segs = await engine.detectSpeech(clip);
              const aligned = engine.alignWords(
                words,
                segs,
                cap.highlightKeywords ? recognized.keywords : []
              );
              chunks.push(...engine.chunkWords(aligned, N >= 99 ? 99 : N, maxc));
            }
          } catch (e) {
            const msg = (e as Error)?.message;
            if (msg === "cancel") throw e;
            lastErr = e instanceof Error ? e : new Error("Não foi possível reconhecer a fala.");
            if (targetClips.length === 1) {
              throw new Error(
                lastErr.message + " Você também pode colar o roteiro ou importar um arquivo .srt."
              );
            }
          }
        }

        if (!allTexts.length) {
          if (lastErr) {
            throw new Error(
              lastErr.message + " Você também pode colar o roteiro ou importar um arquivo .srt."
            );
          }
          throw new Error(
            lastReason
              ? `Nenhuma fala detectada (${lastReason})`
              : `Nenhuma fala audível foi detectada em "${c.name}".`
          );
        }
        cap.script = allTexts.join(" ").replace(/\s+/g, " ").trim();
        cap.keywords = Array.from(allKeywords);
      } else {
        let text = cap.script;
        let detectedKeywords: string[] = cap.keywords || [];
        if ((cap.autoPunctuate || cap.highlightKeywords) && text.trim()) {
          try {
            setStatus("Aplicando pontuação automática e identificando palavras…");
            const polished = await engine.smartFormatScript(
              text,
              cap.lang,
              cap.autoPunctuate,
              cap.highlightKeywords
            );
            text = polished.text;
            detectedKeywords = polished.keywords;
            cap.script = text;
            cap.keywords = detectedKeywords;
          } catch {
            // Keeps raw script if AI smart-text is unavailable
          }
        }
        const words = text.split(/\s+/).filter(Boolean);
        if (!words.length) throw new Error("Digite ou cole o roteiro primeiro.");
        setStatus("Sincronizando palavras com a fala no áudio…");
        const segs = await engine.detectSpeech(c);
        const aligned = engine.alignWords(words, segs, cap.highlightKeywords ? detectedKeywords : []);
        chunks = engine.chunkWords(aligned, N >= 99 ? 99 : N, maxc);
      }

      if (ctlRef.current.cancel) throw new Error("cancel");
      engine.checkpoint();
      if (cap.replace) engine.S.texts = engine.S.texts.filter((t) => t.tr !== "CC");
      chunks.sort((a, b) => a.start - b.start);
      chunks.forEach((q, i) => {
        const nxt = chunks[i + 1],
          end = Math.max(q.start + 0.25, nxt ? Math.min(nxt.start, q.end + 0.2) : q.end + 0.2);
        engine.S.texts.push({
          id: nid(),
          text: q.text,
          words: q.words,
          start: Math.max(0, q.start),
          end: Math.max(0, end),
          tr: "CC",
          x: cap.posX,
          y: cap.posY,
          size: cap.size,
          maxWidth: cap.maxWidth,
          font: cap.font,
          weight: cap.weight,
          align: cap.align,
          letterSpacing: cap.letterSpacing,
          lineHeight: cap.lineHeight,
          color: cap.color,
          color2: cap.color2,
          style: cap.style,
          strokeColor: cap.strokeColor,
          strokeWidth: cap.strokeWidth,
          shadowColor: "#000000",
          shadowBlur: 14,
          bgColor: cap.bgColor,
          bgOpacity: cap.bgOpacity,
          bgRadius: cap.bgRadius,
          bgPad: cap.bgPad,
          glowColor: cap.glowColor,
          glowSize: cap.glowSize,
          anim: cap.anim,
          animDur: cap.animDur,
          opacity: 1,
          rot: 0,
          textCase: cap.textCase,
        });
      });
      engine.relayout();
      const kwMsg = cap.keywords.length ? ` · ${cap.keywords.length} palavra(s)-chave destacadas` : "";
      setStatus(`${chunks.length} legendas sincronizadas na trilha Legendas${kwMsg}.`);
      engine.toast(`${chunks.length} legendas inteligentes criadas!`);
      bump();
    } catch (e) {
      const msg = (e as Error)?.message;
      setStatus(msg === "cancel" ? "Cancelado." : msg || "Não foi possível gerar as legendas.");
    } finally {
      setBusy(false);
    }
  };

  const renderPreviewSample = () => {
    const sampleWords = ["EDITE", "COM", "VELOCIDADE!"];
    const formatWord = (w: string) =>
      cap.textCase === "upper"
        ? w.toUpperCase()
        : cap.textCase === "lower"
          ? w.toLowerCase()
          : w.charAt(0) + w.slice(1).toLowerCase();

    return (
      <div className="relative h-20 rounded-xl border border-[#252A3D] bg-gradient-to-br from-[#0A0D16] via-[#13182A] to-[#0B1320] flex items-center justify-center px-4 overflow-hidden">
        <span className="absolute top-1.5 left-2.5 text-[10px] uppercase tracking-wider text-[#6E7A91] font-semibold">
          Prévia do estilo
        </span>
        <div
          className="flex items-center gap-1.5 flex-wrap justify-center px-3 py-1 rounded-lg transition-all"
          style={{
            fontFamily: `"${cap.font}", sans-serif`,
            fontWeight: cap.weight || 700,
            fontSize: `${Math.min(24, Math.max(13, cap.size * 2.1))}px`,
            backgroundColor:
              cap.style === "caixa" || cap.style === "subtitulo"
                ? `${cap.bgColor}${Math.round((cap.bgOpacity ?? 0.78) * 255)
                    .toString(16)
                    .padStart(2, "0")}`
                : "transparent",
            boxShadow: cap.style === "neon" ? `0 0 14px ${cap.glowColor || "#3ee6a8"}66` : undefined,
          }}
        >
          {sampleWords.map((rawW, idx) => {
            const w = formatWord(rawW);
            const isActive = idx === 1;
            const isEmph = idx === 2;
            const textColor =
              cap.style === "caixa-karaoke" && isActive
                ? "#090B10"
                : cap.style === "karaoke" && isActive
                  ? cap.color2
                  : isEmph && cap.highlightKeywords
                    ? cap.color2
                    : cap.style === "gradiente"
                      ? undefined
                      : cap.color;

            return (
              <span
                key={idx}
                className={cap.style === "caixa-karaoke" && isActive ? "px-1.5 py-0.5 rounded-md scale-105" : ""}
                style={{
                  color: textColor,
                  backgroundColor: cap.style === "caixa-karaoke" && isActive ? cap.color2 : "transparent",
                  backgroundImage:
                    cap.style === "gradiente"
                      ? `linear-gradient(180deg, ${cap.color}, ${cap.color2})`
                      : undefined,
                  WebkitBackgroundClip: cap.style === "gradiente" ? "text" : undefined,
                  WebkitTextFillColor: cap.style === "gradiente" ? "transparent" : undefined,
                  textShadow:
                    cap.style === "contorno" || cap.style === "karaoke"
                      ? `0 2px 0 ${cap.strokeColor}, -1px -1px 0 ${cap.strokeColor}, 1px -1px 0 ${cap.strokeColor}`
                      : cap.style === "3d"
                        ? `2px 2px 0 ${cap.strokeColor}, 4px 4px 0 ${cap.strokeColor}`
                        : cap.style === "neon"
                          ? `0 0 10px ${cap.glowColor || cap.color2}`
                          : cap.style === "sombra"
                            ? "0 3px 8px rgba(0,0,0,0.9)"
                            : undefined,
                }}
              >
                {w}
              </span>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#11131D] border border-[#252A3D] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252A3D]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex items-center justify-center text-[#A78BFA]">
              <Captions className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#E7ECF3]">Legendas inteligentes</h3>
              <p className="text-[11px] text-[#8A96A8]">
                Reconhecimento de fala, pontuação automática, identificação de palavras e estilos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              ctlRef.current.cancel = true;
              onClose();
            }}
            className="p-1 rounded-lg text-[#8A96A8] hover:text-[#E7ECF3] hover:bg-[#171A27]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-4">
          {!cands.length ? (
            <div className="p-4 rounded-xl bg-[#171A27] border border-[#252A3D] text-xs text-[#8A96A8]">
              Importe um vídeo ou áudio com fala primeiro para gerar legendas sincronizadas.
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[#8A96A8]">Clipe com a fala</label>
                  <select
                    value={cap.src || ""}
                    onChange={(e) => {
                      cap.src = e.target.value;
                      bump();
                    }}
                    className="bg-[#171A27] border border-[#252A3D] rounded-lg px-3 py-2 text-xs text-[#E7ECF3]"
                  >
                    {cands.length > 1 && (
                      <option value="__ALL__">
                        Todos os clipes com áudio ({cands.length} clipes)
                      </option>
                    )}
                    {cands.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({engine.trackOf(c.tr)?.name} · {fmt(c.s)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[#8A96A8]">Idioma do reconhecimento</label>
                  <select
                    value={cap.lang}
                    onChange={(e) => {
                      cap.lang = e.target.value;
                      bump();
                    }}
                    className="bg-[#171A27] border border-[#252A3D] rounded-lg px-3 py-2 text-xs text-[#E7ECF3]"
                  >
                    <option value="pt-BR">Português (Brasil)</option>
                    <option value="pt-PT">Português (Portugal)</option>
                    <option value="en-US">Inglês (EUA)</option>
                    <option value="es-ES">Espanhol</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 border-b border-[#252A3D]">
                {[
                  ["speech", "Reconhecer fala"],
                  ["script", "Tenho o roteiro"],
                  ["file", "Importar .srt/.vtt"],
                ].map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      cap.mode = m as typeof cap.mode;
                      bump();
                    }}
                    className={`py-2 text-xs font-semibold border-b-2 transition-colors ${
                      cap.mode === m
                        ? "border-[#8B5CF6] text-[#A78BFA]"
                        : "border-transparent text-[#8A96A8] hover:text-[#E7ECF3]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {cap.mode === "speech" && (
                <div className="flex flex-col gap-2.5 p-3 rounded-xl bg-[#171A27]/80 border border-[#252A3D]">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#E7ECF3]">
                    <Mic className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Transcrição automática com pontuação e destaque de palavras
                  </div>
                  <p className="text-[11px] text-[#8A96A8]">
                    Extrai o áudio do clipe automaticamente, transcreve a fala com pontuação natural, identifica as palavras-chave e sincroniza na trilha Legendas.
                  </p>
                  {cap.script.trim() && (
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-[#8A96A8]">Último texto reconhecido (editável)</label>
                      <textarea
                        rows={2}
                        value={cap.script}
                        onChange={(e) => {
                          cap.script = e.target.value;
                          bump();
                        }}
                        className="bg-[#11131D] border border-[#252A3D] rounded-lg px-2.5 py-1.5 text-xs text-[#E7ECF3] outline-none focus:border-[#8B5CF6]"
                      />
                    </div>
                  )}
                </div>
              )}

              {cap.mode === "script" && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs text-[#8A96A8]">Roteiro (texto falado)</label>
                    <button
                      type="button"
                      disabled={analyzingText || !cap.script.trim()}
                      onClick={handleSmartFormatScript}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 text-[#C4B5FD] border border-[#8B5CF6]/35 disabled:opacity-45"
                    >
                      <Wand2 className="w-3 h-3" />
                      {analyzingText ? "Analisando…" : "Pontuar e identificar palavras"}
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Cole aqui o que é dito no vídeo (mesmo sem pontuação). Você pode pontuar automaticamente com IA e sincronizar as palavras."
                    value={cap.script}
                    onChange={(e) => {
                      cap.script = e.target.value;
                      bump();
                    }}
                    className="bg-[#171A27] border border-[#252A3D] rounded-lg px-3 py-2 text-xs text-[#E7ECF3] outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              )}

              {cap.mode === "file" && (
                <div className="flex flex-col gap-2">
                  <input
                    type="file"
                    accept=".srt,.vtt,text/plain"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      cap.fileText = await f.text();
                      cap.fileName = f.name;
                      bump();
                    }}
                    className="text-xs text-[#E7ECF3]"
                  />
                  <div className="text-[11px] text-[#8A96A8]">
                    {cap.fileName
                      ? `${cap.fileName} · ${engine.parseSub(cap.fileText).length} legendas`
                      : "Nenhum arquivo escolhido."}
                  </div>
                </div>
              )}

              {/* Inteligência de Texto: Pontuação Automática + Identificação de Palavras */}
              <div className="grid sm:grid-cols-2 gap-2.5">
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#171A27] border border-[#252A3D] text-xs text-[#E7ECF3] cursor-pointer hover:border-[#8B5CF6]/50">
                  <input
                    type="checkbox"
                    checked={cap.autoPunctuate}
                    onChange={(e) => {
                      cap.autoPunctuate = e.target.checked;
                      bump();
                    }}
                    className="accent-[#8B5CF6]"
                  />
                  <div className="flex flex-col">
                    <span className="font-semibold">Pontuação automática</span>
                    <span className="text-[10px] text-[#8A96A8]">Pontos, vírgulas e maiúsculas naturais</span>
                  </div>
                </label>
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#171A27] border border-[#252A3D] text-xs text-[#E7ECF3] cursor-pointer hover:border-[#38BDF8]/50">
                  <input
                    type="checkbox"
                    checked={cap.highlightKeywords}
                    onChange={(e) => {
                      cap.highlightKeywords = e.target.checked;
                      bump();
                    }}
                    className="accent-[#38BDF8]"
                  />
                  <div className="flex flex-col">
                    <span className="font-semibold">Identificação de palavras</span>
                    <span className="text-[10px] text-[#8A96A8]">Detecta e destaca termos-chave na cor 2</span>
                  </div>
                </label>
              </div>

              {/* Palavras identificadas (Keywords + Palavras da trilha) */}
              {(cap.keywords.length > 0 || existingCaptions.length > 0) && (
                <div className="p-3 rounded-xl bg-[#0D0F18] border border-[#252A3D] flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A78BFA]">
                      <Sparkles className="w-3.5 h-3.5" />
                      Palavras identificadas
                    </span>
                    <span className="text-[10px] text-[#8A96A8]">
                      Clique na palavra para ir ao tempo · ★ destaca na cor 2
                    </span>
                  </div>

                  {existingCaptions.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                      {existingCaptions.slice(0, 18).flatMap((caption) =>
                        engine.ensureCaptionWords(caption).map((w, wIdx) => (
                          <span
                            key={`${caption.id}-${wIdx}`}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] border transition-colors ${
                              w.emphasis
                                ? "bg-[#8B5CF6]/20 border-[#8B5CF6]/55 text-[#E9D5FF] font-semibold"
                                : "bg-[#171A27] border-[#252A3D] text-[#CBD5E1]"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => engine.seek(w.start)}
                              title={`Ir para ${fmt(w.start)}`}
                              className="hover:underline"
                            >
                              {w.text}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                engine.toggleCaptionWordEmphasis(caption.id, wIdx);
                                bump();
                              }}
                              title="Destacar palavra na legenda"
                              className={`text-[10px] ${w.emphasis ? "text-[#38BDF8]" : "text-[#64748B] hover:text-[#CBD5E1]"}`}
                            >
                              ★
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {cap.keywords.map((kw, idx) => (
                        <span
                          key={`${kw}-${idx}`}
                          className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#38BDF8]/15 border border-[#38BDF8]/35 text-[#BAE6FD]"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Estilos de Legendas (Galeria Visual + Pré-visualização) */}
              <div className="pt-3 border-t border-[#252A3D] flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A96A8]">
                    Estilos de legendas
                  </span>
                  {existingCaptions.length > 0 && (
                    <button
                      type="button"
                      onClick={applyCurrentStyleToTimelineCaptions}
                      className="text-[11px] font-semibold text-[#38BDF8] hover:underline"
                    >
                      Aplicar estilo às {existingCaptions.length} legendas atuais
                    </button>
                  )}
                </div>

                {renderPreviewSample()}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.entries(CAP_PRESETS).map(([k, p]) => {
                    const active = cap.preset === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => applyPreset(k)}
                        className={`text-left p-2.5 rounded-xl border transition-all flex flex-col gap-1 ${
                          active
                            ? "bg-[#1A1D30] border-[#8B5CF6] shadow-[0_0_0_1px_rgba(139,92,246,0.45)]"
                            : "bg-[#171A27] border-[#252A3D] hover:border-[#3D4663]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="text-xs font-bold truncate"
                            style={{
                              fontFamily: `"${p.font}", sans-serif`,
                              color: p.style === "caixa-karaoke" ? "#FFFFFF" : p.color,
                              textShadow:
                                p.style === "neon"
                                  ? `0 0 8px ${p.color2}`
                                  : p.style === "3d"
                                    ? `1px 1px 0 ${p.strokeColor}`
                                    : undefined,
                            }}
                          >
                            {p.label.split("(")[0].trim()}
                          </span>
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                            style={{ backgroundColor: p.color2 }}
                          />
                        </div>
                        <div className="text-[10px] text-[#8A96A8] truncate">
                          {p.tag || p.style} · {p.words >= 99 ? "Frase" : `${p.words} pal.`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Fonte + Botão Adicionar Fonte + Palavras por legenda + Tamanho */}
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs text-[#8A96A8]">Fonte</label>
                      <button
                        type="button"
                        onClick={() => fontRef.current?.click()}
                        className="text-[11px] text-[#8B5CF6] hover:underline font-medium"
                      >
                        + Fonte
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
                            if (opt) {
                              cap.font = opt.family;
                              bump();
                            }
                          }
                          e.target.value = "";
                        }}
                      />
                    </div>
                    <select
                      value={cap.font}
                      onChange={(e) => {
                        cap.font = e.target.value;
                        bump();
                      }}
                      className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-1.5 text-xs text-[#E7ECF3]"
                    >
                      {allFonts.map((f) => (
                        <option key={f.family} value={f.family}>
                          {f.label} · {f.category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-[#8A96A8]">Palavras por legenda</label>
                    <select
                      value={String(cap.words)}
                      onChange={(e) => {
                        cap.words = Number(e.target.value);
                        bump();
                      }}
                      className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-1.5 text-xs text-[#E7ECF3]"
                    >
                      <option value="1">1 palavra</option>
                      <option value="2">2 palavras</option>
                      <option value="3">3 palavras</option>
                      <option value="4">4 palavras</option>
                      <option value="6">até 6 palavras</option>
                      <option value="99">Frase inteira</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#8A96A8]">Tamanho</span>
                      <span className="font-mono-tabular text-[#E7ECF3]">{cap.size.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={20}
                      step={0.5}
                      value={cap.size}
                      onChange={(e) => {
                        cap.size = parseFloat(e.target.value);
                        bump();
                      }}
                      className="w-full"
                    />
                  </div>
                </div>

                {/* Efeitos, Animação e Cores */}
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-[#8A96A8]">Efeito na legenda</label>
                    <select
                      value={cap.style}
                      onChange={(e) => {
                        cap.style = e.target.value as CaptionStyle;
                        bump();
                      }}
                      className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-1.5 text-xs text-[#E7ECF3]"
                    >
                      <option value="contorno">Contorno</option>
                      <option value="caixa-karaoke">Caixa por palavra (Pill)</option>
                      <option value="karaoke">Karaokê (palavra ativa)</option>
                      <option value="caixa">Caixa escura</option>
                      <option value="subtitulo">Subtítulo Cinema/Podcast</option>
                      <option value="neon">Neon / Brilho</option>
                      <option value="gradiente">Gradiente 2 cores</option>
                      <option value="3d">Bloco 3D</option>
                      <option value="sombra">Sombra</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-[#8A96A8]">Animação</label>
                    <select
                      value={cap.anim}
                      onChange={(e) => {
                        cap.anim = e.target.value as CaptionAnim;
                        bump();
                      }}
                      className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-1.5 text-xs text-[#E7ECF3]"
                    >
                      <option value="none">Nenhuma</option>
                      <option value="fade">Fade</option>
                      <option value="pop">Pop (quique)</option>
                      <option value="subir">Subir</option>
                      <option value="descer">Descer</option>
                      <option value="zoom">Zoom suave</option>
                      <option value="typewriter">Digitação</option>
                      <option value="pulso">Pulso</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs text-[#8A96A8]">Cor</label>
                      <input
                        type="color"
                        value={cap.color}
                        onChange={(e) => {
                          cap.color = e.target.value;
                          bump();
                        }}
                        className="w-full h-8 bg-[#171A27] border border-[#252A3D] rounded-lg p-0.5"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-xs text-[#8A96A8]">Cor destaque</label>
                      <input
                        type="color"
                        value={cap.color2}
                        onChange={(e) => {
                          cap.color2 = e.target.value;
                          bump();
                        }}
                        className="w-full h-8 bg-[#171A27] border border-[#252A3D] rounded-lg p-0.5"
                      />
                    </div>
                  </div>
                </div>

                {/* Posicionar na tela */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#8A96A8]">Posição inicial na tela</span>
                    <span className="font-mono-tabular text-[#E7ECF3]">
                      X {Math.round(cap.posX * 100)}% · Y {Math.round(cap.posY * 100)}%
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CAP_POS_GRID.map((p) => {
                      const active = Math.abs(cap.posX - p.x) < 0.06 && Math.abs(cap.posY - p.y) < 0.06;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            cap.posX = p.x;
                            cap.posY = p.y;
                            cap.align = p.align;
                            cap.posPreset = p.id;
                            bump();
                          }}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border transition-colors ${
                            active
                              ? "bg-[#7C3AED] text-white border-[#8B5CF6] font-semibold"
                              : "bg-[#171A27] border-[#252A3D] text-[#8A96A8] hover:text-[#E7ECF3]"
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-xs text-[#E7ECF3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cap.textCase === "upper"}
                      onChange={(e) => {
                        cap.textCase = e.target.checked ? "upper" : "original";
                        bump();
                      }}
                      className="accent-[#8B5CF6]"
                    />
                    TEXTO EM MAIÚSCULAS
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#E7ECF3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cap.replace}
                      onChange={(e) => {
                        cap.replace = e.target.checked;
                        bump();
                      }}
                      className="accent-[#8B5CF6]"
                    />
                    Substituir legendas existentes
                  </label>
                </div>
              </div>

              {status && <div className="text-xs text-[#C4B5FD] bg-[#8B5CF6]/12 border border-[#8B5CF6]/30 rounded-lg p-2.5">{status}</div>}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#252A3D]">
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="px-4 py-2 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
                >
                  {busy ? "Cancelar" : "Gerar legendas inteligentes"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const srt = engine.capsAsSrt();
                    if (!srt) {
                      setStatus("Ainda não há legendas na linha do tempo.");
                      return;
                    }
                    try {
                      await navigator.clipboard.writeText(srt);
                      setStatus("Legendas copiadas em formato SRT.");
                    } catch {
                      setStatus("Não consegui copiar.");
                    }
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#222834] border border-[#252A3D] text-[#E7ECF3]"
                >
                  Copiar como SRT
                </button>
                <button
                  type="button"
                  onClick={() => engine.downloadSrt()}
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#222834] border border-[#252A3D] text-[#38BDF8]"
                >
                  Baixar .SRT
                </button>
                <button
                  type="button"
                  onClick={() => {
                    ctlRef.current.cancel = true;
                    onClose();
                  }}
                  className="ml-auto px-3 py-2 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#8A96A8] hover:text-[#E7ECF3]"
                >
                  Fechar
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==================== 3. MODAL EXPORTAR VÍDEO ==================== */
interface ExportModalProps {
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ onClose }) => {
  const E = engine.S.exp;
  if (E.fmt !== "fast" && !getFormatSpec(E.fmt)) {
    E.fmt = "fast";
  }
  if (!E.codec) E.codec = "h264";

  const [, setTick] = useState(0);
  const bump = () => setTick((x) => x + 1);
  const [hwStatus, setHwStatus] = useState("Verificando aceleração de vídeo…");
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    if (typeof VideoEncoder === "undefined") {
      setHwStatus("");
      return;
    }
    VideoEncoder.isConfigSupported({
      codec: "avc1.640028",
      width: 1920,
      height: 1080,
      bitrate: 8e6,
      framerate: 30,
      hardwareAcceleration: "prefer-hardware",
      avc: { format: "avc" },
    })
      .then((r) =>
        setHwStatus(
          r.supported
            ? "Codificação H.264 pela placa de vídeo: disponível."
            : "Codificação H.264 pela placa de vídeo: não detectada (vai usar o processador)."
        )
      )
      .catch(() => setHwStatus(""));
  }, []);

  const isFast = E.fmt === "fast";
  const fmtSpec = isFast ? getFormatSpec("mp4")! : getFormatSpec(E.fmt) || VIDEO_FORMATS[0];
  const compatibleCodecs = isFast ? [VIDEO_CODECS[0]] : getCompatibleCodecs(fmtSpec.id);
  const activeCodec = isFast ? "h264" : getBestCodecForFormat(fmtSpec.id, E.codec);
  if (E.codec !== activeCodec) E.codec = activeCodec;
  const codecSpec = getCodecSpec(activeCodec);

  const d = engine.dims(E.res);
  const vb = engine.vbitrate(E.res, E.fps, E.q);
  const range = engine.expRange();
  const dur = Math.max(0.1, range.b - range.a);
  const mb = ((vb + 192e3) * dur) / 8 / 1048576;
  const es = engine.estimate();

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#11131D] border border-[#252A3D] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252A3D] shrink-0">
          <h3 className="text-base font-bold text-[#E7ECF3]">Exportar vídeo</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-[#8A96A8] hover:text-[#E7ECF3]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-3.5 overflow-y-auto">
          {engine.S.range && (
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#171A27] border border-[#252A3D]">
              <label className="flex items-center gap-2 text-xs text-[#E7ECF3] cursor-pointer">
                <input
                  type="checkbox"
                  checked={E.useRange}
                  onChange={(e) => {
                    E.useRange = e.target.checked;
                    bump();
                  }}
                  className="accent-[#8B5CF6]"
                />
                Exportar só o trecho marcado ({fmt(engine.S.range.a)} a {fmt(engine.S.range.b)})
              </label>
              <button
                type="button"
                onClick={() => {
                  engine.S.range = null;
                  engine.notify();
                  bump();
                }}
                className="text-[11px] text-[#8A96A8] hover:text-[#FF5A70]"
              >
                Limpar
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8A96A8]">Formato do arquivo (contêiner)</label>
              <select
                value={E.fmt}
                onChange={(e) => {
                  const val = e.target.value;
                  E.fmt = val;
                  if (val === "fast") {
                    E.codec = "h264";
                  } else {
                    E.codec = getBestCodecForFormat(val as VideoFormatId, E.codec);
                  }
                  bump();
                }}
                className="bg-[#171A27] border border-[#252A3D] rounded-lg px-3 py-2 text-xs text-[#E7ECF3]"
              >
                <option value="fast">MP4 Rápido (.mp4) — WebCodecs / Placa de vídeo</option>
                {VIDEO_FORMATS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.extensions.join(", ")}) · {f.priority}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-[#8A96A8]">
                {isFast ? "Renderização direta em MP4 com aceleração de hardware" : fmtSpec.description}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8A96A8]">Codec de vídeo</label>
              <select
                value={activeCodec}
                disabled={isFast}
                onChange={(e) => {
                  E.codec = e.target.value as VideoCodecId;
                  bump();
                }}
                className="bg-[#171A27] border border-[#252A3D] rounded-lg px-3 py-2 text-xs text-[#E7ECF3] disabled:opacity-65"
              >
                {compatibleCodecs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.usage}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-[#8A96A8]">
                {codecSpec ? `${codecSpec.name}: ${codecSpec.usage}` : ""}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8A96A8]">Resolução</label>
              <select
                value={String(E.res)}
                onChange={(e) => {
                  E.res = Number(e.target.value);
                  bump();
                }}
                className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-2 text-xs text-[#E7ECF3]"
              >
                {RES_LIST.map((r) => (
                  <option key={r[0]} value={String(r[0])}>
                    {r[1]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8A96A8]">Quadros por segundo</label>
              <select
                value={String(E.fps)}
                onChange={(e) => {
                  E.fps = Number(e.target.value);
                  bump();
                }}
                className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-2 text-xs text-[#E7ECF3]"
              >
                {FPS_LIST.map((f) => (
                  <option key={f} value={String(f)}>
                    {f} fps
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8A96A8]">Qualidade</label>
              <select
                value={E.q}
                onChange={(e) => {
                  E.q = e.target.value;
                  bump();
                }}
                className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-2 text-xs text-[#E7ECF3]"
              >
                {Q_LIST.map((q) => (
                  <option key={q[0]} value={q[0]}>
                    {q[1]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8A96A8]">Nome do arquivo</label>
              <input
                type="text"
                maxLength={80}
                value={E.name}
                onChange={(e) => {
                  E.name = e.target.value;
                  bump();
                }}
                className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-2 text-xs text-[#E7ECF3]"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#171A27] border border-[#252A3D] text-xs flex flex-col gap-1">
            <div className="text-[#E7ECF3] font-medium">
              Tempo estimado: ≈ {durTxt(es.secs)} {es.rt ? "(tempo real)" : "(renderização rápida)"}
            </div>
            <div className="text-[11px] text-[#8A96A8] font-mono-tabular">
              .{isFast ? "mp4" : fmtSpec.primaryExt} · {codecSpec?.shortName || "H.264"} · {d[0]}×{d[1]} · {E.fps} fps · ≈{" "}
              {(vb / 1e6).toFixed(1)} Mbps · ≈ {mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB · {fmt(dur)}
            </div>
            {hwStatus && <div className="text-[11px] text-[#8A96A8]">{hwStatus}</div>}
          </div>

          <div className="border border-[#252A3D] rounded-lg bg-[#151824] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTable((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between text-xs font-medium text-[#CBD5E1] hover:text-white"
            >
              <span>Formatos (11) e Codecs (7) suportados para importar & exportar</span>
              <span className="text-[11px] text-[#38BDF8]">{showTable ? "Ocultar" : "Ver tabela"}</span>
            </button>
            {showTable && (
              <div className="px-3 pb-3 pt-1 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-[#252A3D] text-[11px]">
                <div>
                  <div className="font-semibold text-[#EEF1F8] mb-1.5">Formatos de vídeo</div>
                  <div className="border border-[#252A3D] rounded overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-[#11131D] text-[#8A96A8]">
                        <tr>
                          <th className="px-2 py-1 font-medium">Formato</th>
                          <th className="px-2 py-1 font-medium">Extensão</th>
                          <th className="px-2 py-1 font-medium">Prioridade</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#252A3D]/60 text-[#CBD5E1]">
                        {VIDEO_FORMATS.map((f) => (
                          <tr
                            key={f.id}
                            onClick={() => {
                              E.fmt = f.id;
                              E.codec = getBestCodecForFormat(f.id, E.codec);
                              bump();
                            }}
                            className={`cursor-pointer hover:bg-[#1E2233] ${E.fmt === f.id ? "bg-[#7C3AED]/20 text-white" : ""}`}
                          >
                            <td className="px-2 py-1 font-semibold">{f.name}</td>
                            <td className="px-2 py-1 font-mono-tabular">{f.extensions.join(", ")}</td>
                            <td className="px-2 py-1">{f.priority}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-[#EEF1F8] mb-1.5">Codecs de vídeo</div>
                  <div className="border border-[#252A3D] rounded overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-[#11131D] text-[#8A96A8]">
                        <tr>
                          <th className="px-2 py-1 font-medium">Codec</th>
                          <th className="px-2 py-1 font-medium">Utilização</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#252A3D]/60 text-[#CBD5E1]">
                        {VIDEO_CODECS.map((c) => (
                          <tr
                            key={c.id}
                            onClick={() => {
                              if (isFast) E.fmt = "mp4";
                              const targetFmt = getFormatSpec(E.fmt)?.id || "mp4";
                              if (!c.compatibleFormats.includes(targetFmt)) {
                                E.fmt = c.compatibleFormats[0];
                              }
                              E.codec = c.id;
                              bump();
                            }}
                            className={`cursor-pointer hover:bg-[#1E2233] ${activeCodec === c.id ? "bg-[#7C3AED]/20 text-white" : ""}`}
                          >
                            <td className="px-2 py-1 font-semibold whitespace-nowrap">{c.name}</td>
                            <td className="px-2 py-1">{c.usage}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                engine.runExport();
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
            >
              Iniciar exportação
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#E7ECF3]"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 4. MODAL RESULTADO DA EXPORTAÇÃO ==================== */
export const ExportResultModal: React.FC = () => {
  const res = engine.S.exportResult;
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!res) return;
    const u = URL.createObjectURL(res.previewBlob || res.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [res]);

  if (!res) return null;
  const filename = safeName(engine.S.exp.name) + "." + res.ext;
  const mb = (res.blob.size / 1048576).toFixed(1) + " MB";

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#11131D] border border-[#252A3D] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252A3D]">
          <h3 className="text-base font-bold text-[#E7ECF3]">Seu vídeo está pronto</h3>
          <button
            type="button"
            onClick={() => {
              engine.S.exportResult = null;
              engine.notify();
            }}
            className="p-1 rounded-lg text-[#8A96A8] hover:text-[#E7ECF3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 flex flex-col gap-3.5">
          {url && <video src={url} controls playsInline className="w-full max-h-[50vh] bg-black rounded-lg" />}
          <div className="text-xs text-[#8A96A8] font-mono-tabular">
            {filename} · {res.label} · {mb}
            {engine.S.lastDur ? ` · renderizado em ${durTxt(engine.S.lastDur)}` : ""}
          </div>
          {res.previewBlob && (
            <div className="text-[11px] text-[#9AA3BA]">
              Prévia reproduzida em MP4; ao clicar em Salvar arquivo você baixa o arquivo final {res.ext.toUpperCase()}.
            </div>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => engine.saveBlobToDisk(res.blob, filename)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Salvar arquivo
            </button>
            <button
              type="button"
              onClick={() => {
                engine.S.exportResult = null;
                engine.notify();
              }}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#E7ECF3]"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 5. MODAL ADESIVOS ==================== */
const EMOJIS = [
  "😂", "🔥", "😎", "👍", "❤️", "💯", "✨", "🎮",
  "🏆", "💀", "😱", "🤯", "👀", "🎉", "⭐", "⚡",
  "💥", "🚀", "🕹️", "🖥️", "⌨️", "🖱️", "🎧", "📈",
  "📉", "💸", "💰", "✅", "❌", "⚠️", "❓", "❗",
  "👑", "🧠", "💪", "🙌", "👏", "🤝", "😈", "🥶",
  "🥵", "🤔", "😴", "🍿", "👉", "👇", "🔔", "🎯",
];

export const StickersModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="w-full max-w-md bg-[#11131D] border border-[#252A3D] rounded-xl shadow-2xl overflow-hidden flex flex-col">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252A3D]">
        <h3 className="text-base font-bold text-[#E7ECF3]">Adesivos</h3>
        <button type="button" onClick={onClose} className="p-1 rounded-lg text-[#8A96A8] hover:text-[#E7ECF3]">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 flex flex-col gap-3">
        <p className="text-xs text-[#8A96A8]">
          Clique para adicionar no cursor de tempo. Depois arraste na prévia para posicionar.
        </p>
        <div className="grid grid-cols-8 gap-1.5">
          {EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => {
                engine.addSticker(em);
                onClose();
              }}
              className="h-10 rounded-lg bg-[#171A27] hover:bg-[#222834] border border-[#252A3D] hover:border-[#8B5CF6] text-xl flex items-center justify-center transition-colors"
            >
              {em}
            </button>
          ))}
        </div>
      </div>
    </div>
  </div>
);

/* ==================== 6. MODAL CLIPE SHORTS/TIKTOK ==================== */
export const ShortsModal: React.FC<{
  startT?: number;
  onClose: () => void;
  onOpenExport: () => void;
}> = ({ startT, onClose, onOpenExport }) => {
  engine.layout();
  const sc = engine.selClip();
  const [start, setStart] = useState(() =>
    Math.min(Math.max(0, startT ?? engine.S.t), Math.max(0, engine.S.total - 1))
  );
  const [dur, setDur] = useState(sc ? "sel" : "30");
  const [vert, setVert] = useState(true);
  const [blur, setBlur] = useState(true);

  const opts: Array<[string, string]> = [
    ["15", "15 segundos"],
    ["30", "30 segundos"],
    ["45", "45 segundos"],
    ["60", "1 minuto"],
    ["90", "1 minuto e meio"],
    ["180", "3 minutos (limite Shorts)"],
  ];
  if (sc && engine.clipKind(sc) !== "audio") {
    opts.unshift(["sel", `Clipe selecionado (${fmt(engine.clipLen(sc))})`]);
  }

  const apply = (exportNow: boolean) => {
    let a = start,
      b: number;
    if (dur === "sel" && sc) {
      a = sc.s;
      b = engine.clipEnd(sc);
    } else {
      b = a + Number(dur);
    }
    b = Math.min(b, engine.S.total);
    if (b - a < 1) {
      engine.toast("O trecho ficou curto demais.");
      return;
    }
    engine.S.range = { a, b };
    if (vert) {
      engine.S.aspect = "9:16";
      engine.applySize();
    }
    if (vert && blur) engine.S.fit = "blur";
    engine.S.exp.useRange = true;
    engine.seek(a);
    onClose();
    if (exportNow) {
      Object.assign(engine.S.exp, { res: 1080, fps: 30, q: "alta", name: "short-" + Math.round(a) + "s" });
      onOpenExport();
    } else {
      engine.toast(`Trecho marcado: ${fmt(a)} a ${fmt(b)}.`);
    }
    engine.notify();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#11131D] border border-[#252A3D] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252A3D]">
          <h3 className="text-base font-bold text-[#E7ECF3]">Clipe para TikTok e Shorts</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-[#8A96A8] hover:text-[#E7ECF3]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 flex flex-col gap-3.5">
          <p className="text-xs text-[#8A96A8] leading-relaxed">
            Marca um trecho do projeto, ajusta o formato vertical 9:16 e prepara a exportação em 1080p.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8A96A8]">Duração do clipe</label>
              <select
                value={dur}
                onChange={(e) => setDur(e.target.value)}
                className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-2 text-xs text-[#E7ECF3]"
              >
                {opts.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8A96A8]">Começar em (s)</label>
              <input
                type="number"
                min={0}
                step={0.1}
                value={Number(start.toFixed(1))}
                onChange={(e) => setStart(Math.max(0, parseFloat(e.target.value) || 0))}
                className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-2 text-xs font-mono-tabular text-[#E7ECF3]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#E7ECF3] cursor-pointer">
            <input type="checkbox" checked={vert} onChange={(e) => setVert(e.target.checked)} className="accent-[#8B5CF6]" />
            Deixar na vertical 9:16
          </label>
          <label className="flex items-center gap-2 text-xs text-[#E7ECF3] cursor-pointer">
            <input type="checkbox" checked={blur} onChange={(e) => setBlur(e.target.checked)} className="accent-[#8B5CF6]" />
            Preencher laterais com o vídeo desfocado
          </label>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => apply(true)}
              className="px-4 py-2 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
            >
              Marcar e exportar
            </button>
            <button
              type="button"
              onClick={() => apply(false)}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#E7ECF3]"
            >
              Só marcar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 7. MODAL CONFIRMAÇÃO ==================== */
export const ConfirmModal: React.FC<{
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}> = ({ title, message, confirmLabel, onConfirm, onClose }) => (
  <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="w-full max-w-md bg-[#11131D] border border-[#252A3D] rounded-xl shadow-2xl p-5 flex flex-col gap-3">
      <h3 className="text-base font-bold text-[#E7ECF3]">{title}</h3>
      <p className="text-xs text-[#8A96A8] leading-relaxed">{message}</p>
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#FF5A70] hover:bg-[#ff7084] text-white"
        >
          {confirmLabel}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#E7ECF3]"
        >
          Cancelar
        </button>
      </div>
    </div>
  </div>
);

/* ==================== 8. CONTEXT MENU ==================== */
export interface CtxMenuItem {
  label?: string;
  key?: string;
  danger?: boolean;
  disabled?: boolean;
  sep?: boolean;
  fn?: () => void;
}

export const ContextMenu: React.FC<{
  x: number;
  y: number;
  items: CtxMenuItem[];
  onClose: () => void;
}> = ({ x, y, items, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useEffect(() => {
    const r = ref.current?.getBoundingClientRect();
    if (r) {
      setPos({
        left: Math.max(4, Math.min(x, window.innerWidth - r.width - 4)),
        top: Math.max(4, Math.min(y, window.innerHeight - r.height - 4)),
      });
    }
    const close = (ev: PointerEvent) => {
      if (ref.current && !ref.current.contains(ev.target as Node)) onClose();
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("blur", onClose);
    };
  }, [x, y, onClose]);

  return (
    <div
      ref={ref}
      style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
      className="fixed z-60 min-w-[230px] bg-[#171A27] border border-[#252A3D] rounded-xl p-1 shadow-2xl flex flex-col"
    >
      {items.map((it, idx) =>
        it.sep ? (
          <div key={idx} className="h-px bg-[#252A3D] my-1 mx-1" />
        ) : (
          <button
            key={idx}
            type="button"
            disabled={it.disabled}
            onClick={() => {
              onClose();
              it.fn?.();
            }}
            className={`flex items-center justify-between gap-4 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors disabled:opacity-40 ${
              it.danger
                ? "text-[#FF5A70] hover:bg-[#FF5A70]/10"
                : "text-[#E7ECF3] hover:bg-[#222834]"
            }`}
          >
            <span>{it.label}</span>
            {it.key && (
              <kbd className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-[#11131D] border border-[#252A3D] text-[#8A96A8]">
                {it.key}
              </kbd>
            )}
          </button>
        )
      )}
    </div>
  );
};

/* ==================== 9. MODAL ATALHOS ==================== */
const SHORTCUT_LIST: Array<[string, string]> = [
  ["Espaço", "Reproduzir / Pausar"],
  ["Ctrl + S", "Salvar projeto atual"],
  ["Ctrl + Z / Ctrl + Y", "Desfazer / Refazer"],
  ["S", "Dividir clipe no cursor"],
  ["D", "Duplicar seleção"],
  ["Del / Shift + Del", "Excluir / Excluir e fechar espaço"],
  ["M", "Adicionar marcador"],
  ["N", "Ligar / desligar encaixe magnético"],
  ["I / O", "Marcar entrada / saída de trecho"],
  ["Setas ← / →", "Avançar / voltar 1 quadro (Shift: 1s)"],
  ["Home / End", "Ir para início / fim"],
  ["+ / -", "Aproximar / afastar linha do tempo"],
];

export const ShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="w-full max-w-md bg-[#11131D] border border-[#252A3D] rounded-xl shadow-2xl overflow-hidden flex flex-col">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252A3D]">
        <h3 className="text-base font-bold text-[#E7ECF3]">Atalhos de teclado — FreeCutFast</h3>
        <button type="button" onClick={onClose} className="p-1 rounded-lg text-[#8A96A8] hover:text-[#E7ECF3]">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 flex flex-col gap-2 max-h-[70vh] overflow-y-auto">
        {SHORTCUT_LIST.map(([key, desc]) => (
          <div key={key} className="flex items-center justify-between gap-3 py-1.5 border-b border-[#252A3D]/60 last:border-none text-xs">
            <span className="text-[#CBD5E1]">{desc}</span>
            <kbd className="font-mono-tabular text-[11px] px-2 py-0.5 rounded bg-[#171A27] border border-[#252A3D] text-[#38BDF8] shrink-0">
              {key}
            </kbd>
          </div>
        ))}
      </div>
    </div>
  </div>
);

/* ==================== 10. MODAL GRAVADOR (TELA / WEBCAM / LOCUÇÃO) ==================== */
export type RecorderKind = "voice" | "webcam" | "screen";

export const RecorderModal: React.FC<{
  initialKind?: RecorderKind;
  onClose: () => void;
}> = ({ initialKind = "voice", onClose }) => {
  const [kind, setKind] = useState<RecorderKind>(initialKind);
  const [status, setStatus] = useState<"idle" | "counting" | "recording" | "review">("idle");
  const [countdown, setCountdown] = useState(3);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [playTimeline, setPlayTimeline] = useState(true);
  const [includeMic, setIncludeMic] = useState(true);
  const [atPlayhead, setAtPlayhead] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number>(0);
  const acRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number>(0);

  const stopTracks = () => {
    cancelAnimationFrame(meterRafRef.current);
    clearInterval(timerRef.current);
    if (recRef.current && recRef.current.state !== "inactive") {
      try {
        recRef.current.stop();
      } catch {
        // ignore
      }
    }
    recRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (acRef.current) {
      acRef.current.close().catch(() => {});
      acRef.current = null;
    }
    setLevel(0);
  };

  useEffect(() => {
    return () => {
      stopTracks();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const attachAudioMeter = (stream: MediaStream) => {
    const audioTracks = stream.getAudioTracks();
    if (!audioTracks.length) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ac = new AC();
      acRef.current = ac;
      const src = ac.createMediaStreamSource(new MediaStream(audioTracks));
      const ana = ac.createAnalyser();
      ana.fftSize = 256;
      src.connect(ana);
      const data = new Uint8Array(ana.fftSize);
      const loop = () => {
        ana.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i++) {
          const v = Math.abs((data[i] - 128) / 128);
          if (v > peak) peak = v;
        }
        setLevel(Math.min(100, Math.round(peak * 160)));
        meterRafRef.current = requestAnimationFrame(loop);
      };
      loop();
    } catch {
      // ignore
    }
  };

  const stopRecording = () => {
    if (recRef.current && recRef.current.state !== "inactive") {
      recRef.current.stop();
    } else {
      stopTracks();
      setStatus("idle");
    }
  };

  const beginMediaRecorder = (stream: MediaStream) => {
    chunksRef.current = [];
    const mimeCandidates =
      kind === "voice"
        ? ["audio/webm;codecs=opus", "audio/webm", "audio/ogg"]
        : ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

    const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    recRef.current = rec;

    rec.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
    };

    rec.onstop = () => {
      if (kind === "voice" && playTimeline) engine.pause();
      const finalType = mimeType || (kind === "voice" ? "audio/webm" : "video/webm");
      const blob = new Blob(chunksRef.current, { type: finalType });
      stopTracks();
      if (blob.size > 0) {
        const url = URL.createObjectURL(blob);
        setPreviewBlob(blob);
        setPreviewUrl(url);
        setStatus("review");
      } else {
        setStatus("idle");
      }
    };

    rec.start(250);
    setElapsed(0);
    setStatus("recording");
    const t0 = Date.now();
    timerRef.current = window.setInterval(() => {
      setElapsed((Date.now() - t0) / 1000);
    }, 200);

    if (kind === "voice" && playTimeline && engine.S.clips.length > 0) {
      engine.play();
    }
  };

  const startCapture = async () => {
    setErrorMsg("");
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl("");
    }
    setPreviewBlob(null);
    stopTracks();

    let stream: MediaStream;
    try {
      if (kind === "voice") {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } else if (kind === "webcam") {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: includeMic,
        });
      } else {
        const disp = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 30 } },
          audio: true,
        });
        if (includeMic && disp.getAudioTracks().length === 0) {
          try {
            const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
            mic.getAudioTracks().forEach((t) => disp.addTrack(t));
          } catch {
            // mic optional
          }
        }
        stream = disp;
      }
    } catch {
      setErrorMsg(
        kind === "screen"
          ? "Compartilhamento de tela cancelado ou bloqueado pelo navegador."
          : "Permissão de câmera/microfone negada ou dispositivo não encontrado."
      );
      return;
    }

    streamRef.current = stream;
    if (videoRef.current && kind !== "voice") {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
    attachAudioMeter(stream);

    if (kind === "screen") {
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (recRef.current && recRef.current.state === "recording") {
          stopRecording();
        }
      });
    }

    setStatus("counting");
    let left = 3;
    setCountdown(3);
    const cdTimer = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(cdTimer);
        beginMediaRecorder(stream);
      } else {
        setCountdown(left);
      }
    }, 800);
  };

  const handleInsert = async () => {
    if (!previewBlob) return;
    const labelMap: Record<RecorderKind, string> = {
      voice: "locucao",
      webcam: "webcam",
      screen: "tela",
    };
    const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, "-");
    const name = `${labelMap[kind]}-${stamp}.webm`;
    const ok = await engine.addRecordedMedia(previewBlob, name, atPlayhead);
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#11131D] border border-[#252A3D] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252A3D]">
          <h3 className="text-base font-bold text-[#EEF1F8]">Estúdio de Gravação — FreeCutFast</h3>
          <button
            type="button"
            onClick={() => {
              stopTracks();
              onClose();
            }}
            className="p-1 rounded-lg text-[#8C95AD] hover:text-[#EEF1F8]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 border-b border-[#252A3D] bg-[#0D0F17]">
          {(
            [
              { id: "voice", label: "Locução / Voz", icon: Mic },
              { id: "webcam", label: "Câmera (Webcam)", icon: Camera },
              { id: "screen", label: "Gravar Tela", icon: Monitor },
            ] as Array<{ id: RecorderKind; label: string; icon: typeof Mic }>
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              disabled={status === "recording" || status === "counting"}
              onClick={() => {
                stopTracks();
                setPreviewBlob(null);
                if (previewUrl) URL.revokeObjectURL(previewUrl);
                setPreviewUrl("");
                setStatus("idle");
                setErrorMsg("");
                setKind(id);
              }}
              className={`py-2.5 px-2 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors disabled:opacity-50 ${
                kind === id
                  ? "border-[#8B5CF6] text-[#EEF1F8] bg-[#11131D]"
                  : "border-transparent text-[#8C95AD] hover:text-[#EEF1F8]"
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-[#38BDF8]" />
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 flex flex-col gap-4">
          {kind !== "voice" ? (
            <div className="relative aspect-video bg-[#06070B] rounded-xl overflow-hidden border border-[#252A3D] flex items-center justify-center">
              {status === "review" && previewUrl ? (
                <video src={previewUrl} controls playsInline className="w-full h-full object-contain bg-black" />
              ) : (
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className={`w-full h-full object-contain ${kind === "webcam" ? "-scale-x-100" : ""}`}
                />
              )}
              {status === "idle" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4 bg-[#06070B]/70 pointer-events-none">
                  {kind === "webcam" ? (
                    <Camera className="w-9 h-9 text-[#8B5CF6] mb-2" />
                  ) : (
                    <Monitor className="w-9 h-9 text-[#38BDF8] mb-2" />
                  )}
                  <p className="text-xs text-[#CBD5E1] max-w-xs">
                    {kind === "webcam"
                      ? "Grave sua câmera para vídeos de reação, tutoriais ou Picture-in-Picture."
                      : "Grave sua tela inteira, janela de aplicativo ou guia do navegador com áudio."}
                  </p>
                </div>
              )}
              {status === "counting" && (
                <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                  <span className="text-6xl font-extrabold text-white">{countdown}</span>
                </div>
              )}
              {status === "recording" && (
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-rose-600 text-white text-xs font-mono-tabular font-bold flex items-center gap-1.5 shadow">
                  <Circle className="w-2.5 h-2.5 fill-current" />
                  REC {fmt(elapsed)}
                </div>
              )}
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-[#0B0D14] border border-[#252A3D] flex flex-col items-center gap-3">
              {status === "review" && previewUrl ? (
                <audio src={previewUrl} controls className="w-full" />
              ) : (
                <>
                  <div className="w-12 h-12 rounded-full bg-[#7C3AED]/20 border border-[#8B5CF6]/50 flex items-center justify-center text-[#8B5CF6]">
                    <Mic className="w-6 h-6" />
                  </div>
                  <div className="text-xs font-medium text-[#EEF1F8]">
                    {status === "counting"
                      ? `Preparando… ${countdown}`
                      : status === "recording"
                      ? `Gravando locução · ${fmt(elapsed)}`
                      : "Clique em Iniciar gravação para narrar pelo microfone"}
                  </div>
                  <div className="w-full max-w-xs h-2.5 rounded-full bg-[#171A27] border border-[#252A3D] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] transition-all duration-75"
                      style={{ width: `${level}%` }}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {status !== "review" && (
            <div className="flex flex-wrap gap-4 text-xs text-[#CBD5E1]">
              {kind === "voice" && engine.S.clips.length > 0 && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={playTimeline}
                    onChange={(e) => setPlayTimeline(e.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                  Reproduzir vídeo durante a narração
                </label>
              )}
              {kind !== "voice" && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeMic}
                    onChange={(e) => setIncludeMic(e.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                  Incluir áudio do microfone
                </label>
              )}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={atPlayhead}
                  onChange={(e) => setAtPlayhead(e.target.checked)}
                  className="accent-[#8B5CF6]"
                />
                Inserir na posição atual do cursor ({fmt(engine.S.t)})
              </label>
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {status === "idle" && (
              <button
                type="button"
                onClick={startCapture}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
              >
                <Circle className="w-3.5 h-3.5 fill-current text-rose-300" />
                Iniciar gravação
              </button>
            )}
            {(status === "counting" || status === "recording") && (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Parar gravação ({fmt(elapsed)})
              </button>
            )}
            {status === "review" && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleInsert}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Adicionar na linha do tempo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (previewUrl) URL.revokeObjectURL(previewUrl);
                    setPreviewUrl("");
                    setPreviewBlob(null);
                    setStatus("idle");
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]"
                >
                  Gravar novamente
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                stopTracks();
                onClose();
              }}
              className="ml-auto px-3 py-2 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#8C95AD] hover:text-[#EEF1F8]"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};



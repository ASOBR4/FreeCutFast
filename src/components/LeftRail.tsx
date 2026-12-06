import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  Captions,
  ChevronDown,
  Download,
  FileAudio,
  Film,
  Image as ImageIcon,
  Mic,
  Music,
  Plus,
  Search,
  Shapes,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Video,
  Wand2,
} from "lucide-react";
import { CAP_PRESETS, FX_LABEL, PRESETS, TRANS, engine, fmt } from "../engine/editorEngine";
import { AUDIO_VIDEO_ACCEPT, MEDIA_FILE_ACCEPT } from "../engine/mediaFormats";
import type { MediaItem } from "../types/editor";
import type { RecorderKind } from "./Modals";

export type RailTab = "midia" | "audio" | "texto" | "efeitos" | "transicoes" | "elementos" | "filtros";

interface LeftRailProps {
  activeTab: RailTab;
  onChangeTab: (tab: RailTab) => void;
  onOpenCaptions: () => void;
  onOpenStickers: () => void;
  onOpenRecorder: (kind?: RecorderKind) => void;
  onConfirmDeleteMedia: (m: MediaItem) => void;
  onContextMenuMedia: (e: React.MouseEvent, m: MediaItem) => void;
}

const RAIL_ITEMS: Array<{ id: RailTab; label: string; icon: typeof Film }> = [
  { id: "midia", label: "Mídia", icon: Film },
  { id: "audio", label: "Áudio", icon: Music },
  { id: "texto", label: "Texto", icon: Type },
  { id: "efeitos", label: "Efeitos", icon: Sparkles },
  { id: "transicoes", label: "Transições", icon: ArrowLeftRight },
  { id: "elementos", label: "Elementos", icon: Shapes },
  { id: "filtros", label: "Filtros", icon: SlidersHorizontal },
];

export const LeftRail: React.FC<LeftRailProps> = ({
  activeTab,
  onChangeTab,
  onOpenCaptions,
  onOpenStickers,
  onOpenRecorder,
  onConfirmDeleteMedia,
  onContextMenuMedia,
}) => {
  const [search, setSearch] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const fontRef = useRef<HTMLInputElement>(null);
  const relinkRef = useRef<HTMLInputElement>(null);

  const { media } = engine.S;
  const sc = engine.selClip();
  const hasMissing = media.some((m) => m.missing);

  const filteredMedia = media.filter((m) =>
    !search.trim() ? true : m.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <aside className="flex bg-[#11131D] border border-[#252A3D] rounded-xl min-h-0 overflow-hidden">
      {/* Far-left Icon Rail matching concept */}
      <nav className="w-[68px] shrink-0 bg-[#0D0F17] border-r border-[#252A3D] py-2 px-1.5 flex flex-col gap-1 overflow-y-auto">
        {RAIL_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg text-[10px] font-medium transition-all ${
                active
                  ? "bg-gradient-to-b from-[#7C3AED] to-[#5B21B6] text-white shadow-md"
                  : "text-[#8C95AD] hover:text-[#EEF1F8] hover:bg-[#171A27]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Drawer Content */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        {activeTab === "midia" && (
          <>
            <div className="p-2.5 border-b border-[#252A3D] flex flex-col gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] transition-colors"
                >
                  <span>Importar</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#8C95AD]" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRecorder("screen")}
                  title="Gravar tela, webcam ou locução"
                  className="p-1.5 rounded-lg bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-rose-400"
                >
                  <Video className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => engine.deleteUnused()}
                  disabled={!media.length}
                  title="Limpar arquivos não usados"
                  className="p-1.5 rounded-lg bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#8C95AD] hover:text-[#EEF1F8] disabled:opacity-35"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8C95AD] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Pesquisar..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-[#171A27] border border-[#252A3D] focus:border-[#8B5CF6] rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-[#EEF1F8] placeholder-[#6B748C] outline-none"
                />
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

            {hasMissing && (
              <div className="m-2 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex flex-col gap-1.5">
                <div className="flex items-center gap-1 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Mídias pendentes</span>
                </div>
                <button
                  type="button"
                  onClick={() => relinkRef.current?.click()}
                  className="py-1 px-2 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-[11px] font-medium"
                >
                  Reconectar arquivos
                </button>
                <input
                  ref={relinkRef}
                  type="file"
                  multiple
                  accept={MEDIA_FILE_ACCEPT}
                  hidden
                  onChange={(e) => {
                    if (e.target.files?.length) engine.relinkMissingFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2.5 min-h-0">
              {!filteredMedia.length ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-3 py-8 text-xs text-[#8C95AD] gap-2">
                  <Film className="w-7 h-7 text-[#2A3046]" />
                  <p>
                    {media.length
                      ? "Nenhum arquivo encontrado."
                      : "Importe ou arraste vídeos, músicas e imagens."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
                  {filteredMedia.map((m) => (
                    <div
                      key={m.id}
                      onContextMenu={(e) => onContextMenuMedia(e, m)}
                      className="group relative rounded-lg overflow-hidden bg-[#171A27] border border-[#252A3D] hover:border-[#8B5CF6] transition-colors aspect-[4/3]"
                    >
                      <button
                        type="button"
                        onClick={() => engine.appendClip(m)}
                        title={`${m.name} (${m.kind === "image" ? "imagem" : fmt(m.dur)}) — clique para adicionar`}
                        className="w-full h-full block relative"
                      >
                        {m.missing ? (
                          <div className="w-full h-full flex items-center justify-center bg-[#191524]">
                            <AlertTriangle className="w-5 h-5 text-amber-400" />
                          </div>
                        ) : m.kind === "video" ? (
                          <video
                            src={m.url + "#t=0.5"}
                            muted
                            preload="metadata"
                            playsInline
                            className="w-full h-full object-cover pointer-events-none"
                          />
                        ) : m.kind === "image" ? (
                          <img
                            src={m.url}
                            alt={m.name}
                            className="w-full h-full object-cover pointer-events-none"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#16192C] to-[#0F2438] flex items-center justify-center text-[#38BDF8]">
                            <FileAudio className="w-6 h-6" />
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 px-1.5 py-1 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-left">
                          <div className="text-[10px] font-medium text-white truncate">{m.name}</div>
                          <div className="text-[9px] font-mono-tabular text-[#CBD5E1] truncate">
                            {m.kind === "image" ? (
                              <span className="inline-flex items-center gap-0.5">
                                <ImageIcon className="w-2.5 h-2.5" /> {m.container || "IMG"}
                              </span>
                            ) : (
                              <>
                                {fmt(m.dur)}
                                {m.container ? ` · ${m.container}` : ""}
                                {m.codec ? ` · ${m.codec}` : ""}
                              </>
                            )}
                          </div>
                        </div>
                        <div className="absolute inset-0 bg-[#7C3AED]/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                          <div className="w-6 h-6 rounded-full bg-[#7C3AED] text-white flex items-center justify-center shadow">
                            <Plus className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onConfirmDeleteMedia(m);
                        }}
                        title="Remover da biblioteca"
                        className="absolute top-1 right-1 w-5 h-5 rounded bg-black/75 text-[#8C95AD] hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-10"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === "texto" && (
          <div className="p-3 overflow-y-auto flex flex-col gap-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8C95AD]">
              Texto e Legendas
            </div>
            <button
              type="button"
              onClick={() => engine.addText()}
              className="w-full py-2 px-3 rounded-lg text-xs font-semibold fcf-grad-btn text-white flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar Texto na Tela
            </button>
            <button
              type="button"
              onClick={onOpenCaptions}
              className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] flex items-center justify-center gap-1.5"
            >
              <Captions className="w-3.5 h-3.5 text-[#38BDF8]" />
              Legendas Automáticas
            </button>
            <button
              type="button"
              onClick={() => engine.downloadSrt()}
              className="w-full py-1.5 px-3 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#38BDF8] flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Baixar legendas (.SRT)
            </button>
            <button
              type="button"
              onClick={() => fontRef.current?.click()}
              className="w-full py-1.5 px-3 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#8C95AD] hover:text-[#EEF1F8] flex items-center justify-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-[#8B5CF6]" />
              Importar Fonte (.ttf/.otf)
            </button>
            <input
              ref={fontRef}
              type="file"
              accept=".ttf,.otf,.woff,.woff2"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) await engine.addCustomFontFile(f);
                e.target.value = "";
              }}
            />
            <div className="pt-2 border-t border-[#252A3D] flex flex-col gap-1.5">
              <div className="text-[11px] text-[#8C95AD] font-medium">Modelos de legenda</div>
              {Object.entries(CAP_PRESETS).map(([k, p]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    engine.addText({
                      text: "Legenda de exemplo",
                      tr: "CC",
                      font: p.font,
                      color: p.color,
                      color2: p.color2,
                      style: p.style,
                      size: p.size,
                      anim: p.anim,
                      textCase: p.textCase,
                      strokeWidth: p.strokeWidth,
                      strokeColor: p.strokeColor,
                      bgColor: p.bgColor,
                      bgOpacity: p.bgOpacity,
                    });
                  }}
                  className="text-left p-2 rounded-lg bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] hover:border-[#8B5CF6] transition-colors"
                >
                  <div className="text-xs font-semibold text-[#EEF1F8]" style={{ fontFamily: `"${p.font}", sans-serif` }}>
                    {p.label.split("(")[0].trim()}
                  </div>
                  <div className="text-[10px] text-[#8C95AD]">{p.font} · {p.style}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === "filtros" && (
          <div className="p-3 overflow-y-auto flex flex-col gap-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8C95AD]">
              Nitidez & Filtros
            </div>
            {!sc || engine.clipKind(sc) === "audio" ? (
              <div className="p-3 rounded-lg bg-[#171A27] border border-[#252A3D] text-xs text-[#8C95AD]">
                Selecione um clipe de vídeo ou imagem na linha do tempo para aplicar nitidez e filtros.
              </div>
            ) : (
              <>
                <div className="p-2.5 rounded-lg bg-[#171A27] border border-[#8B5CF6]/40 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#EEF1F8]">Nitidez da Imagem</span>
                    <span className="font-mono-tabular text-[#38BDF8]">{sc.sharp || 0}%</span>
                  </div>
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
                    className="w-full"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      engine.checkpoint();
                      sc.sharp = 50;
                      sc.ct = Math.max(sc.ct, 1.08);
                      engine.notify();
                      engine.toast("Realce de nitidez HD aplicado!");
                    }}
                    className="w-full py-1.5 rounded-md text-[11px] font-semibold fcf-grad-btn text-white"
                  >
                    Aumentar Nitidez HD (50%)
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {Object.keys(PRESETS).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        engine.checkpoint();
                        sc.fx = k;
                        engine.notify();
                      }}
                      className={`py-2 px-2 rounded-lg text-xs font-medium border text-left transition-colors ${
                        sc.fx === k
                          ? "bg-[#7C3AED]/20 border-[#8B5CF6] text-white"
                          : "bg-[#171A27] border-[#252A3D] text-[#8C95AD] hover:text-[#EEF1F8]"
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

        {activeTab === "audio" && (
          <div className="p-3 overflow-y-auto flex flex-col gap-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8C95AD]">
              Ferramentas de Áudio
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full py-2 px-3 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
            >
              Importar Música / Áudio
            </button>
            <button
              type="button"
              onClick={() => onOpenRecorder("voice")}
              className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] flex items-center justify-center gap-1.5"
            >
              <Mic className="w-3.5 h-3.5 text-rose-400" />
              Gravar Locução / Voz
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={AUDIO_VIDEO_ACCEPT}
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) engine.addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            {sc && engine.clipKind(sc) !== "image" ? (
              <>
                {engine.clipKind(sc) === "video" && (
                  <button
                    type="button"
                    onClick={() => engine.separateAudio()}
                    className="w-full py-2 px-3 rounded-lg text-xs bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] text-left"
                  >
                    Separar áudio do vídeo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => engine.normalize(sc)}
                  className="w-full py-2 px-3 rounded-lg text-xs bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] text-left"
                >
                  Normalizar volume automático
                </button>
                <button
                  type="button"
                  onClick={() => engine.cutSilence(sc, engine.S.sil.min, engine.S.sil.pad)}
                  className="w-full py-2 px-3 rounded-lg text-xs bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] text-left"
                >
                  Cortar silêncios do clipe
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const n = await engine.markBeats(sc, engine.S.beat);
                    engine.toast(n + " batidas marcadas.");
                  }}
                  className="w-full py-2 px-3 rounded-lg text-xs bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] text-left"
                >
                  Detectar batidas da música
                </button>
              </>
            ) : (
              <p className="text-xs text-[#8C95AD] mt-1">
                Selecione um clipe com áudio na linha do tempo para ajustar ou cortar silêncios.
              </p>
            )}
          </div>
        )}

        {activeTab === "efeitos" && (
          <div className="p-3 overflow-y-auto flex flex-col gap-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8C95AD]">
              Efeitos Especiais
            </div>
            {!sc || engine.clipKind(sc) === "audio" ? (
              <p className="text-xs text-[#8C95AD]">Selecione um clipe de vídeo ou imagem para aplicar efeitos.</p>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    engine.checkpoint();
                    sc.ck.on = !sc.ck.on;
                    engine.notify();
                  }}
                  className={`w-full py-2 px-3 rounded-lg text-xs border text-left ${
                    sc.ck.on ? "bg-[#7C3AED]/20 border-[#8B5CF6] text-white" : "bg-[#171A27] border-[#252A3D] text-[#EEF1F8]"
                  }`}
                >
                  Chroma Key (Tela Verde): {sc.ck.on ? "Ligado" : "Desligado"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engine.checkpoint();
                    sc.gl = sc.gl ? 0 : 12;
                    engine.notify();
                  }}
                  className={`w-full py-2 px-3 rounded-lg text-xs border text-left ${
                    sc.gl ? "bg-[#7C3AED]/20 border-[#8B5CF6] text-white" : "bg-[#171A27] border-[#252A3D] text-[#EEF1F8]"
                  }`}
                >
                  Glitch RGB: {sc.gl ? "Ligado" : "Desligado"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engine.checkpoint();
                    sc.shk = sc.shk ? 0 : 10;
                    engine.notify();
                  }}
                  className={`w-full py-2 px-3 rounded-lg text-xs border text-left ${
                    sc.shk ? "bg-[#7C3AED]/20 border-[#8B5CF6] text-white" : "bg-[#171A27] border-[#252A3D] text-[#EEF1F8]"
                  }`}
                >
                  Tremor de câmera: {sc.shk ? "Ligado" : "Desligado"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engine.checkpoint();
                    sc.vig = sc.vig ? 0 : 0.6;
                    engine.notify();
                  }}
                  className={`w-full py-2 px-3 rounded-lg text-xs border text-left ${
                    sc.vig ? "bg-[#7C3AED]/20 border-[#8B5CF6] text-white" : "bg-[#171A27] border-[#252A3D] text-[#EEF1F8]"
                  }`}
                >
                  Vinheta escura: {sc.vig ? "Ligado" : "Desligado"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engine.S.itab = "fx";
                    engine.notify();
                  }}
                  className="mt-1 py-1.5 px-3 rounded-lg text-xs font-medium bg-[#1F2334] text-[#38BDF8] flex items-center justify-center gap-1"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Abrir ajustes completos no Inspetor
                </button>
              </>
            )}
          </div>
        )}

        {activeTab === "transicoes" && (
          <div className="p-3 overflow-y-auto flex flex-col gap-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8C95AD]">
              Transições entre cenas
            </div>
            {!sc || engine.clipKind(sc) === "audio" ? (
              <p className="text-xs text-[#8C95AD]">Selecione um clipe de vídeo ou imagem para escolher a transição.</p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 pb-1 text-xs">
                  <span className="text-[#9AA3BA]">Duração</span>
                  <input
                    type="range"
                    min={0.2}
                    max={3}
                    step={0.1}
                    value={sc.td}
                    onPointerDown={() => engine.checkpoint()}
                    onChange={(e) => {
                      sc.td = parseFloat(e.target.value);
                      engine.notify();
                    }}
                    className="flex-1 h-1.5 bg-[#252A3D] rounded-lg appearance-none cursor-pointer"
                  />
                  <span className="font-mono-tabular tabular-nums text-[11px] text-[#EEF1F8] w-10 text-right">
                    {sc.td.toFixed(1)}s
                  </span>
                </div>
                {TRANS.map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      engine.checkpoint();
                      sc.trans = id;
                      engine.notify();
                    }}
                    className={`w-full py-2 px-3 rounded-lg text-xs border text-left ${
                      sc.trans === id
                        ? "bg-[#7C3AED]/20 border-[#8B5CF6] text-white"
                        : "bg-[#171A27] border-[#252A3D] text-[#EEF1F8]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => engine.applyOverlap(sc)}
                  className="mt-1 py-2 px-3 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
                >
                  Aplicar transição com clipe anterior
                </button>
              </>
            )}
          </div>
        )}

        {activeTab === "elementos" && (
          <div className="p-3 overflow-y-auto flex flex-col gap-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8C95AD]">
              Elementos & Ferramentas
            </div>
            <button
              type="button"
              onClick={onOpenStickers}
              className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] flex items-center gap-2"
            >
              <Shapes className="w-4 h-4 text-[#8B5CF6]" />
              Adesivos & Emojis
            </button>
            <button
              type="button"
              onClick={() => engine.freezeFrame()}
              className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] flex items-center gap-2"
            >
              <Snowflake className="w-4 h-4 text-[#38BDF8]" />
              Congelar quadro (2s)
            </button>
            <button
              type="button"
              onClick={() => engine.addMarkerAt()}
              className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] flex items-center gap-2"
            >
              <Bookmark className="w-4 h-4 text-amber-400" />
              Adicionar marcador (M)
            </button>

            <div className="pt-2 border-t border-[#252A3D] flex flex-col gap-1.5">
              <div className="text-[11px] text-[#8C95AD] font-medium">Fundos & Molduras</div>
              <button
                type="button"
                onClick={() => engine.addGeneratedGraphic("cinema")}
                className="w-full py-1.5 px-2.5 rounded-lg text-xs bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] text-left"
              >
                Barras Cinema (2.35:1)
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => engine.addGeneratedGraphic("violet")}
                  className="py-1.5 px-2 rounded-lg text-[11px] bg-gradient-to-r from-[#4C1D95] to-[#0284C7] text-white font-medium"
                >
                  Gradiente
                </button>
                <button
                  type="button"
                  onClick={() => engine.addGeneratedGraphic("black")}
                  className="py-1.5 px-2 rounded-lg text-[11px] bg-black border border-[#252A3D] text-[#EEF1F8]"
                >
                  Fundo Preto
                </button>
                <button
                  type="button"
                  onClick={() => engine.addGeneratedGraphic("white")}
                  className="py-1.5 px-2 rounded-lg text-[11px] bg-white text-[#090A0F] font-medium"
                >
                  Fundo Branco
                </button>
                <button
                  type="button"
                  onClick={() => engine.addGeneratedGraphic("green")}
                  className="py-1.5 px-2 rounded-lg text-[11px] bg-[#00cc00] text-[#042404] font-semibold"
                >
                  Chroma Verde
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

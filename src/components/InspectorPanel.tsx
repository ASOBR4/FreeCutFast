import React, { useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Crosshair,
  Diamond,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Wand2,
} from "lucide-react";
import {
  AP_LABEL,
  APRESETS,
  BLENDS,
  FX_LABEL,
  PRESETS,
  TRANS,
  engine,
  fmt,
} from "../engine/editorEngine";
import type {
  CaptionAnim,
  CaptionStyle,
  Clip,
  TextAlign,
  TextCase,
  TextOverlay,
} from "../types/editor";

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
  onKeyframe?: () => void;
  keyActive?: boolean;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
  onKeyframe,
  keyActive,
}) => (
  <div className="flex items-center gap-2 text-xs">
    <span className="text-[#9AA3BA] w-24 shrink-0 truncate" title={label}>
      {label}
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onPointerDown={() => engine.checkpoint()}
      onKeyDown={() => engine.checkpoint()}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="flex-1 h-1.5 bg-[#252A3D] rounded-lg appearance-none cursor-pointer"
    />
    {onKeyframe && (
      <button
        type="button"
        onClick={onKeyframe}
        title={keyActive ? "Remover keyframe neste ponto" : "Adicionar keyframe neste ponto"}
        className={`p-1 rounded border transition-colors shrink-0 ${
          keyActive
            ? "bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8]"
            : "bg-[#171A27] border-[#252A3D] text-[#8C95AD] hover:text-amber-300"
        }`}
      >
        <Diamond className="w-2.5 h-2.5" />
      </button>
    )}
    <span className="font-mono-tabular tabular-nums text-[11px] text-[#EEF1F8] bg-[#171A27] border border-[#252A3D] rounded px-1.5 py-0.5 w-14 text-right shrink-0">
      {display}
    </span>
  </div>
);

interface SelectRowProps {
  label: string;
  value: string;
  options: Array<[string, string]>;
  onChange: (v: string) => void;
}

const SelectRow: React.FC<SelectRowProps> = ({ label, value, options, onChange }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-xs text-[#9AA3BA]">{label}</label>
    <select
      value={value}
      onChange={(e) => {
        engine.checkpoint();
        onChange(e.target.value);
      }}
      className="w-full bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-1.5 text-xs text-[#EEF1F8] outline-none focus:border-[#8B5CF6]"
    >
      {options.map(([val, lbl]) => (
        <option key={val} value={val}>
          {lbl}
        </option>
      ))}
    </select>
  </div>
);

interface CheckRowProps {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

const CheckRow: React.FC<CheckRowProps> = ({ label, checked, onChange }) => (
  <label className="flex items-center gap-2 text-xs text-[#EEF1F8] cursor-pointer select-none">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => {
        engine.checkpoint();
        onChange(e.target.checked);
      }}
      className="w-3.5 h-3.5 rounded border-[#252A3D] bg-[#171A27] accent-[#8B5CF6]"
    />
    <span>{label}</span>
  </label>
);

const Accordion: React.FC<{ title: string; defaultOpen?: boolean; children: React.ReactNode }> = ({
  title,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#252A3D] pb-2.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between py-1.5 text-xs font-semibold text-[#EEF1F8] hover:text-white"
      >
        <span className="flex items-center gap-1.5">
          {open ? <ChevronDown className="w-3.5 h-3.5 text-[#8B5CF6]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#8C95AD]" />}
          {title}
        </span>
      </button>
      {open && <div className="pt-2 flex flex-col gap-3">{children}</div>}
    </div>
  );
};

const POS_GRID: Array<{ id: string; label: string; x: number; y: number }> = [
  { id: "tl", label: "↖", x: 0.16, y: 0.15 },
  { id: "tc", label: "↑", x: 0.5, y: 0.15 },
  { id: "tr", label: "↗", x: 0.84, y: 0.15 },
  { id: "ml", label: "←", x: 0.16, y: 0.5 },
  { id: "mc", label: "•", x: 0.5, y: 0.5 },
  { id: "mr", label: "→", x: 0.84, y: 0.5 },
  { id: "bl", label: "↙", x: 0.16, y: 0.84 },
  { id: "bc", label: "↓", x: 0.5, y: 0.84 },
  { id: "br", label: "↘", x: 0.84, y: 0.84 },
];

export const InspectorPanel: React.FC = () => {
  const [textTab, setTextTab] = useState<"pos" | "font" | "fx">("pos");
  const fontInputRef = useRef<HTMLInputElement>(null);

  engine.normalizeSel();
  const c = engine.selClip();
  const t = engine.selText();
  const multi = engine.S.msel.length > 1;
  const items = engine.selItems();

  const updateClip = (fn: (clip: Clip) => void) => {
    if (!c) return;
    fn(c);
    engine.S.dirty = true;
    engine.notify();
  };

  const updateText = (fn: (txt: TextOverlay) => void) => {
    if (!t) return;
    fn(t);
    engine.S.dirty = true;
    engine.notify();
  };

  if (multi) {
    const clips = items.filter((o) => o.type === "clip").map((o) => o.it as Clip);
    const nt = items.length - clips.length;
    const withAud = clips.filter((cl) => engine.clipKind(cl) !== "image");
    const avgVol = withAud.length ? withAud.reduce((a, cl) => a + cl.vol, 0) / withAud.length : 1;

    return (
      <section className="flex flex-col bg-[#11131D] border border-[#252A3D] rounded-xl min-h-0 overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-[#252A3D] text-xs font-semibold text-[#EEF1F8]">
          Seleção múltipla ({items.length})
        </div>
        <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3.5">
          <div className="text-xs text-[#8C95AD]">
            {clips.length} clipe(s) · {nt} texto(s)
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => engine.duplicateSel()} className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]">
              Duplicar
            </button>
            <button type="button" onClick={() => engine.deleteSel(false)} className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#171A27] hover:border-rose-500 hover:text-rose-400 border border-[#252A3D] text-[#EEF1F8]">
              Excluir
            </button>
            <button type="button" onClick={() => engine.deleteSel(true)} className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#171A27] hover:border-rose-500 hover:text-rose-400 border border-[#252A3D] text-[#EEF1F8]">
              Fechar espaço
            </button>
          </div>
          {withAud.length > 0 && (
            <SliderRow
              label="Volume"
              value={avgVol}
              min={0}
              max={2}
              step={0.05}
              display={Math.round(avgVol * 100) + "%"}
              onChange={(v) => {
                for (const cl of withAud) cl.vol = v;
                engine.notify();
              }}
            />
          )}
        </div>
      </section>
    );
  }

  // Text / Caption Inspector
  if (t) {
    const allFonts = engine.getAllFonts();
    const isCaptionTrack = t.tr === "CC";

    return (
      <section className="flex flex-col bg-[#11131D] border border-[#252A3D] rounded-xl min-h-0 overflow-hidden">
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#252A3D] shrink-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#EEF1F8]">
            <Type className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <span>{isCaptionTrack ? "Legenda" : "Texto"}</span>
          </div>
          <span className="text-[11px] font-mono-tabular text-[#8C95AD]">
            {fmt(t.start)} – {fmt(t.end)}
          </span>
        </div>

        <div className="grid grid-cols-3 border-b border-[#252A3D] bg-[#0D0F17] shrink-0">
          {[
            ["pos", "Posição"],
            ["font", "Fonte & Tam."],
            ["fx", "Efeitos"],
          ].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTextTab(k as "pos" | "font" | "fx")}
              className={`py-2 text-xs font-semibold border-b-2 transition-colors ${
                textTab === k
                  ? "border-[#8B5CF6] text-[#EEF1F8] bg-[#11131D]"
                  : "border-transparent text-[#8C95AD] hover:text-[#EEF1F8]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3.5 min-h-0">
          {textTab === "pos" && (
            <>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-[#9AA3BA]">Conteúdo</label>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!t.text.trim()) return;
                      try {
                        const res = await engine.smartFormatScript(t.text, engine.S.cap.lang || "pt-BR", true, true);
                        engine.checkpoint();
                        updateText((txt) => {
                          txt.text = res.text;
                          txt.words = undefined;
                          txt.words = engine.ensureCaptionWords(txt);
                        });
                        engine.toast("Pontuação e palavras atualizadas!");
                      } catch (err) {
                        engine.toast((err as Error)?.message || "Erro ao pontuar texto.");
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A78BFA] hover:underline"
                  >
                    <Wand2 className="w-3 h-3" />
                    Pontuar com IA
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={t.text}
                  onFocus={() => engine.checkpoint()}
                  onChange={(e) =>
                    updateText((txt) => {
                      txt.text = e.target.value;
                      txt.words = engine.ensureCaptionWords(txt);
                    })
                  }
                  className="w-full bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-2 text-xs text-[#EEF1F8] outline-none focus:border-[#8B5CF6] resize-y"
                />
              </div>

              {isCaptionTrack && (
                <div className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-[#0D0F18] border border-[#252A3D]">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#A78BFA]">
                      Palavras identificadas
                    </span>
                    <span className="text-[10px] text-[#8C95AD]">Clique: tempo · ★: destaque</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {engine.ensureCaptionWords(t).map((w, wIdx) => (
                      <span
                        key={`${t.id}-w-${wIdx}`}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] border ${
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
                          onClick={() => engine.toggleCaptionWordEmphasis(t.id, wIdx)}
                          title="Destacar palavra na cor 2"
                          className={`text-[10px] ${w.emphasis ? "text-[#38BDF8]" : "text-[#64748B] hover:text-[#CBD5E1]"}`}
                        >
                          ★
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[#9AA3BA]">Início (s)</label>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    value={Number(t.start.toFixed(1))}
                    onFocus={() => engine.checkpoint()}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (isFinite(v)) updateText((txt) => (txt.start = Math.max(0, Math.min(v, txt.end - 0.2))));
                    }}
                    className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-[#EEF1F8]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[#9AA3BA]">Fim (s)</label>
                  <input
                    type="number"
                    step={0.1}
                    min={0.2}
                    value={Number(t.end.toFixed(1))}
                    onFocus={() => engine.checkpoint()}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (isFinite(v)) updateText((txt) => (txt.end = Math.max(v, txt.start + 0.2)));
                    }}
                    className="bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-[#EEF1F8]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-[#252A3D]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8C95AD]">
                    Posicionar na tela
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      engine.checkpoint();
                      updateText((txt) => {
                        txt.x = 0.5;
                        txt.y = 0.84;
                      });
                    }}
                    className="text-[11px] text-[#38BDF8] hover:underline"
                  >
                    Padrão base
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5 bg-[#171A27] p-1.5 rounded-lg border border-[#252A3D]">
                  {POS_GRID.map((p) => {
                    const active = Math.abs(t.x - p.x) < 0.06 && Math.abs(t.y - p.y) < 0.06;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          engine.checkpoint();
                          updateText((txt) => {
                            txt.x = p.x;
                            txt.y = p.y;
                            if (p.id.endsWith("l")) txt.align = "left";
                            else if (p.id.endsWith("r")) txt.align = "right";
                            else txt.align = "center";
                          });
                        }}
                        className={`py-1.5 rounded text-xs font-semibold transition-colors ${
                          active
                            ? "bg-[#7C3AED] text-white"
                            : "bg-[#11131D] text-[#8C95AD] hover:text-[#EEF1F8]"
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                <SliderRow label="Posição X" value={Math.round(t.x * 100)} min={5} max={95} step={1} display={Math.round(t.x * 100) + "%"} onChange={(v) => updateText((txt) => (txt.x = v / 100))} />
                <SliderRow label="Posição Y" value={Math.round(t.y * 100)} min={5} max={95} step={1} display={Math.round(t.y * 100) + "%"} onChange={(v) => updateText((txt) => (txt.y = v / 100))} />
                <SliderRow label="Rotação" value={t.rot || 0} min={-45} max={45} step={1} display={(t.rot || 0) + "°"} onChange={(v) => updateText((txt) => (txt.rot = v))} />
              </div>
            </>
          )}

          {textTab === "font" && (
            <>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-[#9AA3BA]">Fonte ({allFonts.length})</label>
                  <button
                    type="button"
                    onClick={() => fontInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#38BDF8] hover:underline"
                  >
                    <Upload className="w-3 h-3" />
                    + Adicionar fonte
                  </button>
                  <input
                    ref={fontInputRef}
                    type="file"
                    accept=".ttf,.otf,.woff,.woff2"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const opt = await engine.addCustomFontFile(f);
                        if (opt) {
                          engine.checkpoint();
                          updateText((txt) => (txt.font = opt.family));
                        }
                      }
                      e.target.value = "";
                    }}
                  />
                </div>
                <select
                  value={t.font || "Space Grotesk"}
                  onChange={(e) => {
                    engine.checkpoint();
                    updateText((txt) => (txt.font = e.target.value));
                  }}
                  style={{ fontFamily: `"${t.font || "Space Grotesk"}", sans-serif` }}
                  className="w-full bg-[#171A27] border border-[#252A3D] rounded-lg px-2.5 py-2 text-xs text-[#EEF1F8]"
                >
                  {allFonts.map((f) => (
                    <option key={f.family} value={f.family}>
                      {f.label} · {f.category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#9AA3BA]">Tamanho rápido</span>
                  <div className="flex gap-1">
                    {[["P", 4.5], ["M", 6.5], ["G", 9], ["GG", 13]].map(([lbl, sz]) => (
                      <button
                        key={String(lbl)}
                        type="button"
                        onClick={() => {
                          engine.checkpoint();
                          updateText((txt) => (txt.size = Number(sz)));
                        }}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                          Math.abs(t.size - Number(sz)) < 0.4
                            ? "bg-[#7C3AED] border-[#8B5CF6] text-white"
                            : "bg-[#171A27] border-[#252A3D] text-[#8C95AD]"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
                <SliderRow label="Tamanho" value={t.size} min={2} max={30} step={0.5} display={t.size.toFixed(1)} onChange={(v) => updateText((txt) => (txt.size = v))} />
              </div>

              <SliderRow label="Largura máx." value={t.maxWidth ?? 88} min={25} max={98} step={1} display={(t.maxWidth ?? 88) + "%"} onChange={(v) => updateText((txt) => (txt.maxWidth = v))} />

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[#9AA3BA]">Alinhamento</label>
                  <div className="grid grid-cols-3 gap-1 bg-[#171A27] p-1 rounded-lg border border-[#252A3D]">
                    {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as Array<[TextAlign, typeof AlignCenter]>).map(([al, Icon]) => (
                      <button
                        key={al}
                        type="button"
                        onClick={() => {
                          engine.checkpoint();
                          updateText((txt) => (txt.align = al));
                        }}
                        className={`py-1 rounded flex items-center justify-center ${
                          (t.align || "center") === al ? "bg-[#7C3AED] text-white" : "text-[#8C95AD]"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>
                </div>
                <SelectRow
                  label="Caixa"
                  value={t.textCase || "original"}
                  options={[["original", "Original"], ["upper", "MAIÚSCULAS"], ["lower", "minúsculas"], ["title", "Título"]]}
                  onChange={(v) => updateText((txt) => (txt.textCase = v as TextCase))}
                />
              </div>

              <SliderRow label="Espaçamento" value={t.letterSpacing || 0} min={-3} max={16} step={0.5} display={(t.letterSpacing || 0).toFixed(1)} onChange={(v) => updateText((txt) => (txt.letterSpacing = v))} />
              <SliderRow label="Entrelinha" value={t.lineHeight || 1.2} min={0.9} max={2} step={0.05} display={(t.lineHeight || 1.2).toFixed(2) + "×"} onChange={(v) => updateText((txt) => (txt.lineHeight = v))} />
            </>
          )}

          {textTab === "fx" && (
            <>
              <SelectRow
                label="Efeito visual da legenda"
                value={t.style}
                options={[
                  ["contorno", "Contorno (borda)"],
                  ["caixa-karaoke", "Caixa por palavra (Pill)"],
                  ["karaoke", "Karaokê (palavra por palavra)"],
                  ["caixa", "Caixa de fundo"],
                  ["subtitulo", "Subtítulo Cinema/Podcast"],
                  ["neon", "Neon / Brilho"],
                  ["gradiente", "Gradiente 2 cores"],
                  ["3d", "Bloco 3D"],
                  ["sombra", "Sombra projetada"],
                  ["nenhum", "Sem efeito"],
                ]}
                onChange={(v) => updateText((txt) => (txt.style = v as CaptionStyle))}
              />

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[#9AA3BA]">Cor principal</label>
                  <input type="color" value={t.color} onFocus={() => engine.checkpoint()} onChange={(e) => updateText((txt) => (txt.color = e.target.value))} className="w-full h-8 bg-[#171A27] border border-[#252A3D] rounded-lg p-0.5 cursor-pointer" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[#9AA3BA]">
                    {t.style === "caixa-karaoke" || t.style === "karaoke"
                      ? "Cor palavra ativa"
                      : t.style === "gradiente"
                        ? "Cor 2"
                        : "Cor destaque (★)"}
                  </label>
                  <input type="color" value={t.color2 || "#38bdf8"} onFocus={() => engine.checkpoint()} onChange={(e) => updateText((txt) => (txt.color2 = e.target.value))} className="w-full h-8 bg-[#171A27] border border-[#252A3D] rounded-lg p-0.5 cursor-pointer" />
                </div>
                {(t.style === "contorno" || t.style === "gradiente" || t.style === "karaoke" || t.style === "caixa-karaoke" || t.style === "3d" || t.style === "neon") && (
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-[#9AA3BA]">Cor contorno/3D</label>
                    <input type="color" value={t.strokeColor || "#000000"} onFocus={() => engine.checkpoint()} onChange={(e) => updateText((txt) => (txt.strokeColor = e.target.value))} className="w-full h-8 bg-[#171A27] border border-[#252A3D] rounded-lg p-0.5 cursor-pointer" />
                  </div>
                )}
                {(t.style === "caixa" || t.style === "subtitulo") && (
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-[#9AA3BA]">Cor da caixa</label>
                    <input type="color" value={t.bgColor || "#0b0d11"} onFocus={() => engine.checkpoint()} onChange={(e) => updateText((txt) => (txt.bgColor = e.target.value))} className="w-full h-8 bg-[#171A27] border border-[#252A3D] rounded-lg p-0.5 cursor-pointer" />
                  </div>
                )}
                {t.style === "neon" && (
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-[#9AA3BA]">Cor Neon</label>
                    <input type="color" value={t.glowColor || "#8b5cf6"} onFocus={() => engine.checkpoint()} onChange={(e) => updateText((txt) => (txt.glowColor = e.target.value))} className="w-full h-8 bg-[#171A27] border border-[#252A3D] rounded-lg p-0.5 cursor-pointer" />
                  </div>
                )}
              </div>

              {(t.style === "contorno" || t.style === "gradiente" || t.style === "karaoke" || t.style === "caixa-karaoke" || t.style === "neon") && (
                <SliderRow label="Espessura" value={t.strokeWidth ?? 12} min={0} max={28} step={1} display={String(t.strokeWidth ?? 12)} onChange={(v) => updateText((txt) => (txt.strokeWidth = v))} />
              )}
              {(t.style === "caixa" || t.style === "subtitulo") && (
                <>
                  <SliderRow label="Opac. caixa" value={t.bgOpacity ?? 0.76} min={0.1} max={1} step={0.05} display={Math.round((t.bgOpacity ?? 0.76) * 100) + "%"} onChange={(v) => updateText((txt) => (txt.bgOpacity = v))} />
                  <SliderRow label="Raio borda" value={t.bgRadius ?? 12} min={0} max={36} step={1} display={(t.bgRadius ?? 12) + " px"} onChange={(v) => updateText((txt) => (txt.bgRadius = v))} />
                  <SliderRow label="Margem" value={t.bgPad ?? 14} min={4} max={36} step={1} display={(t.bgPad ?? 14) + " px"} onChange={(v) => updateText((txt) => (txt.bgPad = v))} />
                </>
              )}
              {t.style === "neon" && (
                <SliderRow label="Brilho Neon" value={t.glowSize ?? 18} min={4} max={40} step={1} display={String(t.glowSize ?? 18)} onChange={(v) => updateText((txt) => (txt.glowSize = v))} />
              )}

              <SliderRow label="Opacidade" value={t.opacity ?? 1} min={0.1} max={1} step={0.05} display={Math.round((t.opacity ?? 1) * 100) + "%"} onChange={(v) => updateText((txt) => (txt.opacity = v))} />

              <div className="pt-2 border-t border-[#252A3D] flex flex-col gap-2.5">
                <SelectRow
                  label="Animação"
                  value={t.anim || "none"}
                  options={[
                    ["none", "Nenhuma"],
                    ["fade", "Fade"],
                    ["pop", "Pop (quique)"],
                    ["subir", "Subir"],
                    ["descer", "Descer"],
                    ["zoom", "Zoom suave"],
                    ["esq", "Deslizar esquerda"],
                    ["dir", "Deslizar direita"],
                    ["typewriter", "Digitação"],
                    ["pulso", "Pulso"],
                  ]}
                  onChange={(v) => updateText((txt) => (txt.anim = v as CaptionAnim))}
                />
                {t.anim !== "none" && (
                  <SliderRow label="Duração" value={t.animDur ?? 0.35} min={0.1} max={1.5} step={0.05} display={(t.animDur ?? 0.35).toFixed(2) + " s"} onChange={(v) => updateText((txt) => (txt.animDur = v))} />
                )}
              </div>
            </>
          )}

          {isCaptionTrack && (
            <div className="pt-2 border-t border-[#252A3D] flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => engine.applyCapStyle(t, true)}
                className="w-full py-2 px-3 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
              >
                Aplicar estilo e posição a todas as legendas
              </button>
              <button
                type="button"
                onClick={() => engine.applyPositionToAllCaptions(t.x, t.y)}
                className="w-full py-1.5 px-3 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]"
              >
                Aplicar só esta posição a todas
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  // Clip Inspector matching concept tabs: Vídeo | Áudio | Cor | Efeitos
  if (c) {
    const kind = engine.clipKind(c),
      isV = kind !== "audio",
      hasAud = kind !== "image";
    const tabs: Array<[string, string]> = [];
    if (isV) tabs.push(["mov", "Vídeo"], ["cor", "Cor"], ["fx", "Efeitos"]);
    if (hasAud) tabs.push(["aud", "Áudio"]);
    if (!tabs.some((tb) => tb[0] === engine.S.itab)) {
      if (isV) engine.S.itab = "mov";
      else engine.S.itab = "aud";
    }
    const activeTab = engine.S.itab;
    const mCur = engine.xf(c, engine.S.t - c.s);
    const db = (v: number) => (v > 0 ? "+" : "") + v + " dB";

    return (
      <section className="flex flex-col bg-[#11131D] border border-[#252A3D] rounded-xl min-h-0 overflow-hidden">
        {/* Top segmented tabs matching concept: Vídeo | Áudio | Cor | Efeitos */}
        <div className="flex items-center border-b border-[#252A3D] bg-[#0D0F17] px-2 pt-1.5 gap-1 shrink-0">
          {tabs.map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                engine.S.itab = id;
                engine.notify();
              }}
              className={`flex-1 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === id
                  ? "border-[#8B5CF6] text-[#EEF1F8]"
                  : "border-transparent text-[#8C95AD] hover:text-[#EEF1F8]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3 min-h-0">
          {activeTab === "mov" && (
            <>
              <div className="flex items-center gap-1.5 pb-1">
                <button
                  type="button"
                  onClick={() => engine.copyClipStyle(c)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8]"
                >
                  <Copy className="w-3 h-3 text-[#8B5CF6]" />
                  Copiar estilo
                </button>
                <button
                  type="button"
                  disabled={!engine.hasCopiedStyle()}
                  onClick={() => engine.pasteClipStyle(c)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] disabled:opacity-40"
                >
                  <ClipboardPaste className="w-3 h-3 text-[#38BDF8]" />
                  Colar estilo
                </button>
              </div>

              <Accordion title="Transformar & PiP" defaultOpen>
                <SliderRow
                  label="Escala"
                  value={mCur.sc * 100}
                  min={10}
                  max={400}
                  step={1}
                  display={Math.round(mCur.sc * 100) + "%"}
                  onChange={(v) => engine.setMotion(c, "sc", v / 100)}
                  onKeyframe={() => engine.toggleKeyAt(c)}
                  keyActive={engine.hasKeyAt(c)}
                />
                <SliderRow
                  label="Posição X"
                  value={mCur.x}
                  min={-100}
                  max={100}
                  step={0.5}
                  display={mCur.x.toFixed(1)}
                  onChange={(v) => engine.setMotion(c, "x", v)}
                  onKeyframe={() => engine.toggleKeyAt(c)}
                  keyActive={engine.hasKeyAt(c)}
                />
                <SliderRow
                  label="Posição Y"
                  value={mCur.y}
                  min={-100}
                  max={100}
                  step={0.5}
                  display={mCur.y.toFixed(1)}
                  onChange={(v) => engine.setMotion(c, "y", v)}
                  onKeyframe={() => engine.toggleKeyAt(c)}
                  keyActive={engine.hasKeyAt(c)}
                />
                <SliderRow
                  label="Rotação"
                  value={mCur.rot}
                  min={-180}
                  max={180}
                  step={1}
                  display={mCur.rot.toFixed(1) + "°"}
                  onChange={(v) => engine.setMotion(c, "rot", v)}
                  onKeyframe={() => engine.toggleKeyAt(c)}
                  keyActive={engine.hasKeyAt(c)}
                />
                <div className="pt-1 flex flex-col gap-1.5">
                  <span className="text-[11px] text-[#9AA3BA]">Layout rápido (PiP / Tela dividida)</span>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        ["full", "Cheia"],
                        ["pip-tr", "PiP ↗"],
                        ["pip-br", "PiP ↘"],
                        ["pip-bl", "PiP ↙"],
                        ["split-l", "Esq ½"],
                        ["split-r", "Dir ½"],
                        ["split-t", "Topo ½"],
                        ["split-b", "Base ½"],
                      ] as const
                    ).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => engine.applyLayoutPreset(c, id)}
                        className="py-1 px-1 rounded text-[10px] font-medium bg-[#171A27] hover:bg-[#7C3AED] border border-[#252A3D] text-[#CBD5E1] hover:text-white transition-colors"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </Accordion>

              <Accordion title="Recorte / Bordas / Máscara">
                <SliderRow label="Recorte Esq." value={c.cropL || 0} min={0} max={45} step={1} display={(c.cropL || 0) + "%"} onChange={(v) => updateClip((cl) => (cl.cropL = v))} />
                <SliderRow label="Recorte Dir." value={c.cropR || 0} min={0} max={45} step={1} display={(c.cropR || 0) + "%"} onChange={(v) => updateClip((cl) => (cl.cropR = v))} />
                <SliderRow label="Recorte Topo" value={c.cropT || 0} min={0} max={45} step={1} display={(c.cropT || 0) + "%"} onChange={(v) => updateClip((cl) => (cl.cropT = v))} />
                <SliderRow label="Recorte Base" value={c.cropB || 0} min={0} max={45} step={1} display={(c.cropB || 0) + "%"} onChange={(v) => updateClip((cl) => (cl.cropB = v))} />
                <SliderRow label="Arredondar" value={c.cornerR || 0} min={0} max={120} step={2} display={(c.cornerR || 0) + " px"} onChange={(v) => updateClip((cl) => (cl.cornerR = v))} />
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <SliderRow label="Borda" value={c.borderW || 0} min={0} max={24} step={1} display={(c.borderW || 0) + " px"} onChange={(v) => updateClip((cl) => (cl.borderW = v))} />
                  </div>
                  {(c.borderW || 0) > 0 && (
                    <input
                      type="color"
                      value={c.borderColor || "#ffffff"}
                      onFocus={() => engine.checkpoint()}
                      onChange={(e) => updateClip((cl) => (cl.borderColor = e.target.value))}
                      title="Cor da borda"
                      className="w-7 h-7 bg-[#171A27] border border-[#252A3D] rounded p-0.5 cursor-pointer shrink-0"
                    />
                  )}
                </div>
                <SelectRow
                  label="Formato da máscara"
                  value={c.mask}
                  options={[
                    ["none", "Nenhuma"],
                    ["circle", "Círculo"],
                    ["oval", "Elipse (Oval)"],
                    ["rect", "Retângulo"],
                    ["rounded", "Retângulo arredondado"],
                    ["diamond", "Losango"],
                    ["heart", "Coração"],
                    ["star", "Estrela"],
                  ]}
                  onChange={(v) => updateClip((cl) => (cl.mask = v))}
                />
                {c.mask !== "none" && (
                  <>
                    <SliderRow label="Tam. máscara" value={c.msz} min={0.1} max={1.5} step={0.05} display={Math.round(c.msz * 100) + "%"} onChange={(v) => updateClip((cl) => (cl.msz = v))} />
                    <SliderRow label="Máscara X" value={c.maskX || 0} min={-50} max={50} step={1} display={(c.maskX || 0) + "%"} onChange={(v) => updateClip((cl) => (cl.maskX = v))} />
                    <SliderRow label="Máscara Y" value={c.maskY || 0} min={-50} max={50} step={1} display={(c.maskY || 0) + "%"} onChange={(v) => updateClip((cl) => (cl.maskY = v))} />
                  </>
                )}
                <div className="flex flex-wrap gap-3 pt-1">
                  <CheckRow label="Espelhar horizontal" checked={c.flip} onChange={(v) => updateClip((cl) => (cl.flip = v))} />
                  <CheckRow label="Espelhar vertical" checked={!!c.flipV} onChange={(v) => updateClip((cl) => (cl.flipV = v))} />
                </div>
              </Accordion>

              <Accordion title="Composição & Tempo" defaultOpen>
                <SliderRow
                  label="Opacidade"
                  value={mCur.op * 100}
                  min={0}
                  max={100}
                  step={1}
                  display={Math.round(mCur.op * 100) + "%"}
                  onChange={(v) => engine.setMotion(c, "op", v / 100)}
                  onKeyframe={() => engine.toggleKeyAt(c)}
                  keyActive={engine.hasKeyAt(c)}
                />
                <SelectRow label="Mistura" value={c.blend} options={BLENDS} onChange={(v) => updateClip((cl) => (cl.blend = v as GlobalCompositeOperation))} />
                {kind !== "image" ? (
                  <SliderRow label="Velocidade" value={c.spd} min={0.25} max={4} step={0.05} display={c.spd.toFixed(2) + "×"} onChange={(v) => { c.spd = v; engine.relayout(); }} />
                ) : (
                  <SliderRow label="Duração" value={c.b} min={0.5} max={60} step={0.5} display={c.b.toFixed(1) + " s"} onChange={(v) => { c.b = v; engine.relayout(); }} />
                )}
                <SliderRow label="Fade in" value={c.fi} min={0} max={5} step={0.1} display={c.fi.toFixed(1) + " s"} onChange={(v) => updateClip((cl) => (cl.fi = v))} />
                <SliderRow label="Fade out" value={c.fo} min={0} max={5} step={0.1} display={c.fo.toFixed(1) + " s"} onChange={(v) => updateClip((cl) => (cl.fo = v))} />
              </Accordion>

              <Accordion title="Keyframes, Ken Burns & Saída">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={() => engine.addKey(c)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]">
                    <Diamond className="w-3 h-3 text-amber-400" />
                    Keyframe
                  </button>
                  <button type="button" disabled={!c.kf.length} onClick={() => engine.delKey(c)} title="Remover keyframe no cursor" className="p-1.5 rounded-lg bg-[#171A27] border border-[#252A3D] disabled:opacity-35 text-[#8C95AD] hover:text-rose-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" disabled={!c.kf.length} onClick={() => engine.jumpKey(c, -1)} title="Keyframe anterior" className="p-1.5 rounded-lg bg-[#171A27] border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]">
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" disabled={!c.kf.length} onClick={() => engine.jumpKey(c, 1)} title="Próximo keyframe" className="p-1.5 rounded-lg bg-[#171A27] border border-[#252A3D] disabled:opacity-35 text-[#EEF1F8]">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  {c.kf.length > 0 && (
                    <button
                      type="button"
                      onClick={() => engine.clearAnim(c)}
                      title="Limpar todos os keyframes"
                      className="ml-auto text-[11px] text-[#8C95AD] hover:text-rose-400"
                    >
                      Limpar ({c.kf.length})
                    </button>
                  )}
                </div>

                {c.kf.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {c.kf.map((k, idx) => {
                      const active = Math.abs(engine.S.t - (c.s + k.t)) < 0.05;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => engine.seek(c.s + k.t)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular tabular-nums border ${
                            active
                              ? "bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8]"
                              : "bg-[#171A27] border-[#252A3D] text-[#9AA3BA] hover:text-[#EEF1F8]"
                          }`}
                        >
                          {fmt(k.t)}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] text-[#9AA3BA]">Movimento automático (Ken Burns)</span>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        ["zoom-in", "Zoom +"],
                        ["zoom-out", "Zoom -"],
                        ["pan-lr", "Pan →"],
                        ["clear", "Limpar"],
                      ] as const
                    ).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => engine.applyKenBurns(c, id)}
                        className="py-1 rounded text-[10px] font-medium bg-[#171A27] hover:bg-[#7C3AED] border border-[#252A3D] text-[#CBD5E1] hover:text-white transition-colors"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
                {c.kf.length > 0 && (
                  <CheckRow label="Suavizar curva (ease)" checked={c.ease} onChange={(v) => updateClip((cl) => (cl.ease = v))} />
                )}
                <SelectRow
                  label="Animação de entrada"
                  value={c.ain}
                  options={[["none", "Nenhuma"], ["fade", "Fade"], ["zoom", "Zoom"], ["zoomout", "Zoom Out"], ["pop", "Pop"], ["esq", "Esquerda"], ["dir", "Direita"], ["cima", "De cima"], ["baixo", "De baixo"], ["girar", "Girar"]]}
                  onChange={(v) => updateClip((cl) => (cl.ain = v))}
                />
                <SelectRow
                  label="Animação de saída"
                  value={c.aout || "none"}
                  options={[["none", "Nenhuma"], ["fade", "Fade"], ["zoom", "Zoom"], ["zoomout", "Zoom Out"], ["pop", "Pop"], ["esq", "Esquerda"], ["dir", "Direita"], ["cima", "Para cima"], ["baixo", "Para baixo"], ["girar", "Girar"]]}
                  onChange={(v) => updateClip((cl) => (cl.aout = v))}
                />
                {(c.ain !== "none" || (c.aout && c.aout !== "none")) && (
                  <SliderRow label="Duração anim." value={c.adur || 0.5} min={0.1} max={2.5} step={0.05} display={(c.adur || 0.5).toFixed(2) + " s"} onChange={(v) => updateClip((cl) => (cl.adur = v))} />
                )}
                <SelectRow label="Transição" value={c.trans} options={TRANS} onChange={(v) => updateClip((cl) => (cl.trans = v))} />
                <SliderRow label="Duração trans." value={c.td} min={0.2} max={3} step={0.1} display={c.td.toFixed(1) + " s"} onChange={(v) => updateClip((cl) => (cl.td = v))} />
                <button type="button" onClick={() => engine.applyOverlap(c)} className="py-1.5 px-3 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]">
                  Sobrepor ao clipe anterior
                </button>
              </Accordion>
            </>
          )}

          {activeTab === "cor" && (
            <>
              <div className="p-2.5 rounded-xl bg-[#171A27] border border-[#8B5CF6]/40 flex flex-col gap-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#EEF1F8]">
                  <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Aumentar nitidez da imagem</span>
                </div>
                <SliderRow
                  label="Nitidez"
                  value={c.sharp || 0}
                  min={0}
                  max={100}
                  step={2}
                  display={(c.sharp || 0) === 0 ? "0%" : `+${c.sharp}%`}
                  onChange={(v) => updateClip((cl) => (cl.sharp = v))}
                />
                <div className="grid grid-cols-4 gap-1">
                  {[["0%", 0], ["25%", 25], ["50%", 50], ["85%", 85]].map(([lbl, val]) => (
                    <button
                      key={String(lbl)}
                      type="button"
                      onClick={() => {
                        engine.checkpoint();
                        updateClip((cl) => (cl.sharp = Number(val)));
                      }}
                      className={`py-1 rounded text-[11px] font-medium border ${
                        (c.sharp || 0) === Number(val)
                          ? "bg-[#7C3AED] border-[#8B5CF6] text-white"
                          : "bg-[#11131D] border-[#252A3D] text-[#8C95AD]"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    engine.checkpoint();
                    updateClip((cl) => {
                      cl.sharp = 50;
                      cl.ct = Math.max(cl.ct, 1.08);
                      cl.sa = Math.max(cl.sa, 1.08);
                    });
                    engine.toast("Realce HD aplicado!");
                  }}
                  className="w-full py-1.5 rounded-lg text-[11px] font-semibold fcf-grad-btn text-white"
                >
                  Realce HD instantâneo
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-semibold text-[#CBD5E1]">Correção de cores</span>
                <button
                  type="button"
                  onClick={() => engine.resetColor(c)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#38BDF8] hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  Resetar cor
                </button>
              </div>

              <SelectRow label="Filtro" value={c.fx} options={Object.keys(PRESETS).map((k) => [k, FX_LABEL[k]])} onChange={(v) => updateClip((cl) => (cl.fx = v))} />
              <SliderRow
                label="Exposição"
                value={c.exp || 0}
                min={-2}
                max={2}
                step={0.05}
                display={((c.exp || 0) > 0 ? "+" : "") + (c.exp || 0).toFixed(2) + " EV"}
                onChange={(v) => updateClip((cl) => (cl.exp = v))}
              />
              <SliderRow label="Contraste" value={c.ct} min={0.4} max={1.8} step={0.05} display={c.ct.toFixed(2)} onChange={(v) => updateClip((cl) => (cl.ct = v))} />
              <SliderRow label="Brilho" value={c.br} min={0.4} max={1.8} step={0.05} display={c.br.toFixed(2)} onChange={(v) => updateClip((cl) => (cl.br = v))} />
              <SliderRow label="Saturação" value={c.sa} min={0} max={2.5} step={0.05} display={c.sa.toFixed(2)} onChange={(v) => updateClip((cl) => (cl.sa = v))} />
              <SliderRow label="Temperatura" value={c.temp} min={-100} max={100} step={1} display={(c.temp > 0 ? "+" : "") + c.temp} onChange={(v) => updateClip((cl) => (cl.temp = v))} />
              <SliderRow label="Tonalidade" value={c.tint} min={-100} max={100} step={1} display={(c.tint > 0 ? "+" : "") + c.tint} onChange={(v) => updateClip((cl) => (cl.tint = v))} />
              <SliderRow label="Matiz" value={c.hue} min={-180} max={180} step={1} display={c.hue + "°"} onChange={(v) => updateClip((cl) => (cl.hue = v))} />
              <SliderRow label="Desfoque" value={c.blur} min={0} max={20} step={0.5} display={c.blur.toFixed(1)} onChange={(v) => updateClip((cl) => (cl.blur = v))} />
              <SliderRow label="Vinheta" value={c.vig} min={0} max={1} step={0.05} display={Math.round(c.vig * 100) + "%"} onChange={(v) => updateClip((cl) => (cl.vig = v))} />
            </>
          )}

          {activeTab === "fx" && (
            <>
              <Accordion title="Chroma key (tela verde)" defaultOpen>
                <CheckRow label="Ativar chroma key" checked={c.ck.on} onChange={(v) => updateClip((cl) => (cl.ck.on = v))} />
                <div className="flex items-center gap-2">
                  <input type="color" value={c.ck.color} onFocus={() => engine.checkpoint()} onChange={(e) => updateClip((cl) => (cl.ck.color = e.target.value))} className="w-12 h-8 bg-[#171A27] border border-[#252A3D] rounded-lg p-0.5 cursor-pointer" />
                  <button
                    type="button"
                    onClick={() => {
                      engine.S.pick = true;
                      engine.toast("Clique na prévia na cor que quer remover.");
                      engine.notify();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-medium bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Pegar cor
                  </button>
                </div>
                <SliderRow label="Tolerância" value={c.ck.sim} min={0} max={100} step={1} display={String(c.ck.sim)} onChange={(v) => updateClip((cl) => (cl.ck.sim = v))} />
                <SliderRow label="Suavizar" value={c.ck.smooth} min={0} max={80} step={1} display={String(c.ck.smooth)} onChange={(v) => updateClip((cl) => (cl.ck.smooth = v))} />
              </Accordion>

              <Accordion title="Estilização" defaultOpen>
                <SliderRow label="Mosaico" value={c.mos} min={0} max={60} step={1} display={c.mos ? c.mos + " px" : "Off"} onChange={(v) => updateClip((cl) => (cl.mos = v))} />
                <SliderRow label="Glitch RGB" value={c.gl} min={0} max={40} step={1} display={c.gl ? String(c.gl) : "Off"} onChange={(v) => updateClip((cl) => (cl.gl = v))} />
                <SliderRow label="Tremor" value={c.shk} min={0} max={30} step={1} display={c.shk ? String(c.shk) : "Off"} onChange={(v) => updateClip((cl) => (cl.shk = v))} />
                <SliderRow label="Granulado" value={c.grain} min={0} max={100} step={1} display={c.grain ? c.grain + "%" : "Off"} onChange={(v) => updateClip((cl) => (cl.grain = v))} />
              </Accordion>
            </>
          )}

          {activeTab === "aud" && (
            <>
              <Accordion title="Volume & Fade" defaultOpen>
                <SliderRow label="Volume" value={c.vol} min={0} max={2} step={0.05} display={Math.round(c.vol * 100) + "%"} onChange={(v) => updateClip((cl) => (cl.vol = v))} />
                <SliderRow
                  label="Balanço L/R"
                  value={c.pan || 0}
                  min={-100}
                  max={100}
                  step={5}
                  display={(c.pan || 0) === 0 ? "Centro" : (c.pan || 0) < 0 ? `E ${Math.abs(c.pan || 0)}%` : `D ${c.pan}%`}
                  onChange={(v) => updateClip((cl) => { cl.pan = v; engine.applyAudio(cl); })}
                />
                <SliderRow label="Fade in áudio" value={c.fi} min={0} max={5} step={0.1} display={c.fi.toFixed(1) + " s"} onChange={(v) => updateClip((cl) => (cl.fi = v))} />
                <SliderRow label="Fade out áudio" value={c.fo} min={0} max={5} step={0.1} display={c.fo.toFixed(1) + " s"} onChange={(v) => updateClip((cl) => (cl.fo = v))} />
                <CheckRow label="Silenciar clipe" checked={c.mute} onChange={(v) => updateClip((cl) => (cl.mute = v))} />
              </Accordion>

              <Accordion title="Equalizador & Voz" defaultOpen>
                <SelectRow
                  label="Perfil de voz"
                  value={c.preset}
                  options={Object.keys(APRESETS).map((k) => [k, AP_LABEL[k]])}
                  onChange={(v) =>
                    updateClip((cl) => {
                      cl.preset = v;
                      Object.assign(cl, APRESETS[v]);
                      engine.applyAudio(cl);
                    })
                  }
                />
                <SliderRow label="Graves (Bass)" value={c.bass} min={-12} max={12} step={0.5} display={db(c.bass)} onChange={(v) => updateClip((cl) => { cl.bass = v; engine.applyAudio(cl); })} />
                <SliderRow label="Presença" value={c.pres} min={-12} max={12} step={0.5} display={db(c.pres)} onChange={(v) => updateClip((cl) => { cl.pres = v; engine.applyAudio(cl); })} />
                <SliderRow label="Corte grave" value={c.hp} min={20} max={240} step={5} display={c.hp + " Hz"} onChange={(v) => updateClip((cl) => { cl.hp = v; engine.applyAudio(cl); })} />
                <SliderRow label="Limpar ruído" value={c.gate} min={0} max={100} step={1} display={c.gate ? c.gate + "%" : "Off"} onChange={(v) => updateClip((cl) => { cl.gate = v; engine.applyAudio(cl); })} />
                <SliderRow label="Compressão" value={c.comp} min={0} max={100} step={1} display={c.comp ? c.comp + "%" : "Off"} onChange={(v) => updateClip((cl) => { cl.comp = v; engine.applyAudio(cl); })} />
                <SliderRow label="Ganho extra" value={c.gain} min={-12} max={18} step={0.5} display={db(c.gain)} onChange={(v) => updateClip((cl) => { cl.gain = v; engine.applyAudio(cl); })} />
              </Accordion>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button type="button" onClick={() => engine.normalize(c)} className="py-1.5 px-2 rounded-lg text-xs bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]">
                  Normalizar
                </button>
                <button type="button" onClick={() => engine.cutSilence(c, engine.S.sil.min, engine.S.sil.pad)} className="py-1.5 px-2 rounded-lg text-xs bg-[#171A27] border border-[#252A3D] text-[#EEF1F8]">
                  Cortar silêncios
                </button>
              </div>
            </>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col bg-[#11131D] border border-[#252A3D] rounded-xl min-h-0 overflow-hidden">
      <div className="flex items-center border-b border-[#252A3D] bg-[#0D0F17] px-2 pt-1.5 gap-1 shrink-0">
        {["Vídeo", "Áudio", "Cor", "Efeitos"].map((lbl, idx) => (
          <div
            key={lbl}
            className={`flex-1 py-2 text-center text-xs font-semibold border-b-2 ${
              idx === 0 ? "border-[#8B5CF6] text-[#EEF1F8]" : "border-transparent text-[#6B748C]"
            }`}
          >
            {lbl}
          </div>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3.5 text-xs text-[#8C95AD]">
        <p className="leading-relaxed">
          Selecione um clipe para ajustar <strong className="text-[#EEF1F8]">nitidez</strong>, escala, cor e áudio, ou clique em uma <strong className="text-[#EEF1F8]">legenda</strong> para posicionar e estilizar.
        </p>
        <button
          type="button"
          onClick={() => engine.addText()}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold fcf-grad-btn text-white"
        >
          <Plus className="w-3.5 h-3.5" />
          Adicionar texto / legenda
        </button>
      </div>
    </section>
  );
};

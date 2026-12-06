import React, { useEffect, useRef, useState } from "react";
import { Crown, Download, HelpCircle, Redo2, Save, Undo2, Video, Zap } from "lucide-react";
import { engine } from "../engine/editorEngine";
import { MEDIA_FILE_ACCEPT } from "../engine/mediaFormats";
import type { AspectRatio, FitMode } from "../types/editor";
import type { RecorderKind } from "./Modals";

export type EditorMode = "pro" | "simple";

interface HeaderBarProps {
  mode: EditorMode;
  onChangeMode: (m: EditorMode) => void;
  onOpenProjects: (tab: "save" | "open") => void;
  onOpenExport: () => void;
  onOpenShorts: () => void;
  onOpenCaptions: () => void;
  onOpenShortcuts: () => void;
  onOpenRecorder: (kind?: RecorderKind) => void;
}

type MenuKey = "arquivo" | "editar" | "visualizar" | "projeto" | "exportar" | "ajuda" | null;

export const HeaderBar: React.FC<HeaderBarProps> = ({
  mode,
  onChangeMode,
  onOpenProjects,
  onOpenExport,
  onOpenShorts,
  onOpenCaptions,
  onOpenShortcuts,
  onOpenRecorder,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [editingName, setEditingName] = useState(false);

  const S = engine.S;
  const hasClips = S.clips.length > 0 || S.texts.length > 0;

  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, []);

  const menuBtn = (key: MenuKey, label: string) => (
    <button
      type="button"
      onClick={() => setOpenMenu((cur) => (cur === key ? null : key))}
      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
        openMenu === key
          ? "bg-[#1F2334] text-[#EEF1F8]"
          : "text-[#A7B0C6] hover:text-[#EEF1F8] hover:bg-[#171A27]"
      }`}
    >
      {label}
    </button>
  );

  const menuItem = (label: string, fn: () => void, shortcut?: string, disabled = false) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        setOpenMenu(null);
        fn();
      }}
      className="w-full flex items-center justify-between gap-4 px-3 py-1.5 rounded-lg text-xs text-left text-[#EEF1F8] hover:bg-[#23283B] disabled:opacity-40 disabled:pointer-events-none transition-colors"
    >
      <span>{label}</span>
      {shortcut && <kbd className="text-[10px] font-mono-tabular text-[#8C95AD]">{shortcut}</kbd>}
    </button>
  );

  return (
    <header className="relative z-40 flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 bg-[#11131D] border border-[#252A3D] rounded-xl">
      {/* Left: Gradient Play Emblem + FreeCutFast Brand + Top Menus */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0 select-none">
          {/* Play-Cut Emblem matching the concept */}
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="fcfLogoGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#9333EA" />
                <stop offset="55%" stopColor="#6366F1" />
                <stop offset="100%" stopColor="#0EA5E9" />
              </linearGradient>
            </defs>
            <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#fcfLogoGrad)" fillOpacity="0.18" stroke="url(#fcfLogoGrad)" strokeWidth="1.8" />
            <path d="M12 9.5L23 16L12 22.5V9.5Z" fill="url(#fcfLogoGrad)" />
            <path d="M15.5 13.5L20 16L15.5 18.5V13.5Z" fill="#090A0F" />
          </svg>
          <span className="text-[17px] font-bold tracking-tight text-[#EEF1F8]">
            FreeCut
            <span className="bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] bg-clip-text text-transparent">
              Fast
            </span>
          </span>
        </div>

        {/* Classic NLE Menu Strip matching concept */}
        <div ref={navRef} className="relative hidden md:flex items-center gap-0.5 pl-1">
          <div className="relative">
            {menuBtn("arquivo", "Arquivo")}
            {openMenu === "arquivo" && (
              <div className="absolute left-0 top-full mt-1.5 w-56 p-1.5 rounded-xl bg-[#171A27] border border-[#252A3D] shadow-2xl flex flex-col z-50">
                {menuItem("Importar mídia…", () => fileRef.current?.click())}
                {menuItem("Gravar tela / câmera / voz…", () => onOpenRecorder("screen"))}
                {menuItem("Salvar projeto", () => engine.saveCurrentProject(), "Ctrl+S")}
                {menuItem("Salvar projeto como…", () => onOpenProjects("save"))}
                {menuItem("Abrir projeto salvo…", () => onOpenProjects("open"))}
                <div className="h-px bg-[#252A3D] my-1" />
                {menuItem("Novo projeto em branco", () => engine.newBlankProject())}
              </div>
            )}
          </div>

          <div className="relative">
            {menuBtn("editar", "Editar")}
            {openMenu === "editar" && (
              <div className="absolute left-0 top-full mt-1.5 w-56 p-1.5 rounded-xl bg-[#171A27] border border-[#252A3D] shadow-2xl flex flex-col z-50">
                {menuItem("Desfazer", () => engine.undo(), "Ctrl+Z", !engine.canUndo())}
                {menuItem("Refazer", () => engine.redo(), "Ctrl+Y", !engine.canRedo())}
                <div className="h-px bg-[#252A3D] my-1" />
                {menuItem("Dividir no cursor", () => engine.splitAtHead(), "S", !S.clips.length)}
                {menuItem("Duplicar seleção", () => engine.duplicateSel(), "D", !S.sel)}
                {menuItem("Excluir seleção", () => engine.deleteSel(false), "Del", !S.sel)}
                {menuItem("Selecionar tudo", () => engine.selectAll(), "Ctrl+A")}
              </div>
            )}
          </div>

          <div className="relative">
            {menuBtn("visualizar", "Visualizar")}
            {openMenu === "visualizar" && (
              <div className="absolute left-0 top-full mt-1.5 w-56 p-1.5 rounded-xl bg-[#171A27] border border-[#252A3D] shadow-2xl flex flex-col z-50">
                {menuItem(S.safeZones ? "✓ Guias de área segura" : "Guias de área segura", () => {
                  engine.S.safeZones = !engine.S.safeZones;
                  engine.notify();
                })}
                {menuItem("Modo Profissional", () => onChangeMode("pro"))}
                {menuItem("Modo Simples", () => onChangeMode("simple"))}
              </div>
            )}
          </div>

          <div className="relative">
            {menuBtn("projeto", "Projeto")}
            {openMenu === "projeto" && (
              <div className="absolute left-0 top-full mt-1.5 w-60 p-1.5 rounded-xl bg-[#171A27] border border-[#252A3D] shadow-2xl flex flex-col z-50">
                {(
                  [
                    ["16:9", "Formato 16:9 Horizontal (YouTube)"],
                    ["9:16", "Formato 9:16 Vertical (Shorts/Reels)"],
                    ["1:1", "Formato 1:1 Quadrado"],
                    ["4:5", "Formato 4:5 Retrato (Feed)"],
                  ] as Array<[AspectRatio, string]>
                ).map(([asp, lbl]) =>
                  menuItem((S.aspect === asp ? "✓ " : "") + lbl, () => {
                    engine.S.aspect = asp;
                    engine.applySize();
                    engine.notify();
                  })
                )}
                <div className="h-px bg-[#252A3D] my-1" />
                {(
                  [
                    ["contain", "Enquadrar: Ajustar"],
                    ["cover", "Enquadrar: Preencher"],
                    ["blur", "Enquadrar: Fundo desfocado"],
                  ] as Array<[FitMode, string]>
                ).map(([ft, lbl]) =>
                  menuItem((S.fit === ft ? "✓ " : "") + lbl, () => {
                    engine.S.fit = ft;
                    engine.notify();
                  })
                )}
                <div className="h-px bg-[#252A3D] my-1" />
                {menuItem("Legendas automáticas…", onOpenCaptions)}
                {menuItem("Clipe para Shorts/TikTok…", onOpenShorts, undefined, !S.clips.length)}
              </div>
            )}
          </div>

          <div className="relative">
            {menuBtn("exportar", "Exportar")}
            {openMenu === "exportar" && (
              <div className="absolute left-0 top-full mt-1.5 w-56 p-1.5 rounded-xl bg-[#171A27] border border-[#252A3D] shadow-2xl flex flex-col z-50">
                {menuItem("Exportar vídeo (MP4 / 4K)…", onOpenExport, undefined, !hasClips)}
                {menuItem("Salvar quadro atual (PNG)", () => engine.captureFrame(), undefined, !hasClips)}
              </div>
            )}
          </div>

          <div className="relative">
            {menuBtn("ajuda", "Ajuda")}
            {openMenu === "ajuda" && (
              <div className="absolute left-0 top-full mt-1.5 w-52 p-1.5 rounded-xl bg-[#171A27] border border-[#252A3D] shadow-2xl flex flex-col z-50">
                {menuItem("Atalhos de teclado", onOpenShortcuts)}
              </div>
            )}
          </div>
        </div>

        {/* Inline Editable Project Name */}
        <div className="hidden xl:flex items-center">
          {editingName ? (
            <input
              type="text"
              autoFocus
              maxLength={60}
              value={S.projectName}
              onChange={(e) => {
                engine.S.projectName = e.target.value;
                engine.S.dirty = true;
                engine.notify();
              }}
              onBlur={() => setEditingName(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Escape") setEditingName(false);
              }}
              className="bg-[#171A27] border border-[#8B5CF6] rounded-md px-2 py-0.5 text-xs text-[#EEF1F8] outline-none w-44"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingName(true)}
              title="Clique para renomear o projeto"
              className="px-2 py-1 rounded-md text-xs text-[#8C95AD] hover:text-[#EEF1F8] hover:bg-[#171A27] max-w-[170px] truncate"
            >
              {S.projectName}
              {S.dirty ? " *" : ""}
            </button>
          )}
        </div>
      </div>

      {/* Right: Mode Switcher (Modo Profissional / Modo Simples) + Save + Export */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden sm:inline-flex items-center p-0.5 rounded-lg bg-[#090A0F] border border-[#252A3D]">
          <button
            type="button"
            disabled={!engine.canUndo()}
            onClick={() => engine.undo()}
            title="Desfazer (Ctrl+Z)"
            className="p-1.5 rounded-md text-[#8C95AD] hover:text-[#EEF1F8] hover:bg-[#171A27] disabled:opacity-30 disabled:pointer-events-none"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!engine.canRedo()}
            onClick={() => engine.redo()}
            title="Refazer (Ctrl+Y)"
            className="p-1.5 rounded-md text-[#8C95AD] hover:text-[#EEF1F8] hover:bg-[#171A27] disabled:opacity-30 disabled:pointer-events-none"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenRecorder("voice")}
          title="Gravar tela, webcam ou locução"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] transition-colors whitespace-nowrap shrink-0"
        >
          <Video className="w-3.5 h-3.5 text-rose-400" />
          <span className="hidden md:inline">Gravar</span>
        </button>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#090A0F] border border-[#252A3D]">
          <button
            type="button"
            onClick={() => onChangeMode("pro")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              mode === "pro"
                ? "bg-[#7C3AED] text-white shadow-sm"
                : "text-[#8C95AD] hover:text-[#EEF1F8]"
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-amber-300" />
            Modo Profissional
          </button>
          <button
            type="button"
            onClick={() => onChangeMode("simple")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              mode === "simple"
                ? "bg-[#0EA5E9] text-white shadow-sm"
                : "text-[#8C95AD] hover:text-[#EEF1F8]"
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-cyan-200" />
            Modo Simples
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenProjects("save")}
          title="Salvar ou abrir projetos (Ctrl+S)"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#171A27] hover:bg-[#1F2334] border border-[#252A3D] text-[#EEF1F8] transition-colors whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5 text-[#8B5CF6]" />
          <span className="hidden sm:inline">Salvar projeto</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          disabled={!hasClips || S.exporting}
          className="fcf-grad-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-35 disabled:pointer-events-none transition-all whitespace-nowrap shrink-0 shadow-sm"
        >
          <Download className="w-3.5 h-3.5" />
          Exportar
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          title="Atalhos"
          className="md:hidden p-1.5 rounded-lg bg-[#171A27] border border-[#252A3D] text-[#8C95AD]"
        >
          <HelpCircle className="w-4 h-4" />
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
    </header>
  );
};

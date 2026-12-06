import React, { useEffect, useState } from "react";
import { EditorMode, HeaderBar } from "./components/HeaderBar";
import { LeftRail, RailTab } from "./components/LeftRail";
import { StagePreview } from "./components/StagePreview";
import { InspectorPanel } from "./components/InspectorPanel";
import { TimelinePanel } from "./components/TimelinePanel";
import { SimpleModeView } from "./components/SimpleModeView";
import {
  CaptionsModal,
  ConfirmModal,
  ContextMenu,
  CtxMenuItem,
  ExportModal,
  ExportResultModal,
  ProjectModal,
  RecorderKind,
  RecorderModal,
  ShortcutsModal,
  ShortsModal,
  StickersModal,
} from "./components/Modals";
import { clamp, engine } from "./engine/editorEngine";
import type { MediaItem } from "./types/editor";

export default function App() {
  const [, setRev] = useState(0);
  const [mode, setMode] = useState<EditorMode>("pro");
  const [railTab, setRailTab] = useState<RailTab>("midia");
  const [tlHeight, setTlHeight] = useState(290);
  const [draggingOver, setDraggingOver] = useState(false);

  const [projectModal, setProjectModal] = useState<"save" | "open" | null>(null);
  const [captionsOpen, setCaptionsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [stickersOpen, setStickersOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [recorderState, setRecorderState] = useState<{ open: boolean; kind: RecorderKind }>({ open: false, kind: "voice" });
  const [shortsState, setShortsState] = useState<{ open: boolean; startT?: number }>({ open: false });
  const [confirmMedia, setConfirmMedia] = useState<MediaItem | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; items: CtxMenuItem[] } | null>(null);

  useEffect(() => {
    engine.init();
    const unsub = engine.subscribe(() => setRev((r) => r + 1));

    const onKeyDown = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement | null;
      if (tg && /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName)) return;
      const k = e.key,
        mod = e.ctrlKey || e.metaKey;
      if (mod && (k === "s" || k === "S")) {
        e.preventDefault();
        engine.saveCurrentProject();
        return;
      }
      if (mod && (k === "z" || k === "Z")) {
        e.preventDefault();
        e.shiftKey ? engine.redo() : engine.undo();
        return;
      }
      if (mod && (k === "y" || k === "Y")) {
        e.preventDefault();
        engine.redo();
        return;
      }
      if (mod && (k === "a" || k === "A")) {
        e.preventDefault();
        engine.selectAll();
        return;
      }
      if (mod) return;
      if (k === "Escape") {
        setCtxMenu(null);
        engine.select(null);
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        engine.S.playing ? engine.pause() : engine.play();
      } else if (k === "s" || k === "S") engine.splitAtHead();
      else if (k === "d" || k === "D") engine.duplicateSel();
      else if (k === "m" || k === "M") engine.addMarkerAt();
      else if (k === "n" || k === "N") {
        engine.S.snap = !engine.S.snap;
        engine.notify();
      } else if (k === "Delete" || k === "Backspace") {
        e.preventDefault();
        engine.deleteSel(e.shiftKey);
      } else if (k === "Home") {
        e.preventDefault();
        engine.seek(0);
      } else if (k === "End") {
        e.preventDefault();
        engine.seek(engine.S.total);
      } else if (k === "ArrowLeft") {
        e.preventDefault();
        engine.seek(engine.S.t - (e.shiftKey ? 1 : 1 / 30));
      } else if (k === "ArrowRight") {
        e.preventDefault();
        engine.seek(engine.S.t + (e.shiftKey ? 1 : 1 / 30));
      } else if (k === "i" || k === "I") engine.markIn(engine.S.t);
      else if (k === "o" || k === "O") engine.markOut(engine.S.t);
      else if (k === "+" || k === "=") {
        e.preventDefault();
        engine.setZoom(engine.S.pxs * 1.5);
      } else if (k === "-" || k === "_") {
        e.preventDefault();
        engine.setZoom(engine.S.pxs / 1.5);
      }
    };

    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter++;
      setDraggingOver(true);
    };
    const onDragLeave = () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (!dragCounter) setDraggingOver(false);
    };
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = async (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setDraggingOver(false);
      const files = e.dataTransfer?.files;
      if (!files || !files.length) return;
      const mediaFiles: File[] = [];
      for (const f of [...files]) {
        if (/\.(freecut\.json|json)$/i.test(f.name)) {
          await engine.importProjectFile(f);
        } else if (/\.(ttf|otf|woff2?)$/i.test(f.name)) {
          await engine.addCustomFontFile(f);
        } else {
          mediaFiles.push(f);
        }
      }
      if (mediaFiles.length) await engine.addFiles(mediaFiles);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      unsub();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
      engine.destroy();
    };
  }, []);

  const handleConfirmDeleteMedia = (m: MediaItem) => {
    const used = engine.mediaUse(m);
    if (!used.length) engine.deleteMedia(m);
    else setConfirmMedia(m);
  };

  const rangeItems = (t: number): CtxMenuItem[] => {
    const it: CtxMenuItem[] = [
      { label: "Marcar entrada do trecho aqui", key: "I", fn: () => engine.markIn(t) },
      { label: "Marcar saída do trecho aqui", key: "O", fn: () => engine.markOut(t) },
    ];
    if (engine.S.range) {
      it.push({
        label: "Limpar trecho marcado",
        fn: () => {
          engine.S.range = null;
          engine.notify();
        },
      });
    }
    return it;
  };

  const openItemMenu = (e: React.MouseEvent, id: string, tc: number) => {
    engine.normalizeSel();
    if (!engine.S.msel.includes(id)) {
      const o = engine.itemById(id);
      if (o) engine.select(o.type, id);
    }
    const o = engine.itemById(id);
    if (!o) return;
    const many = engine.S.msel.length > 1;
    const items: CtxMenuItem[] = [];

    if (o.type === "clip") {
      const c = o.it,
        kind = engine.clipKind(c);
      items.push(
        { label: "Dividir aqui", key: "S", fn: () => { engine.seek(tc); engine.splitAtHead(); } },
        { label: many ? "Duplicar seleção" : "Duplicar", key: "D", fn: () => engine.duplicateSel() },
        { label: many ? "Excluir seleção" : "Excluir", key: "Del", danger: true, fn: () => engine.deleteSel(false) },
        { label: "Excluir e fechar espaço", key: "Shift+Del", danger: true, fn: () => engine.deleteSel(true) }
      );
      if (!many) {
        items.push({ sep: true });
        if (kind === "video" && !c.ao) {
          items.push(
            { label: "Separar áudio", fn: () => engine.separateAudio() },
            { label: "Congelar quadro aqui", fn: () => { engine.seek(tc); engine.freezeFrame(); } }
          );
        }
        if (kind !== "image") {
          items.push(
            {
              label: c.mute ? "Reativar o som" : "Silenciar clipe",
              fn: () => {
                engine.checkpoint();
                c.mute = !c.mute;
                engine.notify();
              },
            },
            {
              label: "Cortar silêncios",
              fn: () => engine.cutSilence(c, engine.S.sil.min, engine.S.sil.pad).catch(() => engine.toast("Erro ao analisar áudio.")),
            }
          );
        }
        if (kind !== "image") {
          items.push({ sep: true });
          for (const v of [0.5, 1, 1.5, 2]) {
            items.push({
              label: `Velocidade ${String(v).replace(".", ",")}×${Math.abs(c.spd - v) < 0.001 ? " ✓" : ""}`,
              fn: () => {
                engine.checkpoint();
                c.spd = v;
                engine.relayout();
              },
            });
          }
        }
      }
      items.push(
        { sep: true },
        { label: "Copiar estilo do clipe", fn: () => engine.copyClipStyle(c) },
        { label: "Colar estilo no clipe", disabled: !engine.hasCopiedStyle(), fn: () => engine.pasteClipStyle(c) },
        { sep: true },
        {
          label: "Clipe para Shorts/TikTok…",
          fn: () => setShortsState({ open: true, startT: many ? c.s : clamp(tc, c.s, engine.clipEnd(c)) }),
        },
        ...rangeItems(tc)
      );
    } else {
      const t = o.it;
      items.push(
        { label: many ? "Duplicar seleção" : "Duplicar", key: "D", fn: () => engine.duplicateSel() },
        { label: many ? "Excluir seleção" : "Excluir", key: "Del", danger: true, fn: () => engine.deleteSel(false) }
      );
      if (t.tr === "CC" && !many) {
        items.push(
          { sep: true },
          { label: "Aplicar estilo e posição a todas as legendas", fn: () => engine.applyCapStyle(t, true) }
        );
      }
    }
    setCtxMenu({ x: e.clientX, y: e.clientY, items });
  };

  const openLaneMenu = (e: React.MouseEvent, t: number) => {
    setCtxMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        { label: "Mover o cursor para cá", fn: () => engine.seek(t) },
        { label: "Adicionar marcador aqui", key: "M", fn: () => engine.addMarkerAt(t) },
        { sep: true },
        ...rangeItems(t),
        { sep: true },
        { label: "Clipe para Shorts/TikTok…", fn: () => setShortsState({ open: true, startT: t }) },
        { sep: true },
        { label: "Selecionar tudo", key: "Ctrl+A", fn: () => engine.selectAll() },
        { label: "Adicionar texto no cursor", fn: () => engine.addText() },
        { label: "Legendas automáticas…", fn: () => setCaptionsOpen(true) },
      ],
    });
  };

  const openMediaMenu = (e: React.MouseEvent, m: MediaItem) => {
    e.preventDefault();
    setCtxMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        { label: "Adicionar à linha do tempo", fn: () => engine.appendClip(m) },
        { sep: true },
        { label: "Apagar da biblioteca", danger: true, fn: () => handleConfirmDeleteMedia(m) },
      ],
    });
  };

  const openStageMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const has = engine.S.clips.length > 0;
    setCtxMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        {
          label: engine.S.playing ? "Pausar" : "Reproduzir",
          key: "Espaço",
          disabled: !has,
          fn: () => (engine.S.playing ? engine.pause() : engine.play()),
        },
        { label: "Salvar quadro atual (PNG)", disabled: !has, fn: () => engine.captureFrame() },
        { sep: true },
        { label: "Clipe para Shorts/TikTok…", disabled: !has, fn: () => setShortsState({ open: true }) },
      ],
    });
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#090A0F] text-[#EEF1F8] p-2.5 flex flex-col gap-2.5 select-none">
      <HeaderBar
        mode={mode}
        onChangeMode={setMode}
        onOpenProjects={(tab) => setProjectModal(tab)}
        onOpenExport={() => setExportOpen(true)}
        onOpenShorts={() => setShortsState({ open: true })}
        onOpenCaptions={() => setCaptionsOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenRecorder={(kind = "voice") => setRecorderState({ open: true, kind })}
      />

      {mode === "pro" ? (
        <>
          {/* Modo Profissional: Left Icon Rail + Stage + Right Inspector */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[318px_minmax(0,1fr)_310px] gap-2.5">
            <LeftRail
              activeTab={railTab}
              onChangeTab={setRailTab}
              onOpenCaptions={() => setCaptionsOpen(true)}
              onOpenStickers={() => setStickersOpen(true)}
              onOpenRecorder={(kind = "voice") => setRecorderState({ open: true, kind })}
              onConfirmDeleteMedia={handleConfirmDeleteMedia}
              onContextMenuMedia={openMediaMenu}
            />

            <StagePreview
              onOpenProjects={() => setProjectModal("open")}
              onContextMenuStage={openStageMenu}
            />

            <InspectorPanel />
          </div>

          {/* Bottom Multi-Track Timeline */}
          <TimelinePanel
            height={tlHeight}
            onChangeHeight={setTlHeight}
            onOpenCaptions={() => setCaptionsOpen(true)}
            onContextMenuItem={openItemMenu}
            onContextMenuLane={openLaneMenu}
          />
        </>
      ) : (
        /* Modo Simples */
        <SimpleModeView
          onOpenProjects={(tab) => setProjectModal(tab)}
          onOpenCaptions={() => setCaptionsOpen(true)}
          onOpenExport={() => setExportOpen(true)}
          onContextMenuStage={openStageMenu}
        />
      )}

      {/* Drag & Drop Fullscreen Overlay */}
      {draggingOver && (
        <div className="fixed inset-3 z-50 border-2 border-dashed border-[#8B5CF6] rounded-2xl bg-[#090A0F]/90 flex items-center justify-center pointer-events-none">
          <div className="text-lg font-bold text-[#EEF1F8]">
            Solte vídeos, áudios, imagens, fontes (.ttf/.otf) ou projetos (.freecut.json)
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {engine.S.toastMsg && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-60 px-4 py-2 rounded-lg bg-[#EEF1F8] text-[#090A0F] text-xs font-semibold shadow-xl max-w-[90vw] text-center">
          {engine.S.toastMsg}
        </div>
      )}

      {/* Modals */}
      {projectModal && (
        <ProjectModal initialTab={projectModal} onClose={() => setProjectModal(null)} />
      )}
      {captionsOpen && <CaptionsModal onClose={() => setCaptionsOpen(false)} />}
      {exportOpen && <ExportModal onClose={() => setExportOpen(false)} />}
      {stickersOpen && <StickersModal onClose={() => setStickersOpen(false)} />}
      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}
      {recorderState.open && (
        <RecorderModal
          initialKind={recorderState.kind}
          onClose={() => setRecorderState({ open: false, kind: "voice" })}
        />
      )}
      {shortsState.open && (
        <ShortsModal
          startT={shortsState.startT}
          onClose={() => setShortsState({ open: false })}
          onOpenExport={() => setExportOpen(true)}
        />
      )}
      {confirmMedia && (
        <ConfirmModal
          title="Apagar da biblioteca?"
          message={`“${confirmMedia.name}” está sendo usado em ${engine.mediaUse(confirmMedia).length} clipe(s) na linha do tempo. Apagar da biblioteca também remove esses clipes.`}
          confirmLabel="Apagar"
          onConfirm={() => engine.deleteMedia(confirmMedia)}
          onClose={() => setConfirmMedia(null)}
        />
      )}
      <ExportResultModal />

      {ctxMenu && (
        <ContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          items={ctxMenu.items}
          onClose={() => setCtxMenu(null)}
        />
      )}
    </div>
  );
}

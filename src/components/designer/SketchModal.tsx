import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { DesignerToolbar } from './DesignerToolbar';
import { DesignerCanvas } from './DesignerCanvas';
import { AiScreenshotImportDialog } from './AiScreenshotImportDialog';
import { generateFrameImages } from '@/lib/canvasUtils';
import { TranslateCanvasResult } from '../../services/geminiService';
import { useAuth } from '../AuthProvider';
import { PenTool, Check, Trash2, Sparkles, X } from 'lucide-react';
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

interface SketchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (sketchImage: string, canvasState: string) => void;
  initialCanvasState?: string;
  initialAiImportImage?: string | null;
  onInitialAiImportConsumed?: () => void;
  title?: string;
}

export function SketchModal({
  isOpen,
  onClose,
  onSave,
  initialCanvasState,
  initialAiImportImage = null,
  onInitialAiImportConsumed,
  title = "Skizze für Freitext erstellen"
}: SketchModalProps) {
  const { isSuperuser } = useAuth();
  const [elements, setElements] = useState<any[]>([]);
  const [fieldType, setFieldType] = useState('full');
  const [useGrid, setUseGrid] = useState(false);
  const [selectedTool, setSelectedTool] = useState('select');
  const [coneColor, setConeColor] = useState('#f97316');
  const [playerColor, setPlayerColor] = useState('#ef4444');
  const [lineColor, setLineColor] = useState('#000000');
  const [goalType, setGoalType] = useState('7m');
  const [showConePicker, setShowConePicker] = useState(false);
  const [showPlayerPicker, setShowPlayerPicker] = useState(false);
  const [showGoalPicker, setShowGoalPicker] = useState(false);
  const [showLinePicker, setShowLinePicker] = useState(false);
  const [markDashed, setMarkDashed] = useState(false);
  const [markShape, setMarkShape] = useState('line');

  // History state for undo
  const [history, setHistory] = useState<any[][]>([]);

  // Superuser-only AI import state
  const [showAiImportModal, setShowAiImportModal] = useState(false);
  const [aiDialogInitialImage, setAiDialogInitialImage] = useState<string | null>(null);
  const [aiDialogAutoAnalyze, setAiDialogAutoAnalyze] = useState(false);
  const [aiSummaryNotice, setAiSummaryNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setShowConePicker(false);
      setShowPlayerPicker(false);
      setShowGoalPicker(false);
      setShowLinePicker(false);
      setAiSummaryNotice(null);
      if (initialCanvasState) {
        try {
          const parsed = JSON.parse(initialCanvasState);
          if (Array.isArray(parsed)) {
            setElements(parsed);
          } else if (parsed && parsed.elements) {
            setElements(parsed.elements || []);
            if (parsed.fieldType) setFieldType(parsed.fieldType);
          }
        } catch (e) {
          setElements([]);
        }
      } else {
        setElements([]);
        setFieldType('full');
      }
      setHistory([]);
    } else {
      setShowAiImportModal(false);
      setAiDialogInitialImage(null);
      setAiDialogAutoAnalyze(false);
      setAiSummaryNotice(null);
    }
  }, [isOpen, initialCanvasState]);

  useEffect(() => {
    if (isOpen && isSuperuser && initialAiImportImage) {
      setAiDialogInitialImage(initialAiImportImage);
      setAiDialogAutoAnalyze(true);
      setShowAiImportModal(true);
      onInitialAiImportConsumed?.();
    }
  }, [isOpen, isSuperuser, initialAiImportImage, onInitialAiImportConsumed]);

  const saveHistory = () => {
    setHistory(prev => [...prev, JSON.parse(JSON.stringify(elements))]);
  };

  const undo = () => {
    if (history.length === 0) return;
    const prevElements = history[history.length - 1];
    setElements(prevElements);
    setHistory(prev => prev.slice(0, prev.length - 1));
  };

  const handleClear = () => {
    if (elements.length > 0) {
      saveHistory();
      setElements([]);
    }
  };

  const handleSave = () => {
    const { croppedDataUrl, dataUrl } = generateFrameImages(elements, fieldType);
    const finalImage = croppedDataUrl || dataUrl;
    const finalCanvasState = JSON.stringify({ elements, fieldType });
    onSave(finalImage, finalCanvasState);
    onClose();
  };

  const handleApplyAiResult = (result: TranslateCanvasResult, mode: "replace" | "append") => {
    saveHistory();
    if (mode === "replace") {
      setFieldType(result.fieldType);
      setElements(result.elements);
    } else {
      setElements((prev) => [...prev, ...result.elements]);
    }
    setAiSummaryNotice(result.summary || `${result.elements.length} Elemente per KI übernommen.`);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[98vw] sm:max-w-[98vw] md:max-w-[96vw] lg:max-w-[1320px] xl:max-w-[1440px] h-[95vh] max-h-[96vh] flex flex-col p-0 bg-white overflow-visible rounded-2xl shadow-xl border border-slate-200/80 gap-0">
        <DialogHeader className="shrink-0 flex flex-row items-center justify-between px-5 py-3.5 bg-white border-b border-slate-100 pr-12 rounded-t-2xl gap-3">
          <div className="min-w-0">
            <DialogTitle className="text-base font-bold tracking-tight text-slate-900 flex items-center gap-2">
              <PenTool className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
              <span className="truncate">{title}</span>
            </DialogTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Diese Skizze wird ausschließlich mit dieser Einheit gespeichert und erscheint <span className="font-semibold text-slate-700">nicht</span> in der allgemeinen Übungsdatenbank.
            </p>
          </div>
          {isSuperuser && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setAiDialogInitialImage(null);
                setAiDialogAutoAnalyze(false);
                setShowAiImportModal(true);
              }}
              className="shrink-0 h-8 text-xs font-semibold border-emerald-200 bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 rounded-xl gap-1.5 cursor-pointer"
            >
              <Sparkles size={14} /> Screenshot (KI)
            </Button>
          )}
        </DialogHeader>

        <div className="flex-1 min-h-0 min-w-0 flex flex-col p-3 sm:p-4 gap-2.5 bg-slate-50/50 overflow-visible relative">
          {isSuperuser && aiSummaryNotice && (
            <div className="shrink-0 mx-auto w-full max-w-[1150px] flex items-center justify-between gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-xl px-3.5 py-1.5">
              <span className="flex items-center gap-1.5 min-w-0">
                <Sparkles size={13} className="text-emerald-600 shrink-0" />
                <span className="truncate">{aiSummaryNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setAiSummaryNotice(null)}
                className="text-emerald-600 hover:text-emerald-900 cursor-pointer shrink-0"
                aria-label="Hinweis schließen"
              >
                <X size={13} />
              </button>
            </div>
          )}

          <div className="shrink-0 relative z-40 flex justify-center w-full overflow-visible">
            <DesignerToolbar
              className="bg-white p-1.5 sm:p-2 rounded-xl shadow-xs border border-slate-200/80 flex flex-wrap justify-center gap-1 sm:gap-2 items-center w-full max-w-[1150px] mb-0 relative z-40"
              fieldType={fieldType} setFieldType={setFieldType}
              useGrid={useGrid} setUseGrid={setUseGrid}
              selectedTool={selectedTool} setSelectedTool={setSelectedTool}
              coneColor={coneColor} setConeColor={setConeColor}
              playerColor={playerColor} setPlayerColor={setPlayerColor}
              lineColor={lineColor} setLineColor={setLineColor}
              goalType={goalType} setGoalType={setGoalType}
              showConePicker={showConePicker} setShowConePicker={setShowConePicker}
              showPlayerPicker={showPlayerPicker} setShowPlayerPicker={setShowPlayerPicker}
              showGoalPicker={showGoalPicker} setShowGoalPicker={setShowGoalPicker}
              showLinePicker={showLinePicker} setShowLinePicker={setShowLinePicker}
              markDashed={markDashed} setMarkDashed={setMarkDashed}
              markShape={markShape} setMarkShape={setMarkShape}
              undo={undo}
              canUndo={history.length > 0}
            />
          </div>

          <div className="flex-1 min-h-0 min-w-0 bg-white border border-slate-200/80 rounded-xl overflow-hidden relative flex items-center justify-center p-2 z-10">
            <DesignerCanvas
              fitContainer={true}
              elements={elements}
              setElements={(newEls) => {
                saveHistory();
                setElements(newEls);
              }}
              selectedTool={selectedTool}
              coneColor={coneColor}
              playerColor={playerColor}
              lineColor={lineColor}
              goalType={goalType}
              fieldType={fieldType}
              useGrid={useGrid}
              markDashed={markDashed}
              markShape={markShape}
            />
          </div>
        </div>

        <DialogFooter className="mx-0 mb-0 shrink-0 px-5 py-3.5 flex flex-row items-center justify-between gap-2 bg-slate-50/70 border-t border-slate-100 rounded-b-2xl">
          <HoldToDeleteButton variant="ghost" size="sm" onHoldComplete={handleClear} className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 gap-1.5 rounded-xl text-xs font-medium cursor-pointer" disabled={elements.length === 0}>
            <Trash2 size={15} /> Alles löschen
          </HoldToDeleteButton>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose} className="rounded-xl text-xs font-medium h-9 cursor-pointer">
              Abbrechen
            </Button>
            <Button size="sm" onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold h-9 px-4 gap-1.5 cursor-pointer">
              <Check size={15} /> Skizze übernehmen
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>

      {isSuperuser && (
        <AiScreenshotImportDialog
          isOpen={showAiImportModal}
          onClose={() => {
            setShowAiImportModal(false);
            setAiDialogInitialImage(null);
            setAiDialogAutoAnalyze(false);
          }}
          existingElementCount={elements.length}
          onApply={handleApplyAiResult}
          initialImage={aiDialogInitialImage}
          autoAnalyzeInitialImage={aiDialogAutoAnalyze}
        />
      )}
    </Dialog>
  );
}


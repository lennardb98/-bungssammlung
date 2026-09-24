import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { DesignerToolbar } from './DesignerToolbar';
import { DesignerCanvas } from './DesignerCanvas';
import { generateFrameImages } from '@/lib/canvasUtils';
import { PenTool, Check, Trash2 } from 'lucide-react';

interface SketchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (sketchImage: string, canvasState: string) => void;
  initialCanvasState?: string;
  title?: string;
}

export function SketchModal({
  isOpen,
  onClose,
  onSave,
  initialCanvasState,
  title = "Skizze für Freitext erstellen"
}: SketchModalProps) {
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

  useEffect(() => {
    if (isOpen) {
      setShowConePicker(false);
      setShowPlayerPicker(false);
      setShowGoalPicker(false);
      setShowLinePicker(false);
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
    }
  }, [isOpen, initialCanvasState]);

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

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[98vw] sm:max-w-[98vw] md:max-w-[96vw] lg:max-w-[1320px] xl:max-w-[1440px] h-[95vh] max-h-[96vh] flex flex-col p-3 sm:p-4 bg-slate-50 overflow-visible rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200">
        <DialogHeader className="shrink-0 flex flex-row items-center justify-between pb-2 border-b border-slate-200 pr-8">
          <div>
            <DialogTitle className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <PenTool className="w-5 h-5 text-blue-600" />
              {title}
            </DialogTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Diese Skizze wird ausschließlich mit dieser Einheit gespeichert und erscheint <span className="font-semibold text-slate-700">nicht</span> in der allgemeinen Übungsdatenbank.
            </p>
          </div>
        </DialogHeader>

        <div className="flex-1 min-h-0 min-w-0 flex flex-col py-1 gap-2 overflow-visible relative">
          <div className="shrink-0 relative z-40 flex justify-center w-full overflow-visible">
            <DesignerToolbar
              className="bg-white p-1.5 sm:p-2 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap justify-center gap-1 sm:gap-2 items-center w-full max-w-[1150px] mb-0 relative z-40"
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

          <div className="flex-1 min-h-0 min-w-0 bg-white border border-slate-200 rounded-2xl overflow-hidden relative flex items-center justify-center p-2 shadow-inner z-10">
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

        <DialogFooter className="shrink-0 pt-2 flex flex-row items-center justify-between gap-2 border-t border-slate-200">
          <Button variant="ghost" size="sm" onClick={handleClear} className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 gap-1.5 cursor-pointer" disabled={elements.length === 0}>
            <Trash2 size={16} /> Alles löschen
          </Button>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose} className="cursor-pointer">
              Abbrechen
            </Button>
            <Button size="sm" onClick={handleSave} className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 cursor-pointer">
              <Check size={16} /> Skizze übernehmen
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import React from 'react';
import {
  MousePointer2,
  Pen,
  ArrowRight,
  Circle,
  Square,
  Spotlight,
  Type,
  Scissors,
  Eraser,
  Undo,
  Redo,
  Trash2
} from 'lucide-react';
import { DrawingType } from './types';
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

interface ToolRailProps {
  tool: DrawingType;
  onSelectTool: (t: DrawingType) => void;
  canUndo: boolean;
  canRedo: boolean;
  hasDrawings: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClearAll: () => void;
}

const TOOL_ITEMS: {
  id: DrawingType;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  shortcut: string;
}[] = [
  { id: 'select', icon: MousePointer2, label: 'Auswahl', shortcut: 'C' },
  { id: 'pen', icon: Pen, label: 'Stift', shortcut: 'P' },
  { id: 'arrow', icon: ArrowRight, label: 'Pfeil', shortcut: 'A' },
  { id: 'circle', icon: Circle, label: 'Kreis', shortcut: 'K' },
  { id: 'rect', icon: Square, label: 'Zone', shortcut: 'Z' },
  { id: 'spotlight', icon: Spotlight, label: 'Spotlight', shortcut: 'S' },
  { id: 'text', icon: Type, label: 'Text', shortcut: 'T' },
  { id: 'grab', icon: Scissors, label: 'Greifen', shortcut: 'G' },
  { id: 'eraser', icon: Eraser, label: 'Löschen', shortcut: 'E' }
];

export const ToolRail: React.FC<ToolRailProps> = ({
  tool,
  onSelectTool,
  canUndo,
  canRedo,
  hasDrawings,
  onUndo,
  onRedo,
  onClearAll
}) => {
  const effectiveTool = tool === 'cursor' ? 'select' : tool;

  return (
    <aside className="bg-white border border-slate-200/80 rounded-2xl p-2 shadow-2xs flex lg:flex-col items-center justify-between gap-2 shrink-0 lg:w-[76px]">
      <div className="flex lg:flex-col items-center gap-1 overflow-x-auto lg:overflow-visible w-full">
        {TOOL_ITEMS.map((item) => {
          const IconComp = item.icon;
          const isActive = effectiveTool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTool(item.id)}
              title={`${item.label} [${item.shortcut}]`}
              className={`relative group flex flex-col items-center justify-center w-14 lg:w-full py-2 px-1 rounded-xl border text-[11px] font-medium transition-colors duration-150 cursor-pointer shrink-0 whitespace-nowrap ${
                isActive
                  ? 'bg-emerald-600 border-emerald-600 text-white font-semibold shadow-xs'
                  : 'bg-transparent border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              <IconComp className="w-4 h-4 mb-1" />
              <span className="leading-none tracking-tight">{item.label}</span>
              <span
                className={`hidden lg:block absolute top-1 right-1.5 text-[11px] font-mono leading-none ${
                  isActive ? 'text-emerald-100' : 'text-slate-400 group-hover:text-slate-600'
                }`}
              >
                {item.shortcut}
              </span>
            </button>
          );
        })}
      </div>

      <div className="hidden lg:block w-full h-px bg-slate-200/80 my-0.5" />

      <div className="flex lg:flex-col items-center gap-1 shrink-0 lg:w-full">
        <div className="flex lg:grid lg:grid-cols-2 gap-1 w-full">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Rückgängig"
            className={`flex items-center justify-center p-2 rounded-xl border transition-colors ${
              canUndo
                ? 'bg-slate-50 border-slate-200/80 text-slate-700 hover:text-slate-900 hover:bg-slate-100 cursor-pointer'
                : 'bg-transparent border-transparent text-slate-300 cursor-not-allowed'
            }`}
          >
            <Undo className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Wiederholen"
            className={`flex items-center justify-center p-2 rounded-xl border transition-colors ${
              canRedo
                ? 'bg-slate-50 border-slate-200/80 text-slate-700 hover:text-slate-900 hover:bg-slate-100 cursor-pointer'
                : 'bg-transparent border-transparent text-slate-300 cursor-not-allowed'
            }`}
          >
            <Redo className="w-4 h-4" />
          </button>
        </div>

        <HoldToDeleteButton
          type="button"
          onHoldComplete={onClearAll}
          disabled={!hasDrawings}
          title="Alle Zeichnungen löschen"
          className={`flex items-center justify-center gap-1 w-10 lg:w-full py-2 px-1 rounded-xl border text-[11px] font-medium transition-colors whitespace-nowrap ${
            hasDrawings
              ? 'border-rose-200/80 bg-rose-50/70 text-rose-600 hover:bg-rose-100/80 hover:text-rose-700 cursor-pointer'
              : 'border-transparent text-slate-300 cursor-not-allowed'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Leeren</span>
        </HoldToDeleteButton>
      </div>
    </aside>
  );
};

import React, { useState } from 'react';
import { MousePointer2, Eraser, Circle, Flag, PenTool, ArrowUpRight, Maximize2, Square, LayoutTemplate, Grid, Palette, Activity, Type, CornerUpRight, Undo2, Hexagon, Octagon, Shapes } from 'lucide-react';

const GoalIcon = ({ size = 18, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 21V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v15" />
    <path d="M3 10h18" />
    <path d="M3 15h18" />
    <path d="M12 4v17" />
  </svg>
);

const Tool = ({ active, onClick, onContextMenu, icon, label, title, color = "hover:text-slate-600" }: any) => (
  <button
    onClick={onClick}
    onContextMenu={onContextMenu}
    title={title}
    className={`p-2 px-3 flex flex-col items-center gap-1.5 rounded-2xl transition-all duration-200 ${
      active ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 scale-105' : `text-slate-400 hover:bg-slate-50 ${color}`
    }`}
  >
    {icon}
    <span className="text-[9px] font-black uppercase tracking-wider">{label}</span>
  </button>
);

const Divider = () => <div className="w-px h-10 bg-slate-200 mx-2" />;

interface DesignerToolbarProps {
  fieldType: string;
  setFieldType: (t: string) => void;
  useGrid: boolean;
  setUseGrid: (g: boolean) => void;
  selectedTool: string;
  setSelectedTool: (t: string) => void;
  coneColor: string;
  setConeColor: (c: string) => void;
  playerColor: string;
  setPlayerColor: (c: string) => void;
  lineColor: string;
  setLineColor: (c: string) => void;
  goalType: string;
  setGoalType: (t: string) => void;
  showConePicker: boolean;
  setShowConePicker: (s: boolean) => void;
  showPlayerPicker: boolean;
  setShowPlayerPicker: (s: boolean) => void;
  showGoalPicker: boolean;
  setShowGoalPicker: (s: boolean) => void;
  showLinePicker: boolean;
  setShowLinePicker: (s: boolean) => void;
  markDashed: boolean;
  setMarkDashed: (d: boolean) => void;
  markShape: string;
  setMarkShape: (s: string) => void;
  undo?: () => void;
  canUndo?: boolean;
  className?: string;
}

export function DesignerToolbar({
  fieldType, setFieldType,
  useGrid, setUseGrid,
  selectedTool, setSelectedTool,
  coneColor, setConeColor,
  playerColor, setPlayerColor,
  lineColor, setLineColor,
  goalType, setGoalType,
  showConePicker, setShowConePicker,
  showPlayerPicker, setShowPlayerPicker,
  showGoalPicker, setShowGoalPicker,
  showLinePicker, setShowLinePicker,
  markDashed, setMarkDashed,
  markShape, setMarkShape,
  undo,
  canUndo = false,
  className
}: DesignerToolbarProps) {
  const [showShapePicker, setShowShapePicker] = useState(false);

  const getMarkIcon = () => {
    switch (markShape) {
      case 'rect':
        return <Square style={markDashed ? { strokeDasharray: '4 2' } : undefined} size={18} color={selectedTool === 'mark' ? 'white' : lineColor}/>;
      case 'circle':
        return <Circle style={markDashed ? { strokeDasharray: '4 2' } : undefined} size={18} color={selectedTool === 'mark' ? 'white' : lineColor}/>;
      case 'hexagon':
        return <Hexagon style={markDashed ? { strokeDasharray: '4 2' } : undefined} size={18} color={selectedTool === 'mark' ? 'white' : lineColor}/>;
      case 'octagon':
        return <Octagon style={markDashed ? { strokeDasharray: '4 2' } : undefined} size={18} color={selectedTool === 'mark' ? 'white' : lineColor}/>;
      default:
        return <PenTool style={markDashed ? { strokeDasharray: '4 2' } : undefined} size={18} color={selectedTool === 'mark' ? 'white' : lineColor}/>;
    }
  };

  const getMarkLabel = () => {
    switch (markShape) {
      case 'rect': return markDashed ? "Rechteck (G.)" : "Rechteck";
      case 'circle': return markDashed ? "Kreis (G.)" : "Kreis";
      case 'hexagon': return markDashed ? "6-Eck (G.)" : "6-Eck";
      case 'octagon': return markDashed ? "8-Eck (G.)" : "8-Eck";
      default: return markDashed ? "Feld (Gestr.)" : "Feld";
    }
  };

  const getMarkTitle = () => {
    switch (markShape) {
      case 'rect': return "Rechtecksmarkierung (Rechtsklick für gestrichelt)";
      case 'circle': return "Kreismarkierung (Rechtsklick für gestrichelt)";
      case 'hexagon': return "Sechsecksmarkierung (Rechtsklick für gestrichelt)";
      case 'octagon': return "Achtecksmarkierung (Rechtsklick für gestrichelt)";
      default: return "Feldmarkierung (Rechtsklick für gestrichelte Linie)";
    }
  };
  return (
    <div className={className || "bg-white p-2 rounded-3xl shadow-xl mb-6 flex flex-wrap justify-center gap-2 border border-slate-200 items-center w-full max-w-[800px]"}>
      <div className="flex gap-1 bg-slate-50 p-1 rounded-xl">
        <button onClick={() => setFieldType('full')} title="Ganzfeld" className={`p-2 rounded-lg ${fieldType === 'full' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}><Maximize2 size={18} /></button>
        <div className="relative group flex items-center">
          <button onClick={() => setFieldType(fieldType === 'half-top' ? 'half-bottom' : 'half-top')} title="Halbfeld" className={`p-2 rounded-lg ${fieldType.startsWith('half') ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}><Square size={18} /></button>
          <div className="absolute top-full left-0 mt-2 bg-white p-2 rounded-xl shadow-2xl border flex flex-col gap-1 z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap">
            <button onClick={() => setFieldType('half-top')} className={`text-xs px-3 py-2 rounded text-left ${fieldType === 'half-top' ? 'bg-slate-100 font-medium' : 'hover:bg-slate-50'}`}>Obere Hälfte</button>
            <button onClick={() => setFieldType('half-bottom')} className={`text-xs px-3 py-2 rounded text-left ${fieldType === 'half-bottom' ? 'bg-slate-100 font-medium' : 'hover:bg-slate-50'}`}>Untere Hälfte</button>
          </div>
        </div>
        <button onClick={() => setFieldType('empty')} title="Leer (Ohne Linien)" className={`p-2 rounded-lg ${fieldType === 'empty' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}><LayoutTemplate size={18} /></button>
        <div className="w-px h-6 bg-slate-200 mx-1"></div>
        <button onClick={() => setUseGrid(!useGrid)} title="Raster (20px) ausrichten" className={`p-2 rounded-lg ${useGrid ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}><Grid size={18} /></button>
      </div>

      <Divider />

      <Tool active={selectedTool === 'select'} onClick={() => setSelectedTool('select')} icon={<MousePointer2 size={18}/>} label="Wählen" />
      <Tool active={selectedTool === 'eraser'} onClick={() => setSelectedTool(selectedTool === 'eraser' ? 'select' : 'eraser')} icon={<Eraser size={18}/>} label="Löschen" color="hover:text-red-500" />
      
      <button
        onClick={undo}
        disabled={!canUndo}
        type="button"
        title="Schritt zurück (Undo)"
        className={`p-2 px-3 flex flex-col items-center gap-1.5 rounded-2xl transition-all duration-200 outline-none ${
          canUndo 
            ? 'text-slate-600 hover:bg-slate-100 cursor-pointer active:scale-95' 
            : 'text-slate-200 cursor-not-allowed opacity-40'
        }`}
      >
        <Undo2 size={18} />
        <span className="text-[9px] font-black uppercase tracking-wider">Zurück</span>
      </button>

      <Divider />

      <div className="relative group">
        <Tool active={selectedTool === 'player'} onClick={() => setSelectedTool('player')} icon={<Circle fill={playerColor} color={playerColor} size={16}/>} label="Spieler" />
        <button onClick={(e) => { e.stopPropagation(); setShowPlayerPicker(!showPlayerPicker); }} className="absolute -top-1 -right-1 bg-white border rounded-full p-0.5 hover:bg-slate-50 transition-colors"><Palette size={10}/></button>
        {showPlayerPicker && (
          <div className="absolute top-full mt-2 bg-white p-2 rounded-xl shadow-2xl border flex gap-1 z-50">
            {['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#a855f7', '#ffffff', '#000000'].map(c => (
              <button key={c} onClick={() => { setPlayerColor(c); setShowPlayerPicker(false); setSelectedTool('player'); }} className="w-6 h-6 rounded-full border shadow-sm hover:scale-110 transition-transform" style={{ backgroundColor: c }} />
            ))}
          </div>
        )}
      </div>

      <Divider />

      <Tool active={selectedTool === 'ball'} onClick={() => setSelectedTool('ball')} icon={<Circle fill="white" size={16}/>} label="Ball" />

      <div className="relative group">
        <Tool active={selectedTool === 'cone'} onClick={() => setSelectedTool('cone')} icon={<Flag size={18} color={coneColor}/>} label="Hütchen" />
        <button onClick={(e) => { e.stopPropagation(); setShowConePicker(!showConePicker); }} className="absolute -top-1 -right-1 bg-white border rounded-full p-0.5 hover:bg-slate-50 transition-colors"><Palette size={10}/></button>
        {showConePicker && (
          <div className="absolute top-full mt-2 bg-white p-2 rounded-xl shadow-2xl border flex gap-1 z-50">
            {['#f97316', '#ef4444', '#facc15', '#3b82f6', '#ffffff'].map(c => (
              <button key={c} onClick={() => { setConeColor(c); setShowConePicker(false); setSelectedTool('cone'); }} className="w-6 h-6 rounded-full border shadow-sm hover:scale-110 transition-transform" style={{ backgroundColor: c }} />
            ))}
          </div>
        )}
      </div>

      <Divider />

      <div className="relative group">
        <Tool active={selectedTool === 'goal'} onClick={() => setSelectedTool('goal')} icon={<GoalIcon />} label="Tor" />
        <button onClick={(e) => { e.stopPropagation(); setShowGoalPicker(!showGoalPicker); }} className="absolute -top-1 -right-1 bg-white border rounded-full p-0.5 hover:bg-slate-50 transition-colors"><Palette size={10}/></button>
        {showGoalPicker && (
          <div className="absolute top-full mt-2 bg-white p-2 rounded-xl shadow-2xl border flex flex-col gap-1 z-50 min-w-[80px]">
            {['7m', '5m', 'mini', 'flag'].map(v => (
              <button key={v} onClick={() => { setGoalType(v); setShowGoalPicker(false); setSelectedTool('goal'); }} className={`text-[10px] font-bold p-2 rounded hover:bg-slate-100 uppercase text-left ${goalType === v ? 'text-green-600 bg-green-50' : ''}`}>{v}</button>
            ))}
          </div>
        )}
      </div>

      <Divider />

      <div className="relative group flex gap-1 bg-slate-50 p-1 rounded-2xl border border-slate-200">
        <Tool 
          active={selectedTool === 'mark'} 
          onClick={() => setSelectedTool('mark')} 
          onContextMenu={(e: React.MouseEvent) => {
            e.preventDefault();
            setMarkDashed(!markDashed);
          }}
          icon={getMarkIcon()} 
          label={getMarkLabel()}
          title={getMarkTitle()}
        />
        <Tool active={selectedTool === 'line'} onClick={() => setSelectedTool('line')} icon={<ArrowUpRight style={{strokeDasharray: '4 2'}} size={18} color={selectedTool === 'line' ? 'white' : lineColor}/>} label="Lauf" />
        <Tool active={selectedTool === 'pass'} onClick={() => setSelectedTool('pass')} icon={<ArrowUpRight size={18} color={selectedTool === 'pass' ? 'white' : lineColor}/>} label="Pass" />
        <Tool active={selectedTool === 'dribble'} onClick={() => setSelectedTool('dribble')} icon={<Activity size={18} color={selectedTool === 'dribble' ? 'white' : lineColor}/>} label="Dribbling" />
        <Tool active={selectedTool === 'text'} onClick={() => setSelectedTool('text')} icon={<Type size={18} color={selectedTool === 'text' ? 'white' : lineColor}/>} label="Text" />
        
        <button onClick={(e) => { e.stopPropagation(); setShowLinePicker(!showLinePicker); }} className="absolute -top-2 -right-2 bg-white border shadow-sm rounded-full p-1 hover:bg-slate-50 transition-colors z-10" title="Linienfarbe"><Palette size={12}/></button>
        {showLinePicker && (
          <div className="absolute bottom-full mb-2 right-0 bg-white p-2 rounded-xl shadow-2xl border grid grid-cols-3 gap-1 z-50">
            {['#000000', '#ffffff', '#ef4444', '#3b82f6', '#eab308', '#22c55e'].map(c => (
              <button key={c} onClick={() => { setLineColor(c); setShowLinePicker(false); }} className="w-6 h-6 rounded-full border-2 border-slate-200 hover:scale-110 transition-transform" style={{backgroundColor: c}} />
            ))}
          </div>
        )}

        <button onClick={(e) => { e.stopPropagation(); setShowShapePicker(!showShapePicker); }} className="absolute -top-2 -left-2 bg-white border shadow-sm rounded-full p-1 hover:bg-slate-50 transition-colors z-10" title="Zone Form wählen"><Shapes size={12}/></button>
        {showShapePicker && (
          <div className="absolute bottom-full mb-2 left-0 bg-white p-2 rounded-2xl shadow-2xl border flex flex-col gap-1 z-50 min-w-[130px] animate-in fade-in slide-in-from-bottom-2 duration-200">
            <span className="text-[9px] font-bold text-slate-400 px-2 pb-1 border-b border-slate-100 mb-0.5 uppercase tracking-wider block">Feld-Form</span>
            <button 
              onClick={() => { setMarkShape('line'); setSelectedTool('mark'); setShowShapePicker(false); }} 
              className={`flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${markShape === 'line' ? 'bg-emerald-50 text-emerald-600' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <PenTool size={14} /> <span>Original (Linie)</span>
            </button>
            <button 
              onClick={() => { setMarkShape('rect'); setSelectedTool('mark'); setShowShapePicker(false); }} 
              className={`flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${markShape === 'rect' ? 'bg-emerald-50 text-emerald-600' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Square size={14} /> <span>Rechteck</span>
            </button>
            <button 
              onClick={() => { setMarkShape('circle'); setSelectedTool('mark'); setShowShapePicker(false); }} 
              className={`flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${markShape === 'circle' ? 'bg-emerald-50 text-emerald-600' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Circle size={14} /> <span>Kreis</span>
            </button>
            <button 
              onClick={() => { setMarkShape('hexagon'); setSelectedTool('mark'); setShowShapePicker(false); }} 
              className={`flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${markShape === 'hexagon' ? 'bg-emerald-50 text-emerald-600' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Hexagon size={14} /> <span>6-Eck (Hexagon)</span>
            </button>
            <button 
              onClick={() => { setMarkShape('octagon'); setSelectedTool('mark'); setShowShapePicker(false); }} 
              className={`flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${markShape === 'octagon' ? 'bg-emerald-50 text-emerald-600' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Octagon size={14} /> <span>8-Eck (Octagon)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

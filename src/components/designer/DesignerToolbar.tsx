import React, { useState, useEffect, useRef } from 'react';
import { 
  MousePointer2, 
  Eraser, 
  Circle, 
  Flag, 
  PenTool, 
  ArrowUpRight, 
  Maximize2, 
  Square, 
  LayoutTemplate, 
  Grid, 
  Palette, 
  Activity, 
  Type, 
  Undo2, 
  Hexagon, 
  Octagon, 
  Shapes,
  Check
} from 'lucide-react';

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
    type="button"
    onClick={onClick}
    onContextMenu={onContextMenu}
    title={title}
    className={`p-1.5 sm:p-2 px-2 sm:px-2.5 flex flex-col items-center gap-1 rounded-xl sm:rounded-2xl transition-all duration-200 cursor-pointer select-none ${
      active ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25 scale-105' : `text-slate-500 hover:bg-slate-100 ${color}`
    }`}
  >
    {icon}
    <span className="text-[9px] font-black uppercase tracking-wider">{label}</span>
  </button>
);

const Divider = () => <div className="w-px h-8 sm:h-9 bg-slate-200 mx-1 shrink-0" />;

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
  const [showHalfMenu, setShowHalfMenu] = useState(false);
  const toolbarContainerRef = useRef<HTMLDivElement>(null);

  const closeAllPickers = () => {
    setShowConePicker(false);
    setShowPlayerPicker(false);
    setShowGoalPicker(false);
    setShowLinePicker(false);
    setShowShapePicker(false);
    setShowHalfMenu(false);
  };

  const isAnyPickerOpen = showConePicker || showPlayerPicker || showGoalPicker || showLinePicker || showShapePicker || showHalfMenu;

  useEffect(() => {
    if (!isAnyPickerOpen) return;

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (toolbarContainerRef.current && !toolbarContainerRef.current.contains(e.target as Node)) {
        closeAllPickers();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isAnyPickerOpen]);

  const handleToggleHalfMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !showHalfMenu;
    closeAllPickers();
    setShowHalfMenu(next);
  };

  const handleTogglePlayerPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !showPlayerPicker;
    closeAllPickers();
    setShowPlayerPicker(next);
  };

  const handleToggleConePicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !showConePicker;
    closeAllPickers();
    setShowConePicker(next);
  };

  const handleToggleGoalPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !showGoalPicker;
    closeAllPickers();
    setShowGoalPicker(next);
  };

  const handleToggleLinePicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !showLinePicker;
    closeAllPickers();
    setShowLinePicker(next);
  };

  const handleToggleShapePicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !showShapePicker;
    closeAllPickers();
    setShowShapePicker(next);
  };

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
    <div className="relative w-full flex justify-center">
      <div 
        ref={toolbarContainerRef} 
        className={className || "bg-white p-2 rounded-2xl shadow-xl mb-3 flex flex-wrap justify-center gap-1.5 sm:gap-2 border border-slate-200 items-center w-full max-w-[850px] relative z-40"}
      >
        {/* Spielfeld-Layout */}
        <div className="flex gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200/60 shrink-0">
          <button 
            type="button"
            onClick={() => setFieldType('full')} 
            title="Ganzfeld" 
            className={`p-2 rounded-lg cursor-pointer transition-colors ${fieldType === 'full' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
          >
            <Maximize2 size={17} />
          </button>
          
          <div className="relative flex items-center">
            <button 
              type="button"
              onClick={handleToggleHalfMenu} 
              title="Halbfeld (Klicken zum Umschalten)" 
              className={`p-2 rounded-lg cursor-pointer transition-colors ${fieldType.startsWith('half') ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
            >
              <Square size={17} />
            </button>
            {showHalfMenu && (
              <div 
                onClick={(e) => e.stopPropagation()} 
                className="absolute top-full left-0 mt-2 bg-white p-1.5 rounded-xl shadow-2xl border border-slate-200 flex flex-col gap-1 z-50 whitespace-nowrap min-w-[130px] animate-in fade-in slide-in-from-top-1 duration-150"
              >
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider px-2 py-0.5">Halbfeld</span>
                <button 
                  type="button"
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    setFieldType('half-top'); 
                    closeAllPickers(); 
                  }} 
                  className={`text-xs px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer flex items-center justify-between ${fieldType === 'half-top' ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-700 hover:bg-slate-100'}`}
                >
                  <span>Obere Hälfte</span>
                  {fieldType === 'half-top' && <Check size={12} className="text-emerald-600" />}
                </button>
                <button 
                  type="button"
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    setFieldType('half-bottom'); 
                    closeAllPickers(); 
                  }} 
                  className={`text-xs px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer flex items-center justify-between ${fieldType === 'half-bottom' ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-700 hover:bg-slate-100'}`}
                >
                  <span>Untere Hälfte</span>
                  {fieldType === 'half-bottom' && <Check size={12} className="text-emerald-600" />}
                </button>
              </div>
            )}
          </div>

          <button 
            type="button"
            onClick={() => setFieldType('empty')} 
            title="Leer (Ohne Linien)" 
            className={`p-2 rounded-lg cursor-pointer transition-colors ${fieldType === 'empty' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
          >
            <LayoutTemplate size={17} />
          </button>
          <div className="w-px h-6 bg-slate-200 mx-0.5 self-center"></div>
          <button 
            type="button"
            onClick={() => setUseGrid(!useGrid)} 
            title="Raster (20px) ausrichten" 
            className={`p-2 rounded-lg cursor-pointer transition-colors ${useGrid ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
          >
            <Grid size={17} />
          </button>
        </div>

        <Divider />

        {/* Basis-Werkzeuge */}
        <div className="flex items-center gap-1 shrink-0">
          <Tool active={selectedTool === 'select'} onClick={() => setSelectedTool('select')} icon={<MousePointer2 size={17}/>} label="Wählen" />
          <Tool active={selectedTool === 'eraser'} onClick={() => setSelectedTool(selectedTool === 'eraser' ? 'select' : 'eraser')} icon={<Eraser size={17}/>} label="Löschen" color="hover:text-rose-500" />
          
          <button
            onClick={undo}
            disabled={!canUndo}
            type="button"
            title="Schritt zurück (Undo)"
            className={`p-1.5 sm:p-2 px-2 sm:px-2.5 flex flex-col items-center gap-1 rounded-xl sm:rounded-2xl transition-all duration-200 outline-none select-none ${
              canUndo 
                ? 'text-slate-600 hover:bg-slate-100 cursor-pointer active:scale-95' 
                : 'text-slate-300 cursor-not-allowed opacity-40'
            }`}
          >
            <Undo2 size={17} />
            <span className="text-[9px] font-black uppercase tracking-wider">Zurück</span>
          </button>
        </div>

        <Divider />

        {/* Spieler & Ball */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="relative">
            <Tool active={selectedTool === 'player'} onClick={() => setSelectedTool('player')} icon={<Circle fill={playerColor} color={playerColor} size={15}/>} label="Spieler" />
            <button 
              type="button"
              onClick={handleTogglePlayerPicker} 
              className={`absolute -top-1 -right-1 bg-white border shadow-xs rounded-full p-0.5 hover:bg-slate-50 transition-all cursor-pointer ${
                showPlayerPicker ? 'ring-2 ring-emerald-500 bg-emerald-50' : ''
              }`}
              title="Spielerfarbe wählen"
            >
              <Palette size={10} className={showPlayerPicker ? 'text-emerald-600' : 'text-slate-600'} />
            </button>
            {showPlayerPicker && (
              <div 
                onClick={(e) => e.stopPropagation()} 
                className="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-white p-2.5 sm:p-3 rounded-2xl shadow-2xl border border-slate-200 z-50 min-w-[170px] animate-in fade-in slide-in-from-top-2 duration-150"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 mb-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Spielerfarbe</span>
                  <span className="w-3 h-3 rounded-full border border-slate-300 shadow-inner" style={{ backgroundColor: playerColor }} />
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { color: '#ef4444', label: 'Rot' },
                    { color: '#3b82f6', label: 'Blau' },
                    { color: '#facc15', label: 'Gelb' },
                    { color: '#22c55e', label: 'Grün' },
                    { color: '#a855f7', label: 'Lila' },
                    { color: '#f97316', label: 'Orange' },
                    { color: '#ffffff', label: 'Weiß' },
                    { color: '#000000', label: 'Schwarz' }
                  ].map(({ color: c, label }) => (
                    <button
                      key={c}
                      type="button"
                      title={label}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPlayerColor(c);
                        closeAllPickers();
                        setSelectedTool('player');
                      }}
                      className={`w-7 h-7 rounded-full border shadow-xs hover:scale-115 transition-all flex items-center justify-center cursor-pointer ${
                        playerColor === c ? 'ring-2 ring-emerald-500 ring-offset-1 border-slate-400 scale-105' : 'border-slate-300 hover:border-slate-400'
                      }`}
                      style={{ backgroundColor: c }}
                    >
                      {playerColor === c && (
                        <Check size={12} strokeWidth={3} className={c === '#ffffff' || c === '#facc15' ? 'text-slate-900' : 'text-white'} />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <Tool active={selectedTool === 'ball'} onClick={() => setSelectedTool('ball')} icon={<Circle fill="white" size={15}/>} label="Ball" />

          {/* Hütchen */}
          <div className="relative">
            <Tool active={selectedTool === 'cone'} onClick={() => setSelectedTool('cone')} icon={<Flag size={17} color={coneColor}/>} label="Hütchen" />
            <button 
              type="button"
              onClick={handleToggleConePicker} 
              className={`absolute -top-1 -right-1 bg-white border shadow-xs rounded-full p-0.5 hover:bg-slate-50 transition-all cursor-pointer ${
                showConePicker ? 'ring-2 ring-emerald-500 bg-emerald-50' : ''
              }`}
              title="Hütchenfarbe wählen"
            >
              <Palette size={10} className={showConePicker ? 'text-emerald-600' : 'text-slate-600'} />
            </button>
            {showConePicker && (
              <div 
                onClick={(e) => e.stopPropagation()} 
                className="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-white p-2.5 sm:p-3 rounded-2xl shadow-2xl border border-slate-200 z-50 min-w-[160px] animate-in fade-in slide-in-from-top-2 duration-150"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 mb-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Hütchenfarbe</span>
                  <span className="w-3 h-3 rounded-full border border-slate-300 shadow-inner" style={{ backgroundColor: coneColor }} />
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  {[
                    { color: '#f97316', label: 'Orange' },
                    { color: '#ef4444', label: 'Rot' },
                    { color: '#facc15', label: 'Gelb' },
                    { color: '#3b82f6', label: 'Blau' },
                    { color: '#ffffff', label: 'Weiß' }
                  ].map(({ color: c, label }) => (
                    <button
                      key={c}
                      type="button"
                      title={label}
                      onClick={(e) => {
                        e.stopPropagation();
                        setConeColor(c);
                        closeAllPickers();
                        setSelectedTool('cone');
                      }}
                      className={`w-7 h-7 rounded-full border shadow-xs hover:scale-115 transition-all flex items-center justify-center cursor-pointer ${
                        coneColor === c ? 'ring-2 ring-emerald-500 ring-offset-1 border-slate-400 scale-105' : 'border-slate-300 hover:border-slate-400'
                      }`}
                      style={{ backgroundColor: c }}
                    >
                      {coneColor === c && (
                        <Check size={12} strokeWidth={3} className={c === '#ffffff' || c === '#facc15' ? 'text-slate-900' : 'text-white'} />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <Divider />

        {/* Tor */}
        <div className="relative shrink-0">
          <Tool active={selectedTool === 'goal'} onClick={() => setSelectedTool('goal')} icon={<GoalIcon />} label="Tor" />
          <button 
            type="button"
            onClick={handleToggleGoalPicker} 
            className={`absolute -top-1 -right-1 bg-white border shadow-xs rounded-full p-0.5 hover:bg-slate-50 transition-all cursor-pointer ${
              showGoalPicker ? 'ring-2 ring-emerald-500 bg-emerald-50' : ''
            }`}
            title="Torgröße wählen"
          >
            <Palette size={10} className={showGoalPicker ? 'text-emerald-600' : 'text-slate-600'} />
          </button>
          {showGoalPicker && (
            <div 
              onClick={(e) => e.stopPropagation()} 
              className="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-white p-2 rounded-2xl shadow-2xl border border-slate-200 flex flex-col gap-1 z-50 min-w-[130px] animate-in fade-in slide-in-from-top-2 duration-150"
            >
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider px-2 py-0.5 border-b border-slate-100 mb-0.5 block">Tor-Art</span>
              {[
                { id: '7m', label: '7m Großtor' },
                { id: '5m', label: '5m Jugendtor' },
                { id: 'mini', label: 'Minitor' },
                { id: 'flag', label: 'Stangentor / Fahne' }
              ].map(({ id: v, label }) => (
                <button
                  key={v}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setGoalType(v);
                    closeAllPickers();
                    setSelectedTool('goal');
                  }}
                  className={`text-xs font-bold px-2.5 py-1.5 rounded-xl transition-colors text-left flex items-center justify-between cursor-pointer ${
                    goalType === v ? 'text-emerald-700 bg-emerald-50 font-bold' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{label}</span>
                  {goalType === v && <Check size={12} className="text-emerald-600" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <Divider />

        {/* Feldlinien, Lauf, Pass, Dribbling, Text */}
        <div className="relative flex gap-0.5 sm:gap-1 bg-slate-50 p-1 rounded-2xl border border-slate-200 shrink-0">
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
          <Tool active={selectedTool === 'line'} onClick={() => setSelectedTool('line')} icon={<ArrowUpRight style={{strokeDasharray: '4 2'}} size={17} color={selectedTool === 'line' ? 'white' : lineColor}/>} label="Lauf" />
          <Tool active={selectedTool === 'pass'} onClick={() => setSelectedTool('pass')} icon={<ArrowUpRight size={17} color={selectedTool === 'pass' ? 'white' : lineColor}/>} label="Pass" />
          <Tool active={selectedTool === 'dribble'} onClick={() => setSelectedTool('dribble')} icon={<Activity size={17} color={selectedTool === 'dribble' ? 'white' : lineColor}/>} label="Dribbling" />
          <Tool active={selectedTool === 'text'} onClick={() => setSelectedTool('text')} icon={<Type size={17} color={selectedTool === 'text' ? 'white' : lineColor}/>} label="Text" />
          
          {/* Palette bei der Feldlinie */}
          <button 
            type="button"
            onClick={handleToggleLinePicker} 
            className={`absolute -top-2 -right-2 bg-white border border-slate-200 shadow-md rounded-full p-1.5 hover:bg-slate-50 transition-all z-20 cursor-pointer ${
              showLinePicker ? 'ring-2 ring-emerald-500 bg-emerald-50' : ''
            }`}
            title="Linienfarbe wählen"
          >
            <Palette size={12} className={showLinePicker ? 'text-emerald-600' : 'text-slate-700'} />
          </button>
          {showLinePicker && (
            <div 
              onClick={(e) => e.stopPropagation()} 
              className="absolute top-full mt-2.5 right-0 bg-white p-3 rounded-2xl shadow-2xl border border-slate-200 z-50 min-w-[170px] animate-in fade-in slide-in-from-top-2 duration-150"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 mb-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Linienfarbe</span>
                <span className="w-3 h-3 rounded-full border border-slate-300 shadow-inner" style={{ backgroundColor: lineColor }} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { color: '#000000', label: 'Schwarz' },
                  { color: '#ffffff', label: 'Weiß' },
                  { color: '#ef4444', label: 'Rot' },
                  { color: '#3b82f6', label: 'Blau' },
                  { color: '#eab308', label: 'Gelb' },
                  { color: '#22c55e', label: 'Grün' },
                  { color: '#a855f7', label: 'Lila' },
                  { color: '#f97316', label: 'Orange' },
                  { color: '#06b6d4', label: 'Türkis' }
                ].map(({ color: c, label }) => (
                  <button 
                    key={c} 
                    type="button"
                    title={label}
                    onClick={(e) => { 
                      e.stopPropagation();
                      setLineColor(c); 
                      closeAllPickers(); 
                    }} 
                    className={`w-7 h-7 rounded-full border-2 transition-all hover:scale-115 flex items-center justify-center cursor-pointer shadow-xs ${
                      lineColor === c ? 'ring-2 ring-emerald-500 ring-offset-1 border-slate-400 scale-105' : 'border-slate-300 hover:border-slate-400'
                    }`} 
                    style={{ backgroundColor: c }}
                  >
                    {lineColor === c && (
                      <Check size={12} strokeWidth={3} className={c === '#ffffff' || c === '#eab308' ? 'text-slate-900' : 'text-white'} />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Form-Auswahl (Rechteck, Kreis, 6-Eck, 8-Eck, Linie) */}
          <button 
            type="button"
            onClick={handleToggleShapePicker} 
            className={`absolute -top-2 -left-2 bg-white border border-slate-200 shadow-md rounded-full p-1.5 hover:bg-slate-50 transition-all z-20 cursor-pointer ${
              showShapePicker ? 'ring-2 ring-emerald-500 bg-emerald-50' : ''
            }`}
            title="Zone / Feld-Form wählen"
          >
            <Shapes size={12} className={showShapePicker ? 'text-emerald-600' : 'text-slate-700'} />
          </button>
          {showShapePicker && (
            <div 
              onClick={(e) => e.stopPropagation()} 
              className="absolute top-full mt-2.5 left-0 bg-white p-2 rounded-2xl shadow-2xl border border-slate-200 flex flex-col gap-1 z-50 min-w-[160px] animate-in fade-in slide-in-from-top-2 duration-150"
            >
              <span className="text-[10px] font-bold text-slate-400 px-2 py-0.5 border-b border-slate-100 mb-0.5 uppercase tracking-wider block">Feld-Form</span>
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); setMarkShape('line'); setSelectedTool('mark'); closeAllPickers(); }} 
                className={`flex items-center justify-between text-xs font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer ${markShape === 'line' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <div className="flex items-center gap-2">
                  <PenTool size={14} /> <span>Original (Linie)</span>
                </div>
                {markShape === 'line' && <Check size={12} className="text-emerald-600" />}
              </button>
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); setMarkShape('rect'); setSelectedTool('mark'); closeAllPickers(); }} 
                className={`flex items-center justify-between text-xs font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer ${markShape === 'rect' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <div className="flex items-center gap-2">
                  <Square size={14} /> <span>Rechteck</span>
                </div>
                {markShape === 'rect' && <Check size={12} className="text-emerald-600" />}
              </button>
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); setMarkShape('circle'); setSelectedTool('mark'); closeAllPickers(); }} 
                className={`flex items-center justify-between text-xs font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer ${markShape === 'circle' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <div className="flex items-center gap-2">
                  <Circle size={14} /> <span>Kreis</span>
                </div>
                {markShape === 'circle' && <Check size={12} className="text-emerald-600" />}
              </button>
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); setMarkShape('hexagon'); setSelectedTool('mark'); closeAllPickers(); }} 
                className={`flex items-center justify-between text-xs font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer ${markShape === 'hexagon' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <div className="flex items-center gap-2">
                  <Hexagon size={14} /> <span>6-Eck (Hexagon)</span>
                </div>
                {markShape === 'hexagon' && <Check size={12} className="text-emerald-600" />}
              </button>
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); setMarkShape('octagon'); setSelectedTool('mark'); closeAllPickers(); }} 
                className={`flex items-center justify-between text-xs font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer ${markShape === 'octagon' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <div className="flex items-center gap-2">
                  <Octagon size={14} /> <span>8-Eck (Octagon)</span>
                </div>
                {markShape === 'octagon' && <Check size={12} className="text-emerald-600" />}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

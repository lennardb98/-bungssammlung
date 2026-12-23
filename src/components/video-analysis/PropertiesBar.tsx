import React from 'react';
import {
  Minus,
  CornerUpRight,
  Spline,
  Plus,
  Eye,
  EyeOff,
  Trash2,
  Cpu,
  X,
  RefreshCw,
  UserPlus,
  UserMinus
} from 'lucide-react';
import { Drawing, DrawingType } from './types';
import { COLORS, DRAWING_LABELS, GRAB_PRESETS, STROKE_WIDTHS, getSpotlightSpots } from './canvasHelpers';
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

interface PropertiesBarProps {
  tool: DrawingType;
  selectedDrawing: Drawing | null;
  color: string;
  strokeWidth: number;
  isDashed: boolean;
  isCurvedArrow: boolean;
  globalBezierPath: boolean;
  grabWidth: number;
  grabHeight: number;
  isTrackingCV: boolean;
  trackingPromptActive: boolean;
  cvFrameProgress: number;
  cvTotalFrames: number;
  addSpotlightSpotMode: boolean;
  onChangeColor: (color: string) => void;
  onChangeWidth: (width: number) => void;
  onToggleDashed: () => void;
  onToggleCurvedArrow: () => void;
  onToggleGlobalBezier: () => void;
  onChangeGrabSize: (width: number, height: number) => void;
  onAddKeyframe: () => void;
  onToggleHidden: (id: number) => void;
  onDeleteSelected: (id: number) => void;
  onStartCVTracking: () => void;
  onCancelCVTracking: () => void;
  onToggleAddSpotlightSpot: () => void;
  onRemoveLastSpotlightSpot: () => void;
}

export const PropertiesBar: React.FC<PropertiesBarProps> = ({
  tool,
  selectedDrawing,
  color,
  strokeWidth,
  isDashed,
  isCurvedArrow,
  globalBezierPath,
  grabWidth,
  grabHeight,
  isTrackingCV,
  trackingPromptActive,
  cvFrameProgress,
  cvTotalFrames,
  addSpotlightSpotMode,
  onChangeColor,
  onChangeWidth,
  onToggleDashed,
  onToggleCurvedArrow,
  onToggleGlobalBezier,
  onChangeGrabSize,
  onAddKeyframe,
  onToggleHidden,
  onDeleteSelected,
  onStartCVTracking,
  onCancelCVTracking,
  onToggleAddSpotlightSpot,
  onRemoveLastSpotlightSpot
}) => {
  const activeColor = selectedDrawing ? selectedDrawing.color : color;
  const activeWidth = selectedDrawing ? selectedDrawing.width : strokeWidth;
  const activeDashed = selectedDrawing ? selectedDrawing.isDashed : isDashed;
  const activeCurved = selectedDrawing ? !!selectedDrawing.isCurved : isCurvedArrow;
  const activeGrabW = selectedDrawing?.type === 'grab' ? selectedDrawing.stickerWidth || grabWidth : grabWidth;
  const activeGrabH = selectedDrawing?.type === 'grab' ? selectedDrawing.stickerHeight || grabHeight : grabHeight;

  const showStyleControls = !selectedDrawing || selectedDrawing.type !== 'grab';
  const showCurvedControl = selectedDrawing ? selectedDrawing.type === 'arrow' : tool === 'arrow';
  const showGrabControls = selectedDrawing ? selectedDrawing.type === 'grab' : tool === 'grab';
  const canCVTrack =
    selectedDrawing && ['circle', 'arrow', 'grab', 'spotlight'].includes(selectedDrawing.type);
  const spotlightCount =
    selectedDrawing?.type === 'spotlight' ? getSpotlightSpots(selectedDrawing).length : 0;

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 pr-3 border-r border-slate-200">
          <span className="text-xs font-semibold text-slate-900 whitespace-nowrap">
            {selectedDrawing
              ? selectedDrawing.name || DRAWING_LABELS[selectedDrawing.type] || 'Element'
              : tool === 'spotlight'
              ? 'Spotlight (1+ Spieler)'
              : 'Werkzeug-Optionen'}
          </span>
        </div>

        {showStyleControls && (
          <div className="flex items-center gap-1.5" title="Farbe wählen">
            {COLORS.map((c) => {
              const selected = activeColor.toLowerCase() === c.value.toLowerCase();
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => onChangeColor(c.value)}
                  title={c.name}
                  className={`w-5 h-5 rounded-full border transition-transform duration-150 cursor-pointer shrink-0 ${
                    selected
                      ? 'scale-110 ring-2 ring-emerald-600 ring-offset-1 border-slate-400'
                      : 'border-slate-300 opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              );
            })}
          </div>
        )}

        {showStyleControls && (
          <>
            <div className="h-4 w-px bg-slate-200" />
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200/70">
              {STROKE_WIDTHS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onChangeWidth(w)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeWidth === w
                      ? 'bg-white text-emerald-700 font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {w}px
                </button>
              ))}
            </div>
          </>
        )}

        {showStyleControls && selectedDrawing?.type !== 'text' && tool !== 'text' && (
          <button
            type="button"
            onClick={onToggleDashed}
            title="Gestrichelte Linie umschalten"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeDashed
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Minus className="w-3.5 h-3.5" />
            <span>Gestrichelt</span>
          </button>
        )}

        {showCurvedControl && (
          <button
            type="button"
            onClick={onToggleCurvedArrow}
            title="Pfeil mit Bézier-Kurve biegen"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeCurved
                ? 'bg-amber-50 border-amber-200 text-amber-800 font-semibold'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <CornerUpRight className="w-3.5 h-3.5" />
            <span>Gebogen</span>
          </button>
        )}

        {selectedDrawing?.type === 'spotlight' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleAddSpotlightSpot}
              title="Weiteren Spieler zu diesem Spotlight hinzufügen"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                addSpotlightSpotMode
                  ? 'bg-emerald-600 border-emerald-600 text-white font-semibold shadow-2xs'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100 font-semibold'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{addSpotlightSpotMode ? 'Spieler anklicken…' : `Spieler + (${spotlightCount})`}</span>
            </button>

            {spotlightCount > 1 && (
              <HoldToDeleteButton
                type="button"
                onHoldComplete={onRemoveLastSpotlightSpot}
                title="Letzten markierten Spieler aus diesem Spotlight entfernen"
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <UserMinus className="w-3.5 h-3.5" />
              </HoldToDeleteButton>
            )}
          </div>
        )}

        {showGrabControls && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200/70">
              {GRAB_PRESETS.map((preset) => {
                const isPresetActive =
                  Math.abs(activeGrabW - preset.width) <= 3 &&
                  Math.abs(activeGrabH - preset.height) <= 5;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChangeGrabSize(preset.width, preset.height)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isPresetActive
                        ? 'bg-emerald-600 text-white font-semibold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-500 font-medium whitespace-nowrap">Breite</label>
              <input
                type="range"
                min={20}
                max={160}
                value={activeGrabW}
                onChange={(e) => onChangeGrabSize(Number(e.target.value), activeGrabH)}
                className="w-20 h-1.5 accent-emerald-600 cursor-pointer"
              />
              <span className="text-[11px] font-mono tabular-nums text-emerald-700 font-medium w-9">
                {Math.round(activeGrabW)}px
              </span>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-500 font-medium whitespace-nowrap">Höhe</label>
              <input
                type="range"
                min={30}
                max={260}
                value={activeGrabH}
                onChange={(e) => onChangeGrabSize(activeGrabW, Number(e.target.value))}
                className="w-20 h-1.5 accent-emerald-600 cursor-pointer"
              />
              <span className="text-[11px] font-mono tabular-nums text-emerald-700 font-medium w-9">
                {Math.round(activeGrabH)}px
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleGlobalBezier}
          title="Aktiviert weiche, geschwungene Laufwege zwischen Keyframes"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            globalBezierPath
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold'
              : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Spline className="w-3.5 h-3.5" />
          <span>Weiche Laufwege</span>
        </button>

        {selectedDrawing && (
          <>
            <div className="h-4 w-px bg-slate-200" />

            {selectedDrawing.type !== 'pen' && (
              <button
                type="button"
                onClick={onAddKeyframe}
                title="Aktuelle Position als Keyframe an diesem Zeitpunkt speichern"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" />
                <span>Keyframe</span>
              </button>
            )}

            {canCVTrack && (
              <>
                {isTrackingCV ? (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-mono tabular-nums whitespace-nowrap shrink-0">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>
                      {cvFrameProgress}/{cvTotalFrames}
                    </span>
                  </div>
                ) : trackingPromptActive ? (
                  <button
                    type="button"
                    onClick={onCancelCVTracking}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Zielwahl abbrechen</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStartCVTracking}
                    title="Spieler im Video anvisieren, um Position automatisch zu verfolgen"
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    <span>Auto-Tracking</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => onToggleHidden(selectedDrawing.id)}
              title={selectedDrawing.hidden ? 'Einblenden' : 'Ausblenden'}
              className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {selectedDrawing.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>

            <HoldToDeleteButton
              type="button"
              onHoldComplete={() => onDeleteSelected(selectedDrawing.id)}
              title="Auswahl löschen [Entf]"
              className="p-1.5 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 hover:text-rose-700 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </HoldToDeleteButton>
          </>
        )}
      </div>
    </div>
  );
};

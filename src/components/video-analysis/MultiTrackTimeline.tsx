import React, { useRef, useState, useEffect } from 'react';
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  Eye,
  EyeOff,
  Trash2,
  Pen,
  ArrowRight,
  Circle,
  Square,
  Spotlight,
  Type,
  Scissors,
  Clock
} from 'lucide-react';
import { Drawing, PlaybackSpeed } from './types';
import { DRAWING_LABELS } from './canvasHelpers';
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

interface MultiTrackTimelineProps {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackSpeed: PlaybackSpeed;
  drawings: Drawing[];
  selectedId: number | null;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onStepFrame: (deltaFrames: number) => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onSelectDrawing: (id: number | null) => void;
  onUpdateTiming: (id: number, startTime: number, endTime: number, commitHistory: boolean) => void;
  onToggleHidden: (id: number) => void;
  onDeleteDrawing: (id: number) => void;
  onSetInPoint: () => void;
  onSetOutPoint: () => void;
}

const SPEEDS: PlaybackSpeed[] = [0.25, 0.5, 1, 1.5];

const TypeIcon: React.FC<{ type: Drawing['type']; color: string }> = ({ type, color }) => {
  const safeColor =
    type === 'grab'
      ? '#059669'
      : color.toUpperCase() === '#FFFFFF'
      ? '#64748B'
      : color;
  const props = { className: 'w-3.5 h-3.5 shrink-0', style: { color: safeColor } };
  switch (type) {
    case 'pen':
      return <Pen {...props} />;
    case 'arrow':
      return <ArrowRight {...props} />;
    case 'circle':
      return <Circle {...props} />;
    case 'rect':
      return <Square {...props} />;
    case 'spotlight':
      return <Spotlight {...props} />;
    case 'text':
      return <Type {...props} />;
    case 'grab':
      return <Scissors {...props} />;
    default:
      return <Clock {...props} />;
  }
};

export const formatTime = (seconds: number) => {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.floor((safe % 1) * 10);
  return `${m}:${s.toString().padStart(2, '0')}.${ms}`;
};

export const MultiTrackTimeline: React.FC<MultiTrackTimelineProps> = ({
  isPlaying,
  currentTime,
  duration,
  playbackSpeed,
  drawings,
  selectedId,
  onTogglePlay,
  onSeek,
  onStepFrame,
  onChangeSpeed,
  onSelectDrawing,
  onUpdateTiming,
  onToggleHidden,
  onDeleteDrawing,
  onSetInPoint,
  onSetOutPoint
}) => {
  const effectiveDuration = duration > 0 ? duration : 15;
  const laneContainerRef = useRef<HTMLDivElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);

  const [dragState, setDragState] = useState<{
    kind: 'scrub' | 'trim-start' | 'trim-end' | 'move-span';
    drawingId?: number;
    startClientX: number;
    origStart: number;
    origEnd: number;
    lastStart: number;
    lastEnd: number;
  } | null>(null);

  useEffect(() => {
    if (!dragState) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (dragState.kind === 'scrub') {
        const el = scrubberRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
        onSeek(ratio * effectiveDuration);
        return;
      }

      const lane = laneContainerRef.current;
      if (!lane || dragState.drawingId === undefined) return;
      const rect = lane.getBoundingClientRect();
      const dx = e.clientX - dragState.startClientX;
      const deltaSeconds = (dx / Math.max(1, rect.width)) * effectiveDuration;

      let nextStart = dragState.origStart;
      let nextEnd = dragState.origEnd;
      const minSpan = 0.2;

      if (dragState.kind === 'trim-start') {
        nextStart = Math.max(0, Math.min(dragState.origEnd - minSpan, dragState.origStart + deltaSeconds));
      } else if (dragState.kind === 'trim-end') {
        nextEnd = Math.min(effectiveDuration, Math.max(dragState.origStart + minSpan, dragState.origEnd + deltaSeconds));
      } else if (dragState.kind === 'move-span') {
        const span = dragState.origEnd - dragState.origStart;
        nextStart = Math.max(0, Math.min(effectiveDuration - span, dragState.origStart + deltaSeconds));
        nextEnd = nextStart + span;
      }

      setDragState((prev) =>
        prev ? { ...prev, lastStart: nextStart, lastEnd: nextEnd } : null
      );
      onUpdateTiming(dragState.drawingId, nextStart, nextEnd, false);
    };

    const handleMouseUp = () => {
      if (dragState.kind !== 'scrub' && dragState.drawingId !== undefined) {
        onUpdateTiming(dragState.drawingId, dragState.lastStart, dragState.lastEnd, true);
      }
      setDragState(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragState, effectiveDuration, onSeek, onUpdateTiming]);

  const startScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = scrubberRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(ratio * effectiveDuration);
    setDragState({
      kind: 'scrub',
      startClientX: e.clientX,
      origStart: 0,
      origEnd: 0,
      lastStart: 0,
      lastEnd: 0
    });
  };

  const playheadPercent = Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100));

  return (
    <section className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden flex flex-col">
      {/* Transport & Playback Bar */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - 2))}
            title="2 Sekunden zurück"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onStepFrame(-1)}
            title="1 Frame zurück [←]"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? 'Pause [Leertaste]' : 'Abspielen [Leertaste]'}
            className="w-9 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition-colors cursor-pointer mx-1 shadow-2xs"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-white" />
            ) : (
              <Play className="w-4 h-4 fill-white ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onStepFrame(1)}
            title="1 Frame vor [→]"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.min(effectiveDuration, currentTime + 2))}
            title="2 Sekunden vor"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <div className="ml-2 font-mono text-xs tabular-nums text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 whitespace-nowrap">
            {formatTime(currentTime)} <span className="text-slate-400">/</span>{' '}
            <span className="text-slate-500">{formatTime(effectiveDuration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {selectedId && (
            <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200">
              <button
                type="button"
                onClick={onSetInPoint}
                title="Einblendung ab aktuellem Zeitpunkt starten"
                className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Start ab hier
              </button>
              <button
                type="button"
                onClick={onSetOutPoint}
                title="Ausblendung ab aktuellem Zeitpunkt"
                className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Ende bis hier
              </button>
            </div>
          )}

          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200/70">
            {SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onChangeSpeed(spd)}
                className={`px-2 py-1 rounded-lg text-[11px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                  playbackSpeed === spd
                    ? 'bg-emerald-600 text-white font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Master Timeline Ruler & Object Tracks (without nested vertical scrollbars) */}
      <div className="flex flex-col">
        <div className="flex items-center border-b border-slate-200/80 bg-slate-50/80">
          <div className="w-40 sm:w-52 shrink-0 px-3 py-2 border-r border-slate-200/80 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-600">Objekt-Spuren</span>
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              {drawings.length}
            </span>
          </div>

          <div
            ref={scrubberRef}
            onMouseDown={startScrub}
            className="flex-1 h-8 relative cursor-pointer select-none flex items-center mx-3"
            title="Klicken oder ziehen, um im Video zu spulen"
          >
            <div className="w-full h-1.5 bg-slate-200 rounded-full relative overflow-hidden">
              <div
                className="h-full bg-emerald-600"
                style={{ width: `${playheadPercent}%` }}
              />
            </div>
            <div
              className="absolute top-1 bottom-1 w-px bg-emerald-600 pointer-events-none"
              style={{ left: `${playheadPercent}%` }}
            >
              <div className="w-2.5 h-2.5 bg-emerald-600 rounded-lg rotate-45 -translate-x-[4.5px] -translate-y-0.5" />
            </div>
          </div>
        </div>

        {drawings.length === 0 ? (
          <div className="px-4 py-4 text-xs text-slate-500 flex items-center justify-center text-center">
            Zeichne einen Pfeil, eine Zone oder greife einen Spieler, um die zugehörige Zeitspur hier zu bearbeiten.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {drawings.map((d, index) => {
              const isSelected = d.id === selectedId;
              const startPct = Math.max(0, Math.min(98, (d.startTime / effectiveDuration) * 100));
              const endPct = Math.max(startPct + 2, Math.min(100, (d.endTime / effectiveDuration) * 100));
              const widthPct = endPct - startPct;
              const spotCount = d.type === 'spotlight' ? (d.spots?.length || 1) : 0;
              const baseLabel = d.name || `${DRAWING_LABELS[d.type] || d.type} ${index + 1}`;
              const labelText = spotCount > 1 ? `${baseLabel} (${spotCount} Spieler)` : baseLabel;

              return (
                <div
                  key={d.id}
                  className={`flex items-center h-9 transition-colors ${
                    isSelected ? 'bg-emerald-50/60' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div
                    onClick={() => {
                      onSelectDrawing(d.id);
                      if (currentTime < d.startTime || currentTime > d.endTime) {
                        onSeek(d.startTime);
                      }
                    }}
                    className="w-40 sm:w-52 shrink-0 h-full px-3 border-r border-slate-200/80 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <TypeIcon type={d.type} color={d.color} />
                      <span
                        className={`text-xs truncate ${
                          d.hidden
                            ? 'text-slate-400 line-through'
                            : isSelected
                            ? 'text-slate-900 font-semibold'
                            : 'text-slate-700'
                        }`}
                      >
                        {d.type === 'text' && d.text ? `"${d.text}"` : labelText}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleHidden(d.id)}
                        title={d.hidden ? 'Einblenden' : 'Ausblenden'}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      >
                        {d.hidden ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <HoldToDeleteButton
                        type="button"
                        onHoldComplete={() => onDeleteDrawing(d.id)}
                        title="Löschen"
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </HoldToDeleteButton>
                    </div>
                  </div>

                  <div
                    ref={index === 0 ? laneContainerRef : undefined}
                    className="flex-1 h-full relative mx-3 select-none flex items-center"
                  >
                    <div
                      className="absolute top-0 bottom-0 w-px bg-emerald-500/45 pointer-events-none z-10"
                      style={{ left: `${playheadPercent}%` }}
                    />

                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        onSelectDrawing(d.id);
                        setDragState({
                          kind: 'move-span',
                          drawingId: d.id,
                          startClientX: e.clientX,
                          origStart: d.startTime,
                          origEnd: d.endTime,
                          lastStart: d.startTime,
                          lastEnd: d.endTime
                        });
                      }}
                      style={{
                        left: `${startPct}%`,
                        width: `${widthPct}%`
                      }}
                      className={`absolute h-5 rounded-lg border flex items-center transition-colors cursor-grab active:cursor-grabbing ${
                        isSelected
                          ? 'bg-emerald-500/20 border-emerald-600'
                          : 'bg-slate-200/80 border-slate-300 hover:border-slate-400'
                      }`}
                    >
                      <div
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          onSelectDrawing(d.id);
                          setDragState({
                            kind: 'trim-start',
                            drawingId: d.id,
                            startClientX: e.clientX,
                            origStart: d.startTime,
                            origEnd: d.endTime,
                            lastStart: d.startTime,
                            lastEnd: d.endTime
                          });
                        }}
                        title="Startzeit ziehen"
                        className="w-2 h-full bg-emerald-600/80 hover:bg-emerald-700 rounded-l-lg cursor-ew-resize shrink-0"
                      />

                      <div className="flex-1 h-full relative overflow-visible">
                        {(d.keyframes || []).map((kf, kfIdx) => {
                          const spanDur = Math.max(0.01, d.endTime - d.startTime);
                          const relPct = ((kf.time - d.startTime) / spanDur) * 100;
                          if (relPct < 0 || relPct > 100) return null;
                          return (
                            <button
                              key={kfIdx}
                              type="button"
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                onSelectDrawing(d.id);
                                onSeek(kf.time);
                              }}
                              title={`Keyframe bei ${formatTime(kf.time)}`}
                              style={{ left: `${relPct}%` }}
                              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-amber-500 border border-white shadow-2xs hover:scale-125 transition-transform cursor-pointer z-20"
                            />
                          );
                        })}
                      </div>

                      <div
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          onSelectDrawing(d.id);
                          setDragState({
                            kind: 'trim-end',
                            drawingId: d.id,
                            startClientX: e.clientX,
                            origStart: d.startTime,
                            origEnd: d.endTime,
                            lastStart: d.startTime,
                            lastEnd: d.endTime
                          });
                        }}
                        title="Endzeit ziehen"
                        className="w-2 h-full bg-emerald-600/80 hover:bg-emerald-700 rounded-r-lg cursor-ew-resize shrink-0"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

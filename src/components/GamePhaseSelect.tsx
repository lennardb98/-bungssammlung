import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { 
  GAME_PHASES_DATA, 
  OPEN_PLAY_PHASES,
  STANDARDS_PHASE,
  parseGamePhase, 
  formatGamePhase, 
  getPhaseItems,
  GamePhaseConfig 
} from "../lib/gamePhases";
import { ChevronDown, Check, X, Sparkles } from "lucide-react";

interface GamePhaseSelectProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  variant?: "default" | "compact" | "table-inline";
  id?: string;
  disabled?: boolean;
}

export const GamePhaseSelect: React.FC<GamePhaseSelectProps> = ({
  value = "",
  onChange,
  placeholder = "Spielphase auswählen...",
  className = "",
  variant = "default",
  id,
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Position state for viewport-safe floating popup
  const [popoverPos, setPopoverPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({
    top: 0,
    left: 0,
    width: 440,
    maxHeight: 520,
  });

  // Parse current value
  const parsed = parseGamePhase(value);
  const [selectedOpenPlay, setSelectedOpenPlay] = useState<string>(
    parsed.openPlayPhase || (parsed.hasOpenPlay ? parsed.mainPhase : (parsed.includeStandards ? "" : "Mit Ball"))
  );
  const [selectedOpenPlaySubs, setSelectedOpenPlaySubs] = useState<string[]>(parsed.openPlaySubPhases || []);
  const [includeStandards, setIncludeStandards] = useState<boolean>(parsed.includeStandards);
  const [selectedStandardSubs, setSelectedStandardSubs] = useState<string[]>(parsed.standardSubPhases || []);
  
  // Tab for active subphases editor
  const [activeSubTab, setActiveSubTab] = useState<"openPlay" | "standards">(
    parsed.includeStandards && !parsed.hasOpenPlay ? "standards" : "openPlay"
  );

  // Sync state when external value changes
  useEffect(() => {
    const p = parseGamePhase(value);
    if (p.hasOpenPlay) {
      setSelectedOpenPlay(p.openPlayPhase);
      setSelectedOpenPlaySubs(p.openPlaySubPhases);
    } else if (!p.includeStandards) {
      // default initial selection
      setSelectedOpenPlay("Mit Ball");
      setSelectedOpenPlaySubs([]);
    } else {
      setSelectedOpenPlay("");
      setSelectedOpenPlaySubs([]);
    }

    setIncludeStandards(p.includeStandards);
    setSelectedStandardSubs(p.standardSubPhases);

    if (p.includeStandards && !p.hasOpenPlay) {
      setActiveSubTab("standards");
    } else {
      setActiveSubTab("openPlay");
    }
  }, [value]);

  // Viewport calculation function
  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;

    const popoverWidth = Math.min(460, vw - margin * 2);

    let left = rect.left;
    if (left + popoverWidth > vw - margin) {
      left = vw - popoverWidth - margin;
    }
    if (left < margin) {
      left = margin;
    }

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;

    let top = rect.bottom + 6;
    let maxHeight = Math.min(540, spaceBelow - 10);

    if (spaceBelow < 360 && spaceAbove > spaceBelow) {
      maxHeight = Math.min(540, spaceAbove - 10);
      top = Math.max(margin, rect.top - maxHeight - 6);
    }

    setPopoverPos({
      top,
      left,
      width: popoverWidth,
      maxHeight: Math.max(260, maxHeight),
    });
  };

  useLayoutEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen, selectedOpenPlay, selectedOpenPlaySubs, includeStandards, selectedStandardSubs, activeSubTab]);

  // Click outside listener & scroll/resize repositioning
  useEffect(() => {
    if (!isOpen) return;

    const handleScrollOrResize = () => {
      updatePosition();
    };

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current && !containerRef.current.contains(target) &&
        popoverRef.current && !popoverRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Handlers
  const handleSelectOpenPlay = (phase: string) => {
    if (selectedOpenPlay === phase) {
      // If standards is active, toggle off open play phase
      if (includeStandards) {
        setSelectedOpenPlay("");
        setSelectedOpenPlaySubs([]);
        setActiveSubTab("standards");
        onChange(formatGamePhase("", [], true, selectedStandardSubs));
      }
      return;
    }

    setSelectedOpenPlay(phase);
    setSelectedOpenPlaySubs([]);
    setActiveSubTab("openPlay");
    onChange(formatGamePhase(phase, [], includeStandards, selectedStandardSubs));
  };

  const handleToggleStandards = () => {
    const nextInclude = !includeStandards;
    setIncludeStandards(nextInclude);

    if (nextInclude) {
      setActiveSubTab("standards");
      onChange(formatGamePhase(selectedOpenPlay, selectedOpenPlaySubs, true, selectedStandardSubs));
    } else {
      setSelectedStandardSubs([]);
      if (selectedOpenPlay) {
        setActiveSubTab("openPlay");
      }
      onChange(formatGamePhase(selectedOpenPlay, selectedOpenPlaySubs, false, []));
    }
  };

  const handleToggleOpenPlaySub = (sub: string) => {
    let next: string[];
    if (selectedOpenPlaySubs.includes(sub)) {
      next = selectedOpenPlaySubs.filter(s => s !== sub);
    } else {
      next = [...selectedOpenPlaySubs, sub];
    }
    setSelectedOpenPlaySubs(next);
    onChange(formatGamePhase(selectedOpenPlay, next, includeStandards, selectedStandardSubs));
  };

  const handleSelectAllOpenPlaySubs = () => {
    if (!selectedOpenPlay) return;
    const allSubs = GAME_PHASES_DATA[selectedOpenPlay]?.subPhases || [];
    setSelectedOpenPlaySubs(allSubs);
    onChange(formatGamePhase(selectedOpenPlay, allSubs, includeStandards, selectedStandardSubs));
  };

  const handleClearOpenPlaySubs = () => {
    setSelectedOpenPlaySubs([]);
    onChange(formatGamePhase(selectedOpenPlay, [], includeStandards, selectedStandardSubs));
  };

  const handleToggleStandardSub = (sub: string) => {
    let next: string[];
    if (selectedStandardSubs.includes(sub)) {
      next = selectedStandardSubs.filter(s => s !== sub);
    } else {
      next = [...selectedStandardSubs, sub];
    }
    setSelectedStandardSubs(next);
    onChange(formatGamePhase(selectedOpenPlay, selectedOpenPlaySubs, true, next));
  };

  const handleSelectAllStandardSubs = () => {
    const allSubs = GAME_PHASES_DATA[STANDARDS_PHASE]?.subPhases || [];
    setSelectedStandardSubs(allSubs);
    onChange(formatGamePhase(selectedOpenPlay, selectedOpenPlaySubs, true, allSubs));
  };

  const handleClearStandardSubs = () => {
    setSelectedStandardSubs([]);
    onChange(formatGamePhase(selectedOpenPlay, selectedOpenPlaySubs, true, []));
  };

  const handleClearAll = () => {
    setSelectedOpenPlay("");
    setSelectedOpenPlaySubs([]);
    setIncludeStandards(false);
    setSelectedStandardSubs([]);
    onChange("");
    setIsOpen(false);
  };

  const openPlayConfig: GamePhaseConfig | undefined = selectedOpenPlay ? GAME_PHASES_DATA[selectedOpenPlay] : undefined;
  const standardsConfig: GamePhaseConfig = GAME_PHASES_DATA[STANDARDS_PHASE];
  const phaseItems = getPhaseItems(value);

  const popoverContent = isOpen && typeof document !== "undefined" ? (
    <div
      ref={popoverRef}
      style={{
        position: "fixed",
        top: `${popoverPos.top}px`,
        left: `${popoverPos.left}px`,
        width: `${popoverPos.width}px`,
        maxHeight: `${popoverPos.maxHeight}px`,
        zIndex: 99999,
      }}
      className="bg-white rounded-2xl border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col animate-in fade-in-50 zoom-in-95 duration-100 ring-1 ring-black/5"
    >
      {/* Header */}
      <div className="bg-slate-50/95 border-b border-slate-100 px-4 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="p-1.5 bg-emerald-100 text-emerald-800 rounded-lg text-xs">
            🔄
          </span>
          <div>
            <h4 className="text-xs font-bold text-slate-900">Spielphase & Mehrfachauswahl</h4>
            <p className="text-[10px] text-slate-500">Offenes Spiel + Standardsituationen kombinieren</p>
          </div>
        </div>

        {value && (
          <button
            type="button"
            onClick={handleClearAll}
            className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded-md transition-colors cursor-pointer"
          >
            Zurücksetzen
          </button>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="p-3 overflow-y-auto space-y-3.5 flex-1 overscroll-contain">
        {/* Step 1: Open Play Phases (4 Options) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <span>1. Haupt-Spielphase</span>
              <span className="text-slate-400 font-medium">(Offenes Spiel)</span>
            </span>
            {selectedOpenPlay && (
              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                Aktiv
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {OPEN_PLAY_PHASES.map((mainKey) => {
              const cfg = GAME_PHASES_DATA[mainKey];
              const isSelected = selectedOpenPlay === mainKey;
              return (
                <button
                  key={mainKey}
                  type="button"
                  onClick={() => handleSelectOpenPlay(mainKey)}
                  className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition-all text-left border cursor-pointer ${
                    isSelected
                      ? `${cfg.color.badge} ${cfg.color.border} shadow-2xs ring-1 ring-emerald-500/30`
                      : "bg-slate-50/70 hover:bg-slate-100 text-slate-700 border-slate-200/80"
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 pr-1">
                    <span className="text-sm shrink-0">{cfg.icon}</span>
                    <span className="truncate text-[11px] leading-tight">{mainKey}</span>
                  </div>
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[9px] shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Standardsituationen as Combined / Multi-Select Option */}
        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-900 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-purple-600" />
              <span>2. Mehrfachauswahl-Zusatz</span>
            </span>
            <span className="text-[9px] text-purple-600 font-semibold bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
              Kombinierbar mit Hauptphase
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleStandards}
            className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
              includeStandards
                ? `${standardsConfig.color.badge} ${standardsConfig.color.border} ring-1 ring-purple-500/30 shadow-xs`
                : "bg-slate-50/60 hover:bg-purple-50/40 text-slate-700 border-slate-200 hover:border-purple-200"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0 transition-colors ${
                includeStandards ? "bg-purple-600 text-white shadow-xs" : "bg-purple-100 text-purple-800"
              }`}>
                🎯
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black text-slate-900">Standardsituationen</span>
                  {includeStandards && (
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-100 border border-purple-300 px-1.5 py-0.2 rounded-full">
                      Hinzugefügt
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 truncate">
                  Eckbälle, Freistöße & Einwürfe (Offensiv / Defensiv)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-2">
              <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                includeStandards
                  ? "bg-purple-600 border-purple-600 text-white"
                  : "border-slate-300 bg-white"
              }`}>
                {includeStandards && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
            </div>
          </button>
        </div>

        {/* Step 3: Sub-phases Section (with tabs if both are active) */}
        {(selectedOpenPlay || includeStandards) && (
          <div className="pt-2 border-t border-slate-100">
            {/* Tab Selector if both open-play and standards are active */}
            {selectedOpenPlay && includeStandards ? (
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setActiveSubTab("openPlay")}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                      activeSubTab === "openPlay"
                        ? "bg-white text-emerald-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <span>{openPlayConfig?.icon || "⚽"}</span>
                    <span>{selectedOpenPlay}</span>
                    {selectedOpenPlaySubs.length > 0 && (
                      <span className="ml-0.5 bg-emerald-100 text-emerald-800 text-[9px] px-1 rounded-full font-extrabold">
                        {selectedOpenPlaySubs.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSubTab("standards")}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                      activeSubTab === "standards"
                        ? "bg-white text-purple-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <span>🎯</span>
                    <span>Standards</span>
                    {selectedStandardSubs.length > 0 && (
                      <span className="ml-0.5 bg-purple-100 text-purple-800 text-[9px] px-1 rounded-full font-extrabold">
                        {selectedStandardSubs.length}
                      </span>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1 text-[10px]">
                  {activeSubTab === "openPlay" ? (
                    <>
                      <button
                        type="button"
                        onClick={handleSelectAllOpenPlaySubs}
                        className="text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
                      >
                        Alle
                      </button>
                      <span className="text-slate-300">•</span>
                      <button
                        type="button"
                        onClick={handleClearOpenPlaySubs}
                        className="text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
                      >
                        Keine
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleSelectAllStandardSubs}
                        className="text-purple-700 hover:text-purple-900 font-semibold cursor-pointer"
                      >
                        Alle
                      </button>
                      <span className="text-slate-300">•</span>
                      <button
                        type="button"
                        onClick={handleClearStandardSubs}
                        className="text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
                      >
                        Keine
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between mb-1.5">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-700 block">
                    3. Unterphasen ({selectedOpenPlay ? openPlayConfig?.shortLabel : "Standards"})
                  </span>
                  <span className="text-[9px] text-slate-400">Mehrfachauswahl möglich</span>
                </div>

                <div className="flex items-center gap-1.5 text-[10px]">
                  {selectedOpenPlay ? (
                    <>
                      <button
                        type="button"
                        onClick={handleSelectAllOpenPlaySubs}
                        className="text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
                      >
                        Alle
                      </button>
                      <span className="text-slate-300">•</span>
                      <button
                        type="button"
                        onClick={handleClearOpenPlaySubs}
                        className="text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
                      >
                        Keine
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleSelectAllStandardSubs}
                        className="text-purple-700 hover:text-purple-900 font-semibold cursor-pointer"
                      >
                        Alle
                      </button>
                      <span className="text-slate-300">•</span>
                      <button
                        type="button"
                        onClick={handleClearStandardSubs}
                        className="text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
                      >
                        Keine
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Render active subphases list */}
            {(!includeStandards || activeSubTab === "openPlay") && openPlayConfig && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-48 overflow-y-auto pr-0.5">
                {openPlayConfig.subPhases.map((sub) => {
                  const isChecked = selectedOpenPlaySubs.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => handleToggleOpenPlaySub(sub)}
                      className={`flex items-center justify-between p-1.5 px-2 rounded-lg text-xs font-semibold transition-all text-left border cursor-pointer ${
                        isChecked
                          ? "bg-emerald-50 text-emerald-950 border-emerald-300 font-bold shadow-2xs"
                          : "bg-white hover:bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <span className="truncate pr-1 text-[11px] leading-snug">{sub}</span>
                      <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isChecked
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}>
                        {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {(includeStandards && (!selectedOpenPlay || activeSubTab === "standards")) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-48 overflow-y-auto pr-0.5">
                {standardsConfig.subPhases.map((sub) => {
                  const isChecked = selectedStandardSubs.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => handleToggleStandardSub(sub)}
                      className={`flex items-center justify-between p-1.5 px-2 rounded-lg text-xs font-semibold transition-all text-left border cursor-pointer ${
                        isChecked
                          ? "bg-purple-50 text-purple-950 border-purple-300 font-bold shadow-2xs"
                          : "bg-white hover:bg-purple-50/50 text-slate-700 border-slate-200 hover:border-purple-200"
                      }`}
                    >
                      <span className="truncate pr-1 text-[11px] leading-snug">{sub}</span>
                      <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isChecked
                          ? "bg-purple-600 border-purple-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}>
                        {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Preview & Done */}
      <div className="bg-slate-50 border-t border-slate-100 p-2.5 px-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex-1 min-w-0">
          <span className="text-[9px] uppercase font-bold text-slate-400 block">Auswahl</span>
          <span className="text-xs font-bold text-slate-800 truncate block" title={value || "Keine Spielphase gewählt"}>
            {value ? (
              <span className="text-emerald-800 flex items-center gap-1 flex-wrap">
                {value}
              </span>
            ) : (
              <span className="text-slate-400 italic font-normal text-[11px]">Noch keine Auswahl</span>
            )}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="px-3.5 py-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
        >
          Fertig
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div className={`relative inline-block w-full text-left ${className}`} ref={containerRef} id={id}>
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-2 border rounded-xl transition-all duration-150 text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
          variant === "table-inline"
            ? "min-h-[32px] h-auto px-2.5 py-1 text-xs bg-white border-slate-200 hover:border-slate-300 shadow-2xs"
            : variant === "compact"
            ? "min-h-[34px] h-auto px-3 py-1 text-xs bg-white border-slate-200 hover:border-slate-300 shadow-xs"
            : "min-h-[38px] h-auto px-3.5 py-1.5 text-sm bg-white border-slate-200 hover:border-slate-300 shadow-xs"
        } ${disabled ? "opacity-60 cursor-not-allowed bg-slate-50" : ""}`}
      >
        <div className="flex items-center gap-1.5 flex-1 min-w-0 py-0.5">
          {phaseItems.length > 0 ? (
            <div className="flex items-center gap-1.5 flex-wrap max-w-full">
              {phaseItems.map((item, idx) => (
                <div key={idx} className="inline-flex items-center gap-1 flex-wrap max-w-full">
                  {idx > 0 && <span className="text-[11px] font-bold text-slate-400">+</span>}
                  <span className={`inline-flex items-center gap-1 font-bold rounded-lg px-2 py-0.5 border text-xs shrink-0 ${
                    item.config?.color.badge || "bg-emerald-50 text-emerald-800 border-emerald-200"
                  }`}>
                    <span>{item.config?.icon || "🔄"}</span>
                    <span>{item.phase}</span>
                  </span>

                  {item.subPhases.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap max-w-full">
                      {item.subPhases.map((sub, sIdx) => (
                        <span
                          key={sIdx}
                          className="text-[10px] font-medium text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-md leading-tight whitespace-normal break-words"
                          title={sub}
                        >
                          {sub}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <span className="text-slate-400 font-normal text-xs whitespace-normal break-words leading-tight">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-1 text-slate-400 shrink-0 self-center">
          {value && !disabled && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                handleClearAll();
              }}
              className="hover:text-slate-700 hover:bg-slate-100 p-0.5 rounded-md transition-colors"
              title="Auswahl löschen"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? "rotate-180 text-emerald-600" : ""}`} />
        </div>
      </button>

      {/* Render via Portal so it is never cut off by parent containers */}
      {typeof document !== "undefined" && createPortal(popoverContent, document.body)}
    </div>
  );
};

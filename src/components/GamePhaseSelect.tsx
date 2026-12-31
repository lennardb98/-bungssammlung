import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { useBackToClose } from "../lib/backToClose";
import { 
  GAME_PHASES_DATA, 
  MAIN_GAME_PHASES,
  STANDARDS_PHASE,
  parseGamePhase, 
  formatGamePhase,
  GamePhaseConfig 
} from "../lib/gamePhases";
import { ChevronDown, Check, X, Search, Sparkles } from "lucide-react";

export interface GamePhaseSelectProps {
  value?: string;
  onChange?: (value: string) => void;
  multiple?: boolean;
  values?: string[];
  selectedValues?: string[];
  onValuesChange?: (values: string[]) => void;
  placeholder?: string;
  className?: string;
  variant?: "default" | "compact" | "table-inline";
  id?: string;
  disabled?: boolean;
}

// Helper to determine which phase a value or subphase belongs to
export function resolvePhaseInfo(itemText: string): { phaseName: string; subPhase?: string; config: GamePhaseConfig } | null {
  const trimmed = itemText.trim();
  if (!trimmed) return null;

  // Format "Mit Ball: Aufbau" or "sub:Mit Ball:Aufbau"
  if (trimmed.includes(":")) {
    const parts = trimmed.replace(/^sub:/, "").split(":");
    const mainKey = parts[0].trim();
    const subKey = parts.slice(1).join(":").trim();

    for (const [pName, cfg] of Object.entries(GAME_PHASES_DATA)) {
      if (pName.toLowerCase() === mainKey.toLowerCase()) {
        return { phaseName: pName, subPhase: subKey, config: cfg };
      }
    }
  }

  // Format "main:Mit Ball" or direct phase name "Mit Ball"
  const cleanMain = trimmed.replace(/^main:/, "").trim();
  for (const [pName, cfg] of Object.entries(GAME_PHASES_DATA)) {
    if (pName.toLowerCase() === cleanMain.toLowerCase()) {
      return { phaseName: pName, config: cfg };
    }
  }

  // Check if it matches a subphase directly
  for (const [pName, cfg] of Object.entries(GAME_PHASES_DATA)) {
    for (const sub of cfg.subPhases) {
      if (sub.toLowerCase() === trimmed.toLowerCase()) {
        return { phaseName: pName, subPhase: sub, config: cfg };
      }
    }
  }

  return null;
}

// Helper to parse any string into item identifiers
function parseValueToItemIdentifiers(val: string): string[] {
  if (!val || val === "all") return [];
  const parsed = parseGamePhase(val);
  const items: string[] = [];

  if (parsed.phases && parsed.phases.length > 0) {
    for (const pe of parsed.phases) {
      if (pe.subPhases.length > 0) {
        for (const s of pe.subPhases) {
          items.push(`${pe.mainPhase}: ${s}`);
        }
      } else {
        items.push(pe.mainPhase);
      }
    }
    return items;
  }

  if (parsed.hasOpenPlay && parsed.openPlayPhase) {
    if (parsed.openPlaySubPhases.length > 0) {
      for (const s of parsed.openPlaySubPhases) {
        items.push(`${parsed.openPlayPhase}: ${s}`);
      }
    } else {
      items.push(parsed.openPlayPhase);
    }
  }

  if (parsed.includeStandards) {
    if (parsed.standardSubPhases.length > 0) {
      for (const s of parsed.standardSubPhases) {
        items.push(`Standardsituationen: ${s}`);
      }
    } else {
      items.push("Standardsituationen");
    }
  }

  if (items.length === 0 && parsed.mainPhase) {
    if (parsed.subPhases.length > 0) {
      for (const s of parsed.subPhases) {
        items.push(`${parsed.mainPhase}: ${s}`);
      }
    } else {
      items.push(parsed.mainPhase);
    }
  }

  if (items.length === 0 && val.trim()) {
    items.push(val.trim());
  }

  return items;
}

// Helper to format identifiers into clean canonical string
function formatItemsToCanonicalString(items: string[]): string {
  if (!items || items.length === 0) return "";
  
  const phaseMap: Record<string, string[]> = {};
  const pureMains: string[] = [];
  const customs: string[] = [];

  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const info = resolvePhaseInfo(trimmed);
    if (info) {
      if (info.subPhase) {
        if (!phaseMap[info.phaseName]) phaseMap[info.phaseName] = [];
        if (!phaseMap[info.phaseName].includes(info.subPhase)) {
          phaseMap[info.phaseName].push(info.subPhase);
        }
      } else {
        if (!pureMains.includes(info.phaseName)) {
          pureMains.push(info.phaseName);
        }
      }
    } else {
      customs.push(trimmed);
    }
  }

  const parts: string[] = [];

  for (const [phaseName, subs] of Object.entries(phaseMap)) {
    if (subs.length > 0) {
      parts.push(`${phaseName}: ${subs.join(", ")}`);
    } else {
      parts.push(phaseName);
    }
  }

  for (const main of pureMains) {
    if (!phaseMap[main]) {
      parts.push(main);
    }
  }

  for (const c of customs) {
    parts.push(c);
  }

  return parts.join(" + ");
}

export const GamePhaseSelect: React.FC<GamePhaseSelectProps> = ({
  value = "",
  onChange,
  multiple = true,
  values,
  selectedValues,
  onValuesChange,
  placeholder = "Spielphase auswählen...",
  className = "",
  variant = "default",
  id,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  useBackToClose(isOpen, () => setIsOpen(false));
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<string>("all");
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customInputValue, setCustomInputValue] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Derive active values in multiple mode
  const currentValues: string[] = multiple
    ? (
        selectedValues ??
        values ??
        (value && value !== "all" ? parseValueToItemIdentifiers(value) : [])
      ).filter((v) => Boolean(v) && v !== "all")
    : (value && value !== "all" ? [value] : []);

  // Position state for viewport-safe floating popup
  const [popoverPos, setPopoverPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({
    top: 0,
    left: 0,
    width: 480,
    maxHeight: 520,
  });

  // Calculate viewport position
  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;

    const popoverWidth = Math.min(520, Math.max(360, vw - margin * 2));

    let left = rect.left;
    if (left + popoverWidth > vw - margin) {
      left = vw - popoverWidth - margin;
    }
    if (left < margin) {
      left = margin;
    }

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const minHeightNeeded = 260;

    let top = rect.bottom + 4;
    let maxHeight = Math.min(480, spaceBelow);

    if (spaceBelow < minHeightNeeded && spaceAbove > spaceBelow) {
      maxHeight = Math.min(480, spaceAbove);
      top = Math.max(margin, rect.top - maxHeight - 4);
    }

    setPopoverPos({
      top,
      left,
      width: popoverWidth,
      maxHeight: Math.max(220, maxHeight),
    });
  };

  useLayoutEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen]);

  // Click outside and scroll listener
  useEffect(() => {
    if (!isOpen) return;

    const handleScrollOrResize = (e: Event) => {
      if (popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      updatePosition();
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node) &&
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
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

  // Check if a specific item or main phase is selected
  const isItemSelected = (itemIdentifier: string): boolean => {
    if (multiple) {
      return currentValues.some((v) => {
        if (v.toLowerCase() === itemIdentifier.toLowerCase()) return true;
        // If v is "Mit Ball: Aufbau" and itemIdentifier is "Mit Ball: Aufbau"
        if (v.includes(":") && itemIdentifier.includes(":")) {
          return v.toLowerCase() === itemIdentifier.toLowerCase();
        }
        return false;
      });
    } else {
      if (!value) return false;
      if (value.toLowerCase() === itemIdentifier.toLowerCase()) return true;
      if (value.includes(itemIdentifier)) return true;
      return false;
    }
  };

  // Check if a main phase is active
  const isMainPhaseSelected = (phaseName: string): boolean => {
    if (multiple) {
      return currentValues.some(
        (v) =>
          v.toLowerCase() === phaseName.toLowerCase() ||
          v.toLowerCase() === `main:${phaseName.toLowerCase()}`
      );
    } else {
      if (!value) return false;
      const parsed = parseGamePhase(value);
      if (parsed.mainPhase?.toLowerCase() === phaseName.toLowerCase()) return true;
      if (parsed.openPlayPhase?.toLowerCase() === phaseName.toLowerCase()) return true;
      if (phaseName === STANDARDS_PHASE && parsed.includeStandards) return true;
      return value.toLowerCase() === phaseName.toLowerCase();
    }
  };

  const handleToggleItem = (itemIdentifier: string) => {
    if (multiple) {
      const exists = isItemSelected(itemIdentifier);
      const next = exists
        ? currentValues.filter((v) => v.toLowerCase() !== itemIdentifier.toLowerCase())
        : [...currentValues, itemIdentifier];
      onValuesChange?.(next);
      onChange?.(formatItemsToCanonicalString(next));
    } else {
      onChange?.(itemIdentifier);
      setIsOpen(false);
      setSearchQuery("");
    }
  };

  const handleToggleMainPhase = (phaseName: string) => {
    if (multiple) {
      const isSelected = isMainPhaseSelected(phaseName);
      let next: string[];
      if (isSelected) {
        // Remove this main phase and all its subphases
        next = currentValues.filter((v) => {
          const info = resolvePhaseInfo(v);
          return info?.phaseName !== phaseName && v.toLowerCase() !== phaseName.toLowerCase();
        });
      } else {
        // Add whole phase
        next = [...currentValues, phaseName];
      }
      onValuesChange?.(next);
      onChange?.(formatItemsToCanonicalString(next));
    } else {
      onChange?.(phaseName);
      setIsOpen(false);
      setSearchQuery("");
    }
  };

  const handleSelectAllSubphasesInPhase = (phaseName: string) => {
    const cfg = GAME_PHASES_DATA[phaseName];
    if (!cfg) return;

    const subIdentifiers = cfg.subPhases.map((s) => `${phaseName}: ${s}`);
    if (multiple) {
      const allSelected = subIdentifiers.every((id) => isItemSelected(id));
      let next: string[];
      if (allSelected) {
        // Deselect all subphases of this phase
        next = currentValues.filter((v) => !subIdentifiers.some((id) => id.toLowerCase() === v.toLowerCase()));
      } else {
        // Select all subphases of this phase
        const toAdd = subIdentifiers.filter((id) => !isItemSelected(id));
        next = [...currentValues, ...toAdd];
      }
      onValuesChange?.(next);
      onChange?.(formatItemsToCanonicalString(next));
    } else {
      // Single mode: format all subphases
      const formatted = `${phaseName}: ${cfg.subPhases.join(", ")}`;
      onChange?.(formatted);
      setIsOpen(false);
    }
  };

  const handleRemove = (itemToRemove: string) => {
    const next = currentValues.filter((v) => v !== itemToRemove);
    onValuesChange?.(next);
    onChange?.(formatItemsToCanonicalString(next));
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (multiple) {
      onValuesChange?.([]);
      onChange?.("");
    } else {
      onChange?.("");
    }
  };

  const handleAddCustom = (customText: string) => {
    const trimmed = customText.trim();
    if (!trimmed) return;
    if (multiple) {
      if (!currentValues.includes(trimmed)) {
        const next = [...currentValues, trimmed];
        onValuesChange?.(next);
        onChange?.(next.join(", "));
      }
    } else {
      onChange?.(trimmed);
      setIsOpen(false);
      setSearchQuery("");
    }
  };

  // Filter phase groups based on activeTab and searchQuery
  const filteredPhaseEntries = Object.entries(GAME_PHASES_DATA).map(([phaseName, cfg]) => {
    if (activeTab !== "all" && activeTab !== phaseName) {
      return { phaseName, cfg, subPhases: [] };
    }

    const q = searchQuery.toLowerCase().trim();
    if (!q) {
      return { phaseName, cfg, subPhases: cfg.subPhases };
    }

    const phaseMatches = phaseName.toLowerCase().includes(q) || cfg.shortLabel.toLowerCase().includes(q);
    const filteredSubs = cfg.subPhases.filter((s) => s.toLowerCase().includes(q) || phaseMatches);

    return {
      phaseName,
      cfg,
      subPhases: phaseMatches ? cfg.subPhases : filteredSubs,
    };
  }).filter((entry) => entry.subPhases.length > 0 || entry.phaseName.toLowerCase().includes(searchQuery.toLowerCase().trim()));

  // Trigger button styling
  const isTableInline = variant === "table-inline";
  const isCompact = variant === "compact";

  // Formatted preview for single mode
  const singlePhaseInfo = !multiple && value ? resolvePhaseInfo(value) : null;

  return (
    <div ref={containerRef} className={`relative ${isTableInline ? "w-full" : "w-full"}`}>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`w-full text-left transition-all flex items-center justify-between gap-1.5 cursor-pointer select-none ${
          isTableInline
            ? "min-h-[32px] h-auto px-2.5 py-1 text-2xs font-semibold bg-white border border-slate-200 hover:border-slate-300 rounded-lg shadow-2xs focus:ring-1 focus:ring-emerald-500"
            : isCompact
            ? "min-h-[34px] h-auto px-2.5 py-1 text-xs font-semibold bg-white border border-slate-200 hover:border-slate-300 rounded-lg shadow-2xs focus:ring-1 focus:ring-emerald-500"
            : "min-h-[38px] h-auto px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 hover:border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500"
        } ${disabled ? "opacity-50 cursor-not-allowed bg-slate-50" : ""} ${className}`}
        title={!multiple ? value || placeholder : undefined}
      >
        {multiple && currentValues.length > 0 ? (
          <div className="flex flex-wrap gap-1 items-center flex-1 py-0.5 min-w-0">
            {isTableInline && currentValues.length > 2 ? (
              <>
                {currentValues.slice(0, 2).map((val) => {
                  const info = resolvePhaseInfo(val);
                  const label = info?.subPhase || val.replace(/^.*:\s*/, "");
                  const phaseBadge = info?.config?.color?.badgePill || "bg-emerald-100 text-emerald-900 border-emerald-300";
                  const phaseIcon = info?.config?.icon || "⚽";

                  return (
                    <span
                      key={val}
                      className={`inline-flex items-center gap-1 text-2xs font-bold px-1.5 py-0.5 rounded-lg border max-w-[105px] truncate ${phaseBadge}`}
                      title={val}
                    >
                      <span className="shrink-0">{phaseIcon}</span>
                      <span className="truncate">{label}</span>
                    </span>
                  );
                })}
                <span className="text-2xs font-bold px-1.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                  +{currentValues.length - 2}
                </span>
              </>
            ) : (
              currentValues.map((val) => {
                const info = resolvePhaseInfo(val);
                const label = info?.subPhase || val.replace(/^.*:\s*/, "");
                const phaseBadge = info?.config?.color?.badgePill || "bg-emerald-100 text-emerald-900 border-emerald-300";
                const phaseIcon = info?.config?.icon || "⚽";

                return (
                  <span
                    key={val}
                    className={`inline-flex items-center gap-1 ${
                      isTableInline ? "text-2xs px-1.5 py-0.5" : "text-2xs px-2 py-0.5"
                    } font-bold rounded-lg border max-w-full leading-snug whitespace-normal break-words ${phaseBadge}`}
                  >
                    <span className="opacity-90 text-2xs shrink-0">{phaseIcon}</span>
                    {info?.config && (
                      <span className="opacity-80 font-black text-2xs shrink-0">
                        {info.config.shortLabel}:
                      </span>
                    )}
                    <span className="break-words leading-tight">{label}</span>
                    {!disabled && (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemove(val);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.stopPropagation();
                            handleRemove(val);
                          }
                        }}
                        className="text-slate-600 hover:text-rose-600 rounded-lg p-0.5 transition-colors cursor-pointer shrink-0 ml-0.5"
                        title={`„${val}“ entfernen`}
                      >
                        <X className="w-3 h-3" />
                      </span>
                    )}
                  </span>
                );
              })
            )}
          </div>
        ) : (
          <div className="flex items-start sm:items-center gap-1.5 min-w-0 flex-1 py-0.5">
            {!multiple && singlePhaseInfo && (
              <span
                className={`shrink-0 text-2xs px-1.5 py-0.5 rounded-lg font-black border leading-none self-start mt-0.5 sm:mt-0 ${
                  singlePhaseInfo.config.color.badgePill
                }`}
              >
                {singlePhaseInfo.config.icon} {singlePhaseInfo.config.shortLabel}
              </span>
            )}
            <span
              className={`whitespace-normal break-words leading-snug text-left ${
                (multiple ? currentValues.length > 0 : value) ? "text-slate-900 font-bold" : "text-slate-500 font-normal"
              }`}
            >
              {!multiple && value ? value : (
                <>
                  <span className="print:hidden">{placeholder}</span>
                  <span className="hidden print:inline">–</span>
                </>
              )}
            </span>
          </div>
        )}

        <div className="flex items-center gap-1 shrink-0 ml-1 self-center print:hidden">
          {(multiple ? currentValues.length > 0 : !!value) && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              className="text-slate-500 hover:text-rose-500 p-0.5 rounded-lg hover:bg-slate-100 transition-colors"
              title="Auswahl löschen"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
              isOpen ? "rotate-180 text-emerald-700" : ""
            }`}
          />
        </div>
      </button>

      {/* Floating Popover Portal */}
      {isOpen &&
        createPortal(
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
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Header / Tabs */}
            <div className="p-2.5 bg-slate-900 text-white flex flex-col gap-2 shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm">⚽</span>
                  <span className="text-xs font-semibold">
                    Spielphase & Unterphasen
                  </span>
                  {multiple && currentValues.length > 0 && (
                    <span className="text-2xs bg-emerald-500/30 text-emerald-300 font-extrabold px-1.5 py-0.5 rounded-full border border-emerald-400/40">
                      {currentValues.length} gewählt
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {((multiple && currentValues.length > 0) || (!multiple && Boolean(value))) && (
                    <button
                      type="button"
                      onClick={handleClear}
                      className="text-2xs text-rose-300 hover:text-white underline font-semibold cursor-pointer"
                      title="Alle ausgewählten Phasen abwählen"
                    >
                      Alle abwählen
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="text-white/60 hover:text-white text-xs font-bold p-1 rounded-lg hover:bg-white/10 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* 5 Spielphasen Filter Tabs */}
              <div className="grid grid-cols-6 gap-1 bg-slate-800/80 p-1 rounded-xl text-2xs font-bold">
                <button
                  type="button"
                  onClick={() => setActiveTab("all")}
                  className={`py-1 px-1 rounded-lg transition-colors text-center truncate ${
                    activeTab === "all"
                      ? "bg-emerald-700 text-white shadow-2xs font-extrabold"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Alle (5)
                </button>
                {Object.entries(GAME_PHASES_DATA).map(([phaseName, cfg]) => (
                  <button
                    key={phaseName}
                    type="button"
                    onClick={() => setActiveTab(phaseName)}
                    className={`py-1 px-1 rounded-lg transition-colors text-center truncate flex items-center justify-center gap-1 ${
                      activeTab === phaseName
                        ? "bg-emerald-700 text-white shadow-2xs font-extrabold"
                        : "text-slate-300 hover:text-white"
                    }`}
                    title={phaseName}
                  >
                    <span>{cfg.icon}</span>
                    <span className="truncate">{cfg.shortLabel}</span>
                  </button>
                ))}
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Spielphase oder Unterphase suchen (z. B. Spielaufbau, Pressing, Red Zone)..."
                  className="w-full bg-slate-800 text-white placeholder:text-slate-400 text-xs rounded-lg pl-8 pr-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-400 font-medium"
                  autoFocus
                />
              </div>
            </div>

            {/* List Content */}
            <div className="p-2 space-y-3 overflow-y-auto flex-1 scrollbar-thin">
              {filteredPhaseEntries.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 space-y-2">
                  <p>Keine Spielphase oder Unterphase gefunden für „{searchQuery}“.</p>
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        handleAddCustom(searchQuery.trim());
                        setSearchQuery("");
                      }}
                      className="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-bold hover:bg-emerald-100 cursor-pointer"
                    >
                      „{searchQuery.trim()}“ als eigene Spielphase übernehmen
                    </button>
                  )}
                </div>
              ) : (
                filteredPhaseEntries.map(({ phaseName, cfg, subPhases }) => {
                  const isMainSelected = isMainPhaseSelected(phaseName);
                  const subIdentifiers = cfg.subPhases.map((s) => `${phaseName}: ${s}`);
                  const allSubsSelected = subIdentifiers.length > 0 && subIdentifiers.every((id) => isItemSelected(id));

                  return (
                    <div key={phaseName} className="space-y-1.5">
                      {/* Phase Header with Quick Actions */}
                      <div
                        className={`flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${cfg.color.badge}`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm shrink-0">{cfg.icon}</span>
                          <span className="truncate">{phaseName}</span>
                          <span className="text-2xs opacity-75 font-normal ml-1">
                            ({cfg.subPhases.length} Unterphasen)
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 text-2xs font-bold">
                          <button
                            type="button"
                            onClick={() => handleToggleMainPhase(phaseName)}
                            className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer border ${
                              isMainSelected
                                ? "bg-slate-900 text-white border-slate-900 shadow-2xs font-extrabold"
                                : "bg-white/80 hover:bg-white text-slate-700 border-slate-300/80"
                            }`}
                            title={`Ganze Phase „${phaseName}“ auswählen`}
                          >
                            Ganze Phase
                          </button>

                          {multiple && (
                            <button
                              type="button"
                              onClick={() => handleSelectAllSubphasesInPhase(phaseName)}
                              className="px-2 py-0.5 rounded-lg bg-white/70 hover:bg-white text-slate-600 hover:text-slate-900 border border-slate-300/70 transition-all cursor-pointer"
                              title={allSubsSelected ? "Alle Unterphasen abwählen" : "Alle Unterphasen auswählen"}
                            >
                              {allSubsSelected ? "Alle abwählen" : "Alle Unterphasen"}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Subphases Grid / List */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pl-1">
                        {subPhases.map((sub) => {
                          const itemIdentifier = `${phaseName}: ${sub}`;
                          const isSelected = isItemSelected(itemIdentifier) || isItemSelected(sub);

                          return (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => handleToggleItem(itemIdentifier)}
                              className={`w-full text-left p-2 rounded-xl transition-all flex items-center justify-between gap-2 group cursor-pointer border ${
                                isSelected
                                  ? `${cfg.color.activeBg} ${cfg.color.border} ${cfg.color.text} shadow-2xs font-bold`
                                  : "bg-white border-transparent hover:border-slate-200 hover:bg-slate-50 text-slate-800"
                              }`}
                            >
                              <div className="space-y-0.5 flex-1 min-w-0">
                                <span className="font-bold text-xs text-slate-900 group-hover:text-emerald-700 transition-colors block truncate">
                                  {sub}
                                </span>
                              </div>

                              <div
                                className={`w-4 h-4 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? `${cfg.color.bg} border-transparent text-white`
                                    : "border-slate-300 bg-white"
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Custom Input Option in Footer */}
            <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex flex-col gap-2 shrink-0">
              {showCustomInput ? (
                <div className="flex items-center gap-1.5 w-full">
                  <input
                    type="text"
                    value={customInputValue}
                    onChange={(e) => setCustomInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (customInputValue.trim()) {
                          handleAddCustom(customInputValue.trim());
                          setCustomInputValue("");
                          setShowCustomInput(false);
                        }
                      } else if (e.key === "Escape") {
                        setShowCustomInput(false);
                        setCustomInputValue("");
                      }
                    }}
                    placeholder="z.B. Konterabsicherung, Tiefenstaffelung..."
                    className="flex-1 px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium text-slate-800"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (customInputValue.trim()) {
                        handleAddCustom(customInputValue.trim());
                        setCustomInputValue("");
                        setShowCustomInput(false);
                      }
                    }}
                    className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-2xs transition-colors cursor-pointer shrink-0"
                  >
                    + Hinzufügen
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCustomInput(false);
                      setCustomInputValue("");
                    }}
                    className="px-2 py-1 text-slate-500 hover:text-slate-600 text-xs font-semibold cursor-pointer"
                  >
                    Abbrechen
                  </button>
                </div>
              ) : null}

              <div className="flex items-center justify-between text-xs text-slate-600 gap-2">
                <div className="flex items-center gap-2">
                  {!showCustomInput && (
                    <button
                      type="button"
                      onClick={() => setShowCustomInput(true)}
                      className="text-2xs font-bold text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
                    >
                      + Eigene Unterphase eingeben
                    </button>
                  )}
                </div>
                {multiple ? (
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="px-3 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Fertig ({currentValues.length})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    Fertig
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

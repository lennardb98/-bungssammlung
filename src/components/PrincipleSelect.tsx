import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { useBackToClose } from "../lib/backToClose";
import { 
  TACTICAL_PRINCIPLES_DATA, 
  ALL_PRINCIPLES_FLAT, 
  getPrincipleGroup,
  GamePhasePrincipleGroup,
  PrincipleItem
} from "../lib/principles";
import { ChevronDown, Check, X, Search, Sparkles } from "lucide-react";

interface PrincipleSelectProps {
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

export const PrincipleSelect: React.FC<PrincipleSelectProps> = ({
  value = "",
  onChange,
  multiple = false,
  values,
  selectedValues,
  onValuesChange,
  placeholder = "Taktisches Prinzip auswählen...",
  className = "",
  variant = "default",
  id,
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  useBackToClose(isOpen, () => setIsOpen(false));
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<string>("all");
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customPrincipleText, setCustomPrincipleText] = useState("");
  
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Derive active values in multiple mode
  const currentValues: string[] = multiple
    ? (
        selectedValues ??
        values ??
        (value && value !== "all"
          ? (value.includes(",")
              ? value.split(",").map((s) => s.trim()).filter(Boolean)
              : [value.trim()])
          : [])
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

  const matchedGroup = !multiple && value ? getPrincipleGroup(value) : undefined;

  // Viewport calculation function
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

  useEffect(() => {
    if (!isOpen) {
      setIsAddingCustom(false);
      setCustomPrincipleText("");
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
        if (isAddingCustom) {
          setIsAddingCustom(false);
          setCustomPrincipleText("");
        } else {
          setIsOpen(false);
        }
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
  }, [isOpen, isAddingCustom]);

  const handleSelect = (fullText: string) => {
    if (multiple) {
      const exists = currentValues.includes(fullText);
      const next = exists
        ? currentValues.filter((v) => v !== fullText)
        : [...currentValues, fullText];
      onValuesChange?.(next);
      onChange?.(next.join(", "));
    } else {
      onChange?.(fullText);
      setIsOpen(false);
      setSearchQuery("");
    }
  };

  const handleRemove = (itemToRemove: string) => {
    const next = currentValues.filter((v) => v !== itemToRemove);
    onValuesChange?.(next);
    onChange?.(next.join(", "));
  };

  const handleToggleAllInGroup = (groupItems: PrincipleItem[]) => {
    if (!multiple) {
      if (groupItems.length > 0) {
        handleSelect(groupItems[0].fullText);
      }
      return;
    }
    const fullTexts = groupItems.map((p) => p.fullText);
    const allSelected = fullTexts.length > 0 && fullTexts.every((t) => currentValues.includes(t));
    let next: string[];
    if (allSelected) {
      next = currentValues.filter((v) => !fullTexts.includes(v));
    } else {
      const toAdd = fullTexts.filter((t) => !currentValues.includes(t));
      next = [...currentValues, ...toAdd];
    }
    onValuesChange?.(next);
    onChange?.(next.join(", "));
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

  // Filter items
  const filteredGroups = TACTICAL_PRINCIPLES_DATA.map((group) => {
    if (activeTab !== "all" && group.phase !== activeTab) {
      return { ...group, principles: [] };
    }
    const q = searchQuery.toLowerCase().trim();
    if (!q) return group;

    const filtered = group.principles.filter((p) =>
      p.fullText.toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q) ||
      (p.description && p.description.toLowerCase().includes(q)) ||
      (p.subCategory && p.subCategory.toLowerCase().includes(q)) ||
      group.phase.toLowerCase().includes(q)
    );
    return { ...group, principles: filtered };
  }).filter((g) => g.principles.length > 0);

  // Trigger button styling
  const isTableInline = variant === "table-inline";
  const isCompact = variant === "compact";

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
            ? "min-h-[32px] h-auto px-2.5 py-1 text-2xs font-semibold bg-white border border-slate-200 hover:border-slate-300 rounded-lg shadow-2xs focus:ring-1 focus:ring-blue-500"
            : isCompact
            ? "min-h-[34px] h-auto px-2.5 py-1 text-xs font-semibold bg-white border border-slate-200 hover:border-slate-300 rounded-lg shadow-2xs focus:ring-1 focus:ring-blue-500"
            : "min-h-[38px] h-auto px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 hover:border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-blue-500"
        } ${disabled ? "opacity-50 cursor-not-allowed bg-slate-50" : ""} ${className}`}
        title={!multiple ? (value || placeholder) : undefined}
      >
        {multiple && currentValues.length > 0 ? (
          <div className="flex flex-wrap gap-1 items-center flex-1 py-0.5 min-w-0">
            {currentValues.map((val) => {
              const grp = getPrincipleGroup(val);
              return (
                <span
                  key={val}
                  className={`inline-flex items-center gap-1 font-bold rounded-lg border max-w-full leading-snug whitespace-normal break-words ${
                    isTableInline ? "text-2xs px-1.5 py-0.5" : "text-2xs px-2 py-0.5"
                  } ${
                    grp ? grp.badgeColor : "bg-slate-100 text-slate-800 border-slate-200"
                  }`}
                >
                  {grp && (
                    <span className="opacity-80 font-black text-2xs shrink-0">{grp.shortPhase}</span>
                  )}
                  <span className="break-words leading-tight">{val}</span>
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
                      className="text-slate-500 hover:text-rose-600 rounded-lg p-0.5 transition-colors cursor-pointer shrink-0 ml-0.5 print:hidden"
                      title={`„${val}“ entfernen`}
                    >
                      <X className={`${isTableInline ? "w-2.5 h-2.5" : "w-3 h-3"}`} />
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        ) : (
          <div className="flex items-start sm:items-center gap-1.5 min-w-0 flex-1 py-0.5">
            {!multiple && matchedGroup && (
              <span
                className={`shrink-0 text-2xs px-1.5 py-0.5 rounded-lg font-black border leading-none self-start mt-0.5 sm:mt-0 ${matchedGroup.badgeColor}`}
              >
                {matchedGroup.shortPhase}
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
              isOpen ? "rotate-180 text-blue-600" : ""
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
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-xs font-semibold">
                    Taktische Prinzipien
                  </span>
                  {multiple && currentValues.length > 0 && (
                    <span className="text-2xs bg-blue-500/30 text-blue-300 font-extrabold px-1.5 py-0.5 rounded-full border border-blue-400/40">
                      {currentValues.length} gewählt
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {multiple && currentValues.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClear}
                      className="text-2xs text-rose-300 hover:text-white underline font-semibold cursor-pointer"
                      title="Alle ausgewählten Prinzipien abwählen"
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

              {/* 4 Spielphasen Filter Tabs */}
              <div className="grid grid-cols-5 gap-1 bg-slate-800/80 p-1 rounded-xl text-2xs font-bold">
                <button
                  type="button"
                  onClick={() => setActiveTab("all")}
                  className={`py-1 px-1 rounded-lg transition-colors text-center truncate ${
                    activeTab === "all"
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Alle (4)
                </button>
                {TACTICAL_PRINCIPLES_DATA.map((g) => (
                  <button
                    key={g.phase}
                    type="button"
                    onClick={() => setActiveTab(g.phase)}
                    className={`py-1 px-1 rounded-lg transition-colors text-center truncate flex items-center justify-center gap-1 ${
                      activeTab === g.phase
                        ? "bg-blue-600 text-white shadow-2xs font-extrabold"
                        : "text-slate-300 hover:text-white"
                    }`}
                    title={g.phase}
                  >
                    <span>{g.icon}</span>
                    <span className="truncate">{g.shortPhase}</span>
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
                  placeholder="Prinzip suchen (z.B. Linie brechen, Gierig, 2vs1)..."
                  className="w-full bg-slate-800 text-white placeholder:text-slate-400 text-xs rounded-lg pl-8 pr-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400 font-medium"
                  autoFocus
                />
              </div>
            </div>

            {/* List Content */}
            <div className="p-2 space-y-3 overflow-y-auto flex-1 scrollbar-thin">
              {filteredGroups.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 space-y-2">
                  <p>Kein Prinzip gefunden für „{searchQuery}“.</p>
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        handleAddCustom(searchQuery.trim());
                        setSearchQuery("");
                      }}
                      className="px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold hover:bg-blue-100 cursor-pointer"
                    >
                      „{searchQuery.trim()}“ als eigenes Prinzip übernehmen
                    </button>
                  )}
                </div>
              ) : (
                filteredGroups.map((group) => (
                  <div key={group.phase} className="space-y-1.5">
                    {/* Category Header */}
                    <div
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${group.bgColor} ${group.textColor} ${group.borderColor}`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm shrink-0">{group.icon}</span>
                        <span className="truncate">{group.phase}</span>
                        <span className="text-2xs opacity-75 font-normal ml-1">
                          ({group.principles.length} Prinzipien)
                        </span>
                      </div>

                      {multiple && (
                        <div className="flex items-center gap-1.5 shrink-0 text-2xs font-bold">
                          {(() => {
                            const fullTexts = group.principles.map((p) => p.fullText);
                            const allSelected = fullTexts.length > 0 && fullTexts.every((t) => currentValues.includes(t));
                            return (
                              <button
                                type="button"
                                onClick={() => handleToggleAllInGroup(group.principles)}
                                className="px-2 py-0.5 rounded-lg bg-white/80 hover:bg-white text-slate-700 hover:text-slate-900 border border-slate-300/80 transition-all cursor-pointer shadow-2xs"
                                title={allSelected ? "Alle Prinzipien dieser Phase abwählen" : "Alle Prinzipien dieser Phase auswählen"}
                              >
                                {allSelected ? "Alle abwählen" : "Alle auswählen"}
                              </button>
                            );
                          })()}
                        </div>
                      )}
                    </div>

                    {/* Principles Grid / List */}
                    <div className="grid grid-cols-1 gap-1 pl-1">
                      {group.principles.map((item) => {
                        const isSelected = multiple
                          ? currentValues.includes(item.fullText)
                          : value === item.fullText;
                        return (
                          <button
                            key={item.fullText}
                            type="button"
                            onClick={() => handleSelect(item.fullText)}
                            className={`w-full text-left p-2 rounded-xl transition-all flex items-start justify-between gap-2 group cursor-pointer border ${
                              isSelected
                                ? "bg-blue-50 border-blue-300 text-blue-950 shadow-2xs font-bold"
                                : "bg-white border-transparent hover:border-slate-200 hover:bg-slate-50 text-slate-800"
                            }`}
                          >
                            <div className="space-y-0.5 flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {item.subCategory && (
                                  <span className="text-xs font-semibold px-1.5 py-0.2 rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
                                    {item.subCategory}
                                  </span>
                                )}
                                <span className="font-black text-xs text-slate-900 group-hover:text-blue-700 transition-colors">
                                  {item.name}
                                </span>
                              </div>
                              {item.description && (
                                <p className="text-2xs text-slate-600 group-hover:text-slate-700 leading-snug">
                                  {item.description}
                                </p>
                              )}
                            </div>

                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                                <Check className="w-3 h-3" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Custom Input Option in Footer */}
            <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 shrink-0 gap-2">
              {isAddingCustom ? (
                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                  <input
                    type="text"
                    value={customPrincipleText}
                    onChange={(e) => setCustomPrincipleText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (customPrincipleText.trim()) {
                          handleAddCustom(customPrincipleText.trim());
                          setIsAddingCustom(false);
                          setCustomPrincipleText("");
                        }
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsAddingCustom(false);
                        setCustomPrincipleText("");
                      }
                    }}
                    placeholder="Eigenes taktisches Prinzip eingeben..."
                    autoFocus
                    className="flex-1 min-w-0 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    disabled={!customPrincipleText.trim()}
                    onClick={() => {
                      if (customPrincipleText.trim()) {
                        handleAddCustom(customPrincipleText.trim());
                        setIsAddingCustom(false);
                        setCustomPrincipleText("");
                      }
                    }}
                    className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-lg text-2xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    Übernehmen
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCustom(false);
                      setCustomPrincipleText("");
                    }}
                    className="px-2 py-1 text-slate-600 hover:text-slate-800 hover:bg-slate-200/70 rounded-lg text-2xs font-medium transition-colors cursor-pointer shrink-0"
                  >
                    Abbrechen
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomPrincipleText(!multiple && value && value !== "all" ? value : "");
                        setIsAddingCustom(true);
                      }}
                      className="text-2xs font-bold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer"
                    >
                      + Eigenes Prinzip eingeben
                    </button>
                  </div>
                  {multiple ? (
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Fertig ({currentValues.length})</span>
                    </button>
                  ) : (
                    <span className="text-2xs">
                      {TACTICAL_PRINCIPLES_DATA.reduce((acc, g) => acc + g.principles.length, 0)} Prinzipien
                    </span>
                  )}
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

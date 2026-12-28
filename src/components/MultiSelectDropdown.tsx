import React, { useState, useEffect, useRef } from "react";
import { ChevronDown, Check } from "lucide-react";

export interface MultiSelectDropdownProps {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  /** Liste im Seitenfluss öffnen statt darüber, z. B. in Tabellen, die sie sonst abschneiden */
  inline?: boolean;
}

export function MultiSelectDropdown({
  label,
  options,
  selected,
  onChange,
  placeholder = "Auswählen...",
  inline = false
}: MultiSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleOption = (val: string) => {
    const isAlreadySelected = selected.includes(val);
    const updated = isAlreadySelected
      ? selected.filter((x) => x !== val)
      : [...selected, val];
    onChange(updated);
  };

  const handleSelectAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(options.map((o) => o.value));
  };

  const handleClearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([]);
  };

  return (
    <div className="relative inline-block w-full text-left" ref={containerRef}>
      <div>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all cursor-pointer"
        >
          <span className="truncate">
            {selected.length === 0
              ? placeholder
              : selected.length === options.length
              ? "Alle"
              : `${selected.length} ausg.`}
          </span>
          <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-500" />
        </button>
      </div>

      {isOpen && (
        <div className={`${inline ? "w-full" : "absolute left-0 top-10 z-50 w-56 shadow-lg"} mt-1 max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 ring-1 ring-black ring-opacity-5`}>
          <div className="flex items-center justify-between border-b border-slate-100 p-1.5 mb-1 text-xs text-slate-500 font-bold">
            <span className="truncate max-w-[120px]">{label}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-emerald-700 hover:text-emerald-700 font-extrabold cursor-pointer hover:underline"
              >
                Alle
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="text-slate-600 hover:text-slate-600 font-extrabold cursor-pointer hover:underline"
              >
                Keine
              </button>
            </div>
          </div>
          <div className="space-y-0.5">
            {options.map((option) => {
              const isSelected = selected.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => toggleOption(option.value)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-all text-left font-medium cursor-pointer"
                >
                  <span className="truncate pr-2">{option.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-emerald-700 shrink-0" />}
                </button>
              );
            })}
            {options.length === 0 && (
              <div className="px-2 py-3 text-center text-xs text-slate-500 italic">
                Keine Optionen
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

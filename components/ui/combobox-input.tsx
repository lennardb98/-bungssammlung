import React, { useState, useRef, useEffect } from 'react';
import { AutoResizeInput } from './auto-resize-input';
import { cn } from "@/lib/utils";

interface ComboboxInputProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  options: string[];
  value: string;
  onValueChange: (value: string) => void;
  preventEnterNewlines?: boolean;
}

export function ComboboxInput({ options, value, onValueChange, className, preventEnterNewlines = true, ...props }: ComboboxInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredOptions = options.filter(
    option => option.toLowerCase().includes((value || '').toLowerCase()) && option !== value
  );

  return (
    <div className="relative w-full" ref={wrapperRef}>
      <AutoResizeInput
        {...props}
        value={value}
        onChange={(e) => {
          onValueChange(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        preventEnterNewlines={preventEnterNewlines}
        className={cn(
          "min-h-[34px] w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 md:text-sm",
          className
        )}
      />
      {isOpen && filteredOptions.length > 0 && (
        <div className="absolute z-50 w-full max-w-[calc(100vw-24px)] mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-auto">
          {filteredOptions.map((option, index) => (
            <div
              key={index}
              className="px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 text-slate-900 whitespace-normal break-words leading-snug border-b border-slate-50 last:border-0"
              onClick={() => {
                onValueChange(option);
                setIsOpen(false);
              }}
            >
              {option}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


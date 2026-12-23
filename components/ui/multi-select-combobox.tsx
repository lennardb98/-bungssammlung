import React, { useState, useRef, useEffect } from 'react';
import { Input } from './input';
import { Badge } from './badge';
import { X } from 'lucide-react';

interface MultiSelectComboboxProps {
  options: string[];
  selectedValues: string[];
  onValuesChange: (values: string[]) => void;
  placeholder?: string;
}

export function MultiSelectCombobox({ options, selectedValues, onValuesChange, placeholder }: MultiSelectComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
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
    option => 
      option.toLowerCase().includes(inputValue.toLowerCase()) && 
      !selectedValues.includes(option)
  );

  const addValue = (val: string) => {
    if (val && !selectedValues.includes(val)) {
      onValuesChange([...selectedValues, val]);
    }
    setInputValue('');
    setIsOpen(false);
  };

  const removeValue = (val: string) => {
    onValuesChange(selectedValues.filter(v => v !== val));
  };

  return (
    <div className="space-y-2" ref={wrapperRef}>
      <div className="flex flex-wrap gap-1.5 min-h-[40px] p-1.5 bg-white border border-slate-200 rounded-lg focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-500 transition-all">
        {selectedValues.map((val, i) => (
          <Badge key={i} variant="secondary" className="flex items-center gap-1 pl-2 pr-1 py-0.5 bg-slate-100 text-slate-700 border-slate-200">
            {val}
            <button 
              onClick={() => removeValue(val)}
              className="hover:bg-slate-200 rounded-full p-0.5 transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </Badge>
        ))}
        <input
          className="flex-1 bg-transparent border-none outline-none text-sm min-w-[120px] px-1"
          placeholder={selectedValues.length === 0 ? placeholder : ""}
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && inputValue) {
              e.preventDefault();
              addValue(inputValue);
            }
          }}
        />
      </div>
      {isOpen && (filteredOptions.length > 0 || inputValue) && (
        <div className="relative">
          <div className="absolute z-50 w-full max-w-[calc(100vw-24px)] mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-auto">
            {filteredOptions.map((option, index) => (
              <div
                key={index}
                className="px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 text-slate-900"
                onClick={() => addValue(option)}
              >
                {option}
              </div>
            ))}
            {inputValue && !options.includes(inputValue) && (
              <div
                className="px-3 py-2 text-sm cursor-pointer hover:bg-emerald-50 text-emerald-700 font-medium border-t border-slate-100"
                onClick={() => addValue(inputValue)}
              >
                Neu hinzufügen: "{inputValue}"
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

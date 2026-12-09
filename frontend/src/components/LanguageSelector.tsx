import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { SUPPORTED_LANGUAGES, UPCOMING_LANGUAGES } from '../utils/formatters';

interface LanguageSelectorProps {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  value,
  onChange,
  disabled = false,
  id,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selected =
    SUPPORTED_LANGUAGES.find((l) => l.code === value) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex items-center justify-between gap-2.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] hover:border-[#78845A] focus:outline-none focus:border-[#78845A] disabled:opacity-50 min-w-[170px] transition-colors"
      >
        <span className="inline-flex items-center gap-2 truncate">
          <span className="w-2 h-2 rounded-full bg-[#78845A] shrink-0" />
          <span className="truncate">{selected.label}</span>
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Language options"
          className="absolute right-0 mt-1.5 w-64 max-h-80 overflow-y-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-card z-50 py-1.5 text-xs"
        >
          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Active Languages
          </div>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isSelected = lang.code === selected.code;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(lang.code);
                  setOpen(false);
                }}
                className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                  isSelected
                    ? 'bg-[#E7E4D8] text-[#24291E] dark:bg-[#2E3526] dark:text-[#ECE8DC] font-medium'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <span className="w-2 h-2 rounded-full bg-[#78845A] shrink-0" />
                  <span className="truncate">{lang.label}</span>
                </span>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#78845A] shrink-0" />}
              </button>
            );
          })}

          <div className="my-1.5 border-t border-[var(--border-color)]" />
          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Upcoming Roadmap
          </div>
          {UPCOMING_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              disabled
              aria-disabled="true"
              title="Language support coming in a future update."
              className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-[var(--text-secondary)] opacity-75 cursor-not-allowed"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <span className="w-2 h-2 rounded-full bg-[#D34B43] shrink-0" />
                <span className="truncate">{lang.label}</span>
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--bg-card)] text-[var(--text-secondary)] shrink-0">
                Coming Soon
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

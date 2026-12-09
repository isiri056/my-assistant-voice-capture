import React from 'react';

interface AudioWaveformProps {
  levels: number[];
  isActive: boolean;
}

export const AudioWaveform: React.FC<AudioWaveformProps> = ({ levels, isActive }) => {
  return (
    <div
      className="flex items-center justify-center gap-1.5 h-16 px-4"
      aria-label="Live audio waveform"
    >
      {levels.map((level, idx) => {
        const heightPct = Math.round(level * 100);
        return (
          <div
            key={idx}
            style={{ height: `${heightPct}%` }}
            className={`w-1.5 rounded-full transition-all duration-75 ${
              isActive
                ? 'bg-[#78845A]'
                : 'bg-[#A4AD8A]/40'
            }`}
          />
        );
      })}
    </div>
  );
};

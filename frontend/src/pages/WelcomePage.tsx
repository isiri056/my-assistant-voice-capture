import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Mic } from 'lucide-react';
import { VoxoraLogo } from '../components/VoxoraLogo';
import { OrbState, VoiceOrb } from '../components/VoiceOrb';

const ORB_STATES: { id: OrbState; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'listening', label: 'Listening' },
  { id: 'processing', label: 'Processing' },
  { id: 'responding', label: 'Responding' },
];

export const WelcomePage: React.FC = () => {
  const navigate = useNavigate();
  const [orbState, setOrbState] = useState<OrbState>('idle');

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#060A08] text-[#F2EEE4] relative overflow-hidden">
      {/* Subtle ambient background gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(16,185,129,0.12),transparent_58%)]"
      />

      {/* Top Section */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <VoxoraLogo size={32} />
          <div>
            <span className="block text-sm font-semibold tracking-tight text-white leading-none">
              My Assistant
            </span>
            <span className="block text-[11px] text-[#A4AD8A] mt-0.5">
              Your Personal Voice Capture Studio
            </span>
          </div>
        </div>

        <nav className="flex items-center gap-4 text-xs">
          <Link
            to="/overview"
            className="text-[#D9D0BD] hover:text-white transition-colors hidden sm:inline"
          >
            Dashboard
          </Link>
          <Link
            to="/history"
            className="text-[#D9D0BD] hover:text-white transition-colors hidden sm:inline"
          >
            History
          </Link>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[#A4AD8A]">
            <Mic className="w-3 h-3 text-[#78845A]" />
            Mic Standby
          </span>
        </nav>
      </header>

      {/* Center Section */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center py-6">
        <VoiceOrb state={orbState} size={270} />

        {/* Interactive Orb State Preview */}
        <div className="mt-2 mb-6 inline-flex items-center gap-1 p-1 rounded-full bg-white/5 border border-white/10">
          {ORB_STATES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setOrbState(s.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
                orbState === s.id
                  ? 'bg-[#78845A] text-white'
                  : 'text-[#A4AD8A] hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <h1 className="text-3xl sm:text-5xl font-sans font-semibold tracking-tight bg-gradient-to-b from-white via-[#ecfdf5] to-[#86efac] bg-clip-text text-transparent max-w-2xl">
          Your Voice. Your Assistant.
        </h1>

        <p className="mt-3 text-sm sm:text-base text-[#D9D0BD] max-w-md">
          Speak naturally. Let your assistant capture every word.
        </p>

        <div className="mt-7 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/live')}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#78845A] hover:bg-[#8A9768] text-white text-sm font-medium shadow-card transition-all hover:scale-[1.02] focus:outline-none focus:ring-4 focus:ring-[#78845A]/40"
          >
            Get Started
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="text-xs tracking-wide text-[#A4AD8A]">
            English • ಕನ್ನಡ • हिंदी
          </p>
        </div>
      </main>

      {/* Bottom Section */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#A4AD8A] border-t border-white/5">
        <span>Powered by AI Speech Recognition</span>
        <span className="inline-flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#78845A]" />
          Active: English, Kannada, Hindi (Auto-Detect)
        </span>
      </footer>
    </div>
  );
};

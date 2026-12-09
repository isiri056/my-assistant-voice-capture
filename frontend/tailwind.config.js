/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        olive: {
          dark: '#24291E',
          DEFAULT: '#78845A',
          hover: '#67724C',
          sage: '#A4AD8A',
          tint: '#E7E4D8',
        },
        alabaster: '#F2EEE4',
        oat: '#D9D0BD',
        charcoal: '#29291F',
        secondary: '#77766B',
        border: '#DDD8CB',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        card: '14px',
        panel: '16px',
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(36, 41, 30, 0.04), 0 4px 12px rgba(36, 41, 30, 0.03)',
        card: '0 1px 3px rgba(36, 41, 30, 0.05), 0 8px 24px rgba(36, 41, 30, 0.04)',
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Hind Siliguri"', 'system-ui', 'sans-serif'],
        serif: ['"Noto Serif Bengali"', '"Hind Siliguri"', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        canvas: '#F7F6F2',
        obsidian: {
          DEFAULT: '#051F1A',
          soft: '#0B2E27',
          border: '#164239',
        },
        brass: {
          DEFAULT: '#C99A3B',
          light: '#E9C97B',
          dark: '#997020',
        },
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        store: {
          dark: '#0A2E20',
          primary: '#124E38',
          primaryHover: '#0E3E2D',
          accent: '#10B981',
          accentLight: '#E8F5E9',
          cream: '#F4F7F4',
          card: '#F6F7F9',
          border: '#E5E7EB',
          textMuted: '#6B7280',
          orange: '#F97316',
        },
      },
      fontFamily: {
        bangla: ['var(--font-siliguri)', 'Hind Siliguri', 'sans-serif'],
        sans: ['var(--font-inter)', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
};

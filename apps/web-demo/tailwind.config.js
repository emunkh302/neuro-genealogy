/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#050810',
        cosmos: '#0A1020',
        altan: {
          300: '#F8E3A3',
          400: '#F0CB72',
          500: '#E2B24A',
          600: '#C4922B',
        },
        tenger: {
          400: '#5AD1FA',
          500: '#25B6EE',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        display: ['"Cormorant Garamond"', '"Noto Serif"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};

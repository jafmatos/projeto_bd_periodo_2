/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#f28507',
          hover: '#d97706',
        },
        bg: {
          base: '#09090B',
          elevated: '#121214',
        },
        surface: {
          DEFAULT: '#18181B',
          hover: '#1E1E22',
        },
        border: {
          subtle: '#27272A',
        },
      },
    },
  },
  plugins: [],
};

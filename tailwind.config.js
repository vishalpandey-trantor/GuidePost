/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Source Sans 3"', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        ink: '#142033',
        navy: '#0c1730',
        accent: '#f97316',
        canvas: '#f3f5f8',
      },
    },
  },
  plugins: [],
};

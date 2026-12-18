/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Fira Code everywhere.
      fontFamily: {
        sans: ['"Fira Code Variable"', '"Fira Code"', 'ui-monospace', 'monospace'],
        mono: ['"Fira Code Variable"', '"Fira Code"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};

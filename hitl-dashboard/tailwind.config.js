/** @type {import('tailwindcss').Config} */
module.exports = {
  // Scan all Angular component templates and TypeScript files
  content: [
    './src/**/*.{html,ts}',
  ],
  // Dark mode via class strategy — aligns with Material dark theme
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Extend with brand colours if needed
        'hitl-blue': '#3b82f6',
        'hitl-safe': '#22c55e',
        'hitl-caution': '#f59e0b',
        'hitl-unsafe': '#ef4444',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
    },
  },
  plugins: [],
  // Prevent Tailwind from purging classes used dynamically via [ngClass]
  safelist: [
    { pattern: /^(bg|text|border)-(red|green|amber|blue|orange|yellow|purple|gray)-(300|400|500|600|700|800|900|950)$/ },
    { pattern: /^(bg|text)-(hitl-(blue|safe|caution|unsafe))$/ },
  ],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        background: 'var(--paper)',
        surface: 'var(--surface)',
        border: 'var(--line)',
        primaryText: 'var(--ink)',
        secondaryText: 'var(--ink-muted)',
        aiPurple: 'var(--rust)',
        groupBlue: 'var(--rust)',
        presenceGreen: 'var(--moss)',
        warning: 'var(--warning)',
        offline: 'var(--offline)',
      },
      fontFamily: {
        sans: ['Inter', '"Geist Variable"', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      boxShadow: {
        brutal: 'none',
        group: 'none',
        ai: 'none',
        panel: '0 10px 30px rgb(37 39 34 / 7%)',
      },
      transitionDuration: {
        175: '175ms',
      },
    },
  },
  plugins: [],
};

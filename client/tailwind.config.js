/**
 * Retro 8-bit design tokens: a small muted palette, pixel fonts, hard edges.
 * No border-radius and no blurred shadows anywhere — stepped borders come from
 * the .pixel-* utilities in index.css.
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    // Hard edges only: every rounded-* utility resolves to 0.
    borderRadius: { none: '0', DEFAULT: '0' },
    extend: {
      colors: {
        paper: '#e8e4cf', // page background, warm CRT off-white
        panel: '#f6f3e4', // card surface
        ink: '#2b2a3a', // outlines and text
        shade: '#b9b39a', // hard drop shadow
        moss: { DEFAULT: '#8fae5d', dark: '#5f7d3a', soft: '#d5e2b3' }, // GB-ish green, primary
        rose: { DEFAULT: '#e08a8a', soft: '#f3d3cf' }, // hunger / warnings
        sky: { DEFAULT: '#7fa6c9', soft: '#d3e1ec' }, // mood
        butter: { DEFAULT: '#e6c35c', soft: '#f3e6b8' }, // xp / highlights
        plum: { DEFAULT: '#9a84b8', soft: '#ddd3ea' },
      },
      fontFamily: {
        pixel: ['"Press Start 2P"', 'monospace'],
        body: ['VT323', '"Courier New"', 'monospace'],
      },
      keyframes: {
        blink: { '50%': { opacity: '0' } },
      },
      animation: {
        blink: 'blink 1s steps(1) infinite',
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/**/*.{html,ts}',
  ],
  theme: {
    extend: {
      colors: {
        'sabios-primary': '#0b1d3a',
        'sabios-accent':  '#f4c95d',
        'sabios-success': '#1f9d55',
        'sabios-danger':  '#dc2626',
        'sabios-muted':   '#94a3b8',
        'sabios-card':    '#ffffff',
        'sabios-bg':      '#f5f7fb',
        'sabios-deep':    '#04102a',
        'sabios-mid':     '#1a3258',
        'sabios-gold-dk': '#d6a52e',
        'sabios-silver':  '#c0c0c0',
        'sabios-bronze':  '#cd7f32',
      },
      fontFamily: {
        sans:    ['Inter', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        // Voz display de marca (marcadores, cifras, títulos hero) — Archivo
        // autoalojada; ver styles.scss (--sb-font-display / .sb-display).
        display: ['Archivo', 'Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'xs':   ['0.75rem',  { lineHeight: '1rem' }],
        'sm':   ['0.875rem', { lineHeight: '1.25rem' }],
        'base': ['1rem',     { lineHeight: '1.5rem' }],
        'lg':   ['1.125rem', { lineHeight: '1.75rem' }],
        'xl':   ['1.25rem',  { lineHeight: '1.75rem' }],
        '2xl':  ['1.5rem',   { lineHeight: '2rem' }],
        '3xl':  ['1.875rem', { lineHeight: '2.25rem' }],
        '4xl':  ['2.25rem',  { lineHeight: '2.5rem' }],
        '5xl':  ['3rem',     { lineHeight: '3.25rem' }],
        '6xl':  ['3.75rem',  { lineHeight: '1' }],
        '7xl':  ['4.5rem',   { lineHeight: '1' }],
        '8xl':  ['6rem',     { lineHeight: '1' }],
      },
      boxShadow: {
        'sabios-card': '0 2px 8px rgba(11, 29, 58, 0.05)',
        'sabios-glow': '0 0 32px rgba(244, 201, 93, 0.35)',
        'sabios-lift': '0 14px 38px rgba(11, 29, 58, 0.18)',
      },
      backgroundImage: {
        'sabios-hero':  'radial-gradient(at 30% 20%, #1a3258 0%, #0b1d3a 40%, #04102a 100%)',
        'sabios-gold':  'linear-gradient(135deg, #f4c95d, #d6a52e)',
        'sabios-glass': 'linear-gradient(135deg, rgba(255,255,255,0.10), rgba(255,255,255,0.04))',
        'sabios-shimmer': 'linear-gradient(110deg, rgba(255,255,255,0) 25%, rgba(255,255,255,0.35) 50%, rgba(255,255,255,0) 75%)',
      },
      animation: {
        // Decorative motion is disabled by default: floating emojis +
        // pulsing glows were keeping CPU/GPU busy and warming the device.
        // 'float' / 'float-slow' / 'glow' / 'pulse-slow' resolve to a
        // no-op animation. Only meaningful motion (status indicators)
        // stays — the live-pulse on the LIVE match dot + shimmer used
        // on skeleton loaders.
        'float':      'none',
        'float-slow': 'none',
        'pulse-slow': 'none',
        'glow':       'none',
        'shimmer':    'shimmer 2.4s linear infinite',
        'live-pulse': 'live-pulse 1.6s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%':     { transform: 'translateY(-8px)' },
        },
        shimmer: {
          '0%':   { 'background-position': '-200% 0' },
          '100%': { 'background-position': '200% 0' },
        },
        glow: {
          '0%,100%': { 'box-shadow': '0 0 18px rgba(244, 201, 93, 0.35)' },
          '50%':     { 'box-shadow': '0 0 36px rgba(244, 201, 93, 0.65)' },
        },
        'live-pulse': {
          '0%,100%': { transform: 'scale(1)',   opacity: '1'   },
          '50%':     { transform: 'scale(1.4)', opacity: '0.5' },
        },
      },
    },
  },
  plugins: [],
};

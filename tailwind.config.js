/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#111214', // fond principal anthracite
        surface: '#1A1C20', // cartes
        raised: '#202328', // survol / champs
        line: '#292C33', // bordures fines
        amber: '#C8955A', // accent chaleur
        moss: '#2F5D4B', // validation / constance
        'moss-soft': '#7DB39C', // texte vert lisible sur fond sombre
        ink: '#F2EFE9', // texte principal
        mute: '#94969E', // texte secondaire
        danger: '#B5584E',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          'Inter',
          '"Segoe UI"',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      keyframes: {
        fade: { from: { opacity: 0 }, to: { opacity: 1 } },
        sheet: {
          from: { opacity: 0, transform: 'translateY(16px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        sweep: {
          '0%': { transform: 'translateX(-100%)', opacity: 0.9 },
          '100%': { transform: 'translateX(200%)', opacity: 0 },
        },
        glowCard: {
          '0%': { boxShadow: '0 0 0 0 rgba(47, 93, 75, 0)' },
          '35%': { boxShadow: '0 0 0 1px rgba(125, 179, 156, 0.45), 0 0 20px rgba(47, 93, 75, 0.4)' },
          '100%': { boxShadow: '0 0 0 0 rgba(47, 93, 75, 0)' },
        },
        particle: {
          '0%': { transform: 'translate(0, 0) scale(1)', opacity: 0.95 },
          '100%': { transform: 'translate(var(--tx), var(--ty)) scale(0.2)', opacity: 0 },
        },
      },
      animation: {
        fade: 'fade 180ms ease-out',
        sheet: 'sheet 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        sweep: 'sweep 750ms ease-out forwards',
        'glow-card': 'glowCard 850ms ease-out',
        particle: 'particle 780ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
    },
  },
  plugins: [],
};

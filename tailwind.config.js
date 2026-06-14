/** @type {import('tailwindcss').Config} */
export default {
  content: ['./client/index.html', './client/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#16243a', light: '#3d4f6b', faint: '#7a89a3' },
        saffron: { DEFAULT: '#e8a020', dark: '#c4831a', tint: '#fdf3e0' },
        meat: { DEFAULT: '#b3262e', tint: '#fbeaec' },
        dairy: { DEFAULT: '#2563ae', tint: '#e7f0fb' },
        pareve: { DEFAULT: '#2c8a4b', tint: '#e8f5ec' },
      },
      fontFamily: {
        display: ['Sora', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(22,36,58,.08), 0 4px 16px rgba(22,36,58,.07)',
        cardHover: '0 4px 8px rgba(22,36,58,.10), 0 12px 28px rgba(22,36,58,.13)',
      },
    },
  },
  plugins: [],
};

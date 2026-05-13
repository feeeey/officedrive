/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'PingFang SC',
          'Microsoft YaHei',
          'sans-serif',
        ],
      },
      colors: {
        brand: {
          50:  '#eef4ff',
          100: '#dbe6ff',
          200: '#bccfff',
          300: '#8eadff',
          400: '#5b82ff',
          500: '#3d63ff',
          600: '#2a45f0',
          700: '#2236c6',
          800: '#1f309e',
          900: '#1f2e7c',
        },
      },
      boxShadow: {
        soft: '0 1px 2px 0 rgb(0 0 0 / 0.04), 0 4px 16px -6px rgb(0 0 0 / 0.08)',
        ring: '0 0 0 4px rgb(61 99 255 / 0.15)',
      },
      borderRadius: {
        xl: '0.9rem',
        '2xl': '1.1rem',
      },
    },
  },
  plugins: [],
}

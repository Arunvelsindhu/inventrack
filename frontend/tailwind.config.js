/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f2f7ff',
          100: '#e6efff',
          200: '#c2d9ff',
          300: '#94bcff',
          400: '#5f96ff',
          500: '#3672f5',
          600: '#2454d1',
          700: '#1d42a8',
          800: '#1c3782',
          900: '#1b2f66',
        },
        ink: {
          50: '#f6f7f9',
          100: '#eceef2',
          200: '#d5d9e2',
          300: '#adb5c4',
          400: '#7e88a0',
          500: '#5c6580',
          600: '#464e66',
          700: '#383e52',
          800: '#252a3a',
          900: '#151824',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(21, 24, 36, 0.04), 0 1px 6px -1px rgba(21, 24, 36, 0.06)',
      },
    },
  },
  plugins: [],
};

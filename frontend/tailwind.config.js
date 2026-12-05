/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#060B18',
          900: '#0B1224',
          850: '#0E172E',
          800: '#15203E',
          700: '#1F2D52',
        },
        violetx: {
          400: '#A78BFA',
          500: '#8B5CF6',
          600: '#7C3AED',
        },
        electric: {
          400: '#60A5FA',
          500: '#3B82F6',
          600: '#2563EB',
        },
        cyanx: {
          400: '#22D3EE',
          500: '#06B6D4',
          600: '#0891B2',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        panel: '0 8px 30px -14px rgba(2, 6, 23, 0.72)',
        elevated: '0 18px 40px -20px rgba(15, 23, 42, 0.85)',
        glow: '0 0 0 1px rgba(124, 58, 237, 0.25), 0 12px 32px -12px rgba(59, 130, 246, 0.25)',
      },
    },
  },
  plugins: [],
}

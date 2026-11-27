/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: { DEFAULT: '#f0f4ff', 50: '#ffffff', 100: '#f8fafc', 200: '#f1f5f9', 300: '#e2e8f0' },
        accent: { DEFAULT: '#6366f1', hover: '#818cf8', muted: '#4f46e5' },
        success: '#10b981',
        warning: '#f59e0b',
        danger: '#ef4444',
        muted: '#64748b',
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"Fira Code"', 'monospace'],
      },
      backdropBlur: { glass: '20px' },
      boxShadow: {
        glass: '0 8px 32px rgba(99, 102, 241, 0.08)',
        'glass-lg': '0 16px 48px rgba(99, 102, 241, 0.12)',
        'glass-hover': '0 20px 60px rgba(99, 102, 241, 0.16)',
      },
    },
  },
  plugins: [],
}

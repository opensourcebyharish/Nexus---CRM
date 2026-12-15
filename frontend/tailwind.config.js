/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        nexus: {
          navy: '#060B18',
          card: '#0D1426',
          border: '#1E293B',
          blue: '#3B82F6',
          violet: '#8B5CF6',
          cyan: '#06B6D4',
        },
      },
    },
  },
  plugins: [],
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#172554',
          blue: '#3B82F6',
          violet: '#7C3AED',
        },
        surface: {
          bg: '#F8FAFC',
          card: '#FFFFFF',
        },
        ink: {
          primary: '#0F172A',
          secondary: '#64748B',
        },
        semantic: {
          success: '#16A34A',
          warning: '#F59E0B',
          danger: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Cairo', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.03)',
        elevated: '0 10px 30px -10px rgba(23, 37, 84, 0.12), 0 4px 10px -4px rgba(15, 23, 42, 0.06)',
      },
    },
  },
  plugins: [],
};

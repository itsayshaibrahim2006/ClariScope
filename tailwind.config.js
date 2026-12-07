/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      colors: {
        navy: { 900: '#12203a', 700: '#2b3a5a', 500: '#5a6a88', 300: '#9aa6bd' },
        sky: { 50: '#f4f9ff', 100: '#e4f1fd', 200: '#c8e2f8', 400: '#7fb8ec', 600: '#2f78c4', 700: '#25629f' },
        blush: { 50: '#fff6f9', 100: '#ffe8ef', 200: '#ffd2e0', 400: '#ef8cad', 600: '#c94f78' },
      },
      boxShadow: { card: '0 1px 2px rgba(18,32,58,.04), 0 4px 16px rgba(18,32,58,.05)' },
    },
  },
  plugins: [],
};

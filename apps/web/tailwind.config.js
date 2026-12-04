/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        receita: "#1E7A3E",
        despesa: "#B3261E",
        brand: {
          50: "#eef4ff",
          100: "#dbe6ff",
          200: "#b8ccff",
          300: "#8aa8ff",
          400: "#5b7fff",
          500: "#3a5cf0",
          600: "#2944c7",
          700: "#21349c",
          800: "#1d2b7a",
          900: "#1b2760",
        },
      },
    },
  },
  plugins: [],
};

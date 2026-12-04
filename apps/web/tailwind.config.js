/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ["Newsreader", "Georgia", "serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "monospace"],
      },
      colors: {
        papel: {
          DEFAULT: "#EFEAE0",
          alto: "#F8F6F0",
        },
        tinta: {
          DEFAULT: "#1E2420",
          suave: "#6B6456",
        },
        linha: "#DAD2C0",
        ledger: {
          50: "#EAF1EC",
          100: "#CFE0D6",
          300: "#7FA895",
          500: "#2F5C4B",
          600: "#254A3C",
          700: "#1C392E",
        },
        receita: "#3C8762",
        despesa: "#A23B2E",
        selo: "#B8862E",
      },
    },
  },
  plugins: [],
};

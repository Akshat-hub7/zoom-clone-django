/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
    "./lib/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        zoom: {
          blue: "#0B5CFF",
          blueHover: "#0048DB",
          orange: "#FF742E",
          orangeHover: "#EB631E",
          bg: "#F7F7FA",
          room: "#1C1C1E",
          tile: "#2C2C2E",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "system-ui",
          "sans-serif",
        ],
      },
      boxShadow: {
        zoom: "0 4px 20px rgba(15, 23, 42, 0.06)",
        zoomTile: "0 10px 24px -6px rgba(11, 92, 255, 0.25)",
        zoomOrange: "0 10px 24px -6px rgba(255, 116, 46, 0.35)",
      },
    },
  },
  plugins: [],
};

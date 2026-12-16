import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // The extension's palette: black and white classes become Dark ink and
      // Soft white, so every text-black/40 or text-white/70 stays on-brand
      colors: {
        black: "#29151e",
        white: "#f7edf1",
        ruby: "#a90e38",
        crimson: "#ff536f",
        rose: "#ff7188",
        midnight: "#190e17",
        ink: "#29151e",
      },
    },
  },
  plugins: [],
};
export default config;

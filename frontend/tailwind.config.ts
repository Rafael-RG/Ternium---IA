import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ternium: {
          orange: "#F37021",
          "orange-dark": "#D4611A",
          "orange-light": "#FFF7F3",
          bg: "#FFFFFF",
          surface: "#F5F6F8",
          border: "#D9DDE3",
          text: "#333333",
          muted: "#6B7280",
        },
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;

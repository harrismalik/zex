import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        surface: {
          DEFAULT: "var(--surface)",
          raised: "var(--surface-raised)",
          overlay: "var(--surface-overlay)",
        },
        card: {
          DEFAULT: "var(--surface)",
          foreground: "var(--foreground)",
        },
        popover: {
          DEFAULT: "var(--surface-raised)",
          foreground: "var(--foreground)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          hover: "var(--primary-hover)",
          foreground: "var(--primary-fg)",
        },
        secondary: {
          DEFAULT: "var(--surface-raised)",
          foreground: "var(--foreground)",
        },
        muted: {
          DEFAULT: "var(--surface-raised)",
          foreground: "var(--foreground-muted)",
        },
        accent: {
          DEFAULT: "var(--surface-overlay)",
          foreground: "var(--foreground)",
        },
        destructive: {
          DEFAULT: "var(--breach)",
          foreground: "#fff",
          bg: "var(--breach-bg)",
        },
        border: "var(--border)",
        input: "var(--surface-raised)",
        ring: "var(--primary)",
        iota: {
          navy:    "#0c1117",
          surface: "#131a23",
          raised:  "#1a2230",
          blue:    "#2563eb",
          text:    "#dde5f4",
          muted:   "#7e8c9f",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;

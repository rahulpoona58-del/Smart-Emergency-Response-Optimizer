import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        // Custom dynamic variables for White-Labeling (Organization customizations)
        primary: {
          DEFAULT: "var(--primary-color, #0f172a)",
          light: "var(--primary-light, #1e293b)",
        },
        accent: {
          DEFAULT: "var(--accent-color, #06b6d4)",
          light: "var(--accent-light, #22d3ee)",
        }
      },
      backdropFilter: {
        'none': 'none',
        'blur': 'blur(20px)',
      }
    },
  },
  plugins: [],
};

export default config;

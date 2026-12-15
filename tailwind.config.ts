import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#101214",
        panel: "#15181C",
        raised: "#1B1F24",
        hairline: "#262B32",
        ink: "#F3F5F7",
        subtle: "#98A2B3",
        faint: "#6B7280",
        accent: { DEFAULT: "#FBBF24", foreground: "#101214" },
        recovery: { DEFAULT: "#2DD4BF", foreground: "#0B1112" },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
      },
      borderRadius: { xl: "0.75rem", "2xl": "0.875rem", "3xl": "1rem" },
      // CJK fallbacks are appended AFTER the Latin stack so English rendering is
      // byte-for-byte unchanged while Traditional Chinese text uses a proper system face
      // instead of whatever the browser happens to pick. No webfont download: this is a
      // mobile-first PWA, and a CJK webfont would cost megabytes.
      fontFamily: {
        sans: [
          "var(--font-jakarta)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "Noto Sans",
          "sans-serif",
          "Apple Color Emoji",
          "Segoe UI Emoji",
          "PingFang TC",
          "Microsoft JhengHei",
          "Noto Sans TC",
          "Noto Sans CJK TC",
        ],
        display: [
          "var(--font-space-grotesk)",
          "var(--font-jakarta)",
          "ui-sans-serif",
          "system-ui",
          "PingFang TC",
          "Microsoft JhengHei",
          "Noto Sans TC",
          "sans-serif",
        ],
        mono: [
          "var(--font-jetbrains-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Consolas",
          "monospace",
        ],
      },
      keyframes: {
        "fade-up": { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
      animation: { "fade-up": "fade-up .35s ease-out both" },
    },
  },
  plugins: [],
};
export default config;

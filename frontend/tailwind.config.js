/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: token("bg"),
        surface: { DEFAULT: token("surface"), 2: token("surface-2") },
        border: { DEFAULT: token("border"), strong: token("border-strong") },
        fg: { DEFAULT: token("fg"), muted: token("fg-muted") },
        primary: { DEFAULT: token("primary"), hover: token("primary-hover"), fg: token("primary-fg"), soft: token("primary-soft") },
        danger: { DEFAULT: token("danger"), fg: token("danger-fg"), soft: token("danger-soft") },
        success: { DEFAULT: token("success"), soft: token("success-soft") },
        warning: { DEFAULT: token("warning"), soft: token("warning-soft") },
        info: { DEFAULT: token("info"), soft: token("info-soft") },
        ring: token("ring"),
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      fontSize: {
        // Type scale: 12 / 14 / 16 / 18 / 20 / 24 / 30
        xs: ["0.75rem", { lineHeight: "1rem" }],
        sm: ["0.875rem", { lineHeight: "1.25rem" }],
        base: ["1rem", { lineHeight: "1.5rem" }],
        lg: ["1.125rem", { lineHeight: "1.75rem" }],
        xl: ["1.25rem", { lineHeight: "1.75rem" }],
        "2xl": ["1.5rem", { lineHeight: "2rem" }],
        "3xl": ["1.875rem", { lineHeight: "2.25rem" }],
      },
      borderRadius: { DEFAULT: "var(--radius)", lg: "calc(var(--radius) + 4px)" },
      boxShadow: { card: "var(--shadow-card)", pop: "var(--shadow-pop)" },
      spacing: { sidebar: "16rem", "sidebar-collapsed": "4.5rem", topbar: "4rem" },
    },
  },
  plugins: [],
};

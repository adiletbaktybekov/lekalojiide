/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Стол закройщика: зелёный мат, жёлтая лента, тёмная тушь.
        mat: { DEFAULT: "#0C4A3E", deep: "#083A30", line: "#2B6B5C", soft: "#E3EEE9" },
        tape: { DEFAULT: "#FFD54A", deep: "#F2C01F", soft: "#FFF4CF" },
        // Имена brand-* и atelier-* сохранены: на них опираются все страницы и админка.
        brand: {
          ivory: "#F3F5F2",
          beige: "#DCE2DC",
          taupe: "#5C6963",
          rose: "#0F6B57",
          roseHover: "#0C4A3E",
          chocolate: "#14201C",
          chocolateHover: "#0C4A3E",
          graphite: "#24302B",
          white: "#FFFFFF",
          50: "#F7F9F6",
          100: "#EAEFEA",
          200: "#DCE2DC",
          300: "#BCC7BF",
          400: "#86948C",
          500: "#4D5A54",
          600: "#0F6B57",
          700: "#0F6B57",
          800: "#0C4A3E",
          900: "#14201C",
          950: "#14201C",
        },
        atelier: {
          surface: "#F3F5F2",
          subtle: "#EAEFEA",
          charcoal: "#24302B",
          muted: "#5C6963",
          border: "#DCE2DC",
          accent: "#0F6B57",
        },
      },
      fontFamily: {
        sans: ["var(--font-onest)", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Arial", "sans-serif"],
        serif: ["var(--font-onest)", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Arial", "sans-serif"],
        display: ["var(--font-onest)", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Arial", "sans-serif"],
      },
      // Вся шкала на шаг крупнее стандартной: минимальный текст на сайте — 13px.
      fontSize: {
        xs: ["0.8125rem", { lineHeight: "1.25rem" }],
        sm: ["0.9375rem", { lineHeight: "1.45rem" }],
        base: ["1.0625rem", { lineHeight: "1.65rem" }],
        lg: ["1.1875rem", { lineHeight: "1.75rem" }],
      },
      borderRadius: { xs: "4px", sm: "6px", md: "8px", lg: "10px", xl: "14px" },
      boxShadow: {
        xs: "0 1px 2px rgba(20, 32, 28, 0.06)",
        card: "0 2px 10px rgba(20, 32, 28, 0.06)",
        cardHover: "0 10px 28px rgba(20, 32, 28, 0.12)",
      },
    },
  },
  plugins: [],
};

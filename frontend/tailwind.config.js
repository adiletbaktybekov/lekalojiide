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
        // 2026 реновация: тёплая бумага + один уверенный акцент (терракота) вместо
        // тёмно-зелёной "парты закройщика". Имена mat/tape сохранены для совместимости
        // декоративных классов (.cutting-mat/.tape-measure), но используются приглушённо.
        mat: { DEFAULT: "#241A12", deep: "#1A1209", line: "#4A3C2E", soft: "#F2EADD" },
        tape: { DEFAULT: "#D9A14A", deep: "#B9842E", soft: "#F6E7CC" },
        // Имена brand-* и atelier-* сохранены: на них опираются все страницы и админка.
        brand: {
          ivory: "#FAF7F2",
          beige: "#E9DFD0",
          taupe: "#8C7F6D",
          rose: "#BF5730",
          roseHover: "#9C4524",
          chocolate: "#241A12",
          chocolateHover: "#1A1209",
          graphite: "#3B2F24",
          white: "#FFFFFF",
          50: "#FDFBF8",
          100: "#F5EEE3",
          200: "#E9DFD0",
          300: "#D3C3AA",
          400: "#A6957D",
          500: "#79694F",
          600: "#BF5730",
          700: "#BF5730",
          800: "#241A12",
          900: "#1A1209",
          950: "#1A1209",
        },
        atelier: {
          surface: "#FAF7F2",
          subtle: "#F5EEE3",
          charcoal: "#3B2F24",
          muted: "#8C7F6D",
          border: "#E9DFD0",
          accent: "#BF5730",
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

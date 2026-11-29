/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#FBF6EE",
        surface: "#FFFFFF",
        "surface-muted": "#F3EDE3",
        border: "#E7DED1",
        ink: "#1F1A14",
        "ink-muted": "#5C5348",
        primary: "#0F766E",
        "primary-pressed": "#115E59",
        "primary-soft": "#CCFBF1",
        accent: "#E8A33D",
        success: "#15803D",
        "success-soft": "#DCFCE7",
        warning: "#B45309",
        "warning-soft": "#FEF3C7",
        danger: "#B91C1C",
        "danger-soft": "#FEE2E2",
        info: "#1D4ED8",
        "info-soft": "#DBEAFE",
      },
      fontFamily: {
        sans: [
          "Noto Sans",
          "Noto Sans Devanagari",
          "system-ui",
          "sans-serif",
        ],
      },
      borderRadius: {
        card: "20px",
        button: "16px",
      },
    },
  },
  plugins: [],
};

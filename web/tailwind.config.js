/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // In-app palette (spec 3.2): the brand palette, light theme. Values
        // that are "ink at N%" are written as rgba so they sit on any surface.
        bg: "#FBF5E2",
        surface: "#FFFFFF",
        "surface-muted": "rgba(28, 28, 97, 0.06)",
        border: "rgba(28, 28, 97, 0.15)",
        ink: "#1C1C61",
        "ink-muted": "rgba(28, 28, 97, 0.65)",
        primary: "#1C1C61",
        "primary-pressed": "rgba(28, 28, 97, 0.9)",
        "primary-soft": "rgba(28, 28, 97, 0.08)",
        accent: "#E9A650",
        success: "#15803D",
        "success-soft": "#DCFCE7",
        warning: "#E9A650",
        "warning-soft": "rgba(233, 166, 80, 0.2)",
        danger: "#DC4245",
        "danger-soft": "rgba(220, 66, 69, 0.1)",
        info: "#3F6FD5",
        "info-soft": "rgba(63, 111, 213, 0.1)",
        // Brand palette for the showcase landing page (the owl).
        peach: "#F4D6B1",
        navy: "#1C1C61",
        cream: "#FBF5E2",
        periwinkle: "#3F6FD5",
        marigold: "#E9A650",
        butter: "#F9ECA4",
        coral: "#DC4245",
        // iPhone number keypad: frosted glass tray, translucent white keys, darker key while pressed.
        "keypad-tray": "rgba(209, 211, 217, 0.55)",
        "keypad-key": "rgba(255, 255, 255, 0.82)",
        "keypad-down": "rgba(171, 176, 188, 0.8)",
      },
      fontFamily: {
        display: ["Fredoka", "system-ui", "sans-serif"],
        // Family screens: Outfit, with Noto Sans (and the script fonts) behind it.
        body: ["Outfit", "Noto Sans", "Noto Sans Devanagari", "Noto Sans Bengali", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Kannada", "Noto Sans Malayalam", "Noto Sans Gujarati", "Noto Sans Gurmukhi", "Noto Sans Oriya", "system-ui", "sans-serif"],
        sans: [
          "Noto Sans",
          "Noto Sans Devanagari",
        "Noto Sans Bengali",
        "Noto Sans Tamil",
        "Noto Sans Telugu",
        "Noto Sans Kannada",
        "Noto Sans Malayalam",
        "Noto Sans Gujarati",
        "Noto Sans Gurmukhi",
        "Noto Sans Oriya",
          "system-ui",
          "sans-serif",
        ],
      },
      boxShadow: {
        // Cards (spec 3.4). `sm` is overridden so existing cards follow.
        sm: "0 1px 2px rgba(28, 28, 97, 0.06), 0 6px 16px rgba(28, 28, 97, 0.06)",
        card: "0 1px 2px rgba(28, 28, 97, 0.06), 0 6px 16px rgba(28, 28, 97, 0.06)",
      },
      borderRadius: {
        card: "20px",
        button: "16px",
        pill: "9999px",
      },
    },
  },
  plugins: [],
};

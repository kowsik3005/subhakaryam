/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: v("bg"),
        surface: v("surface"),
        ink: v("ink"),
        soft: v("soft"),
        line: v("line"),
        tint: v("tint"),
        kumkum: { DEFAULT: "#b3122e", 600: "#9a0f27", 700: "#7d0c20", 50: "#fdecef" },
        turmeric: { DEFAULT: "#f4b400", 300: "#ffd65c", 100: "#fff3cc" },
        leaf: { DEFAULT: "#2f6b2f", 400: "#4f9a3a" },
        maroon: { DEFAULT: "#2b1410", 900: "#1a0b0c" },
        accent: v("accent"),
      },
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        sans: ["Manrope", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(60,20,10,.05), 0 12px 32px -8px rgba(60,20,10,.12)",
        lift: "0 2px 4px rgba(60,20,10,.06), 0 24px 48px -12px rgba(60,20,10,.22)",
      },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(16px)" }, to: { opacity: "1", transform: "none" } },
        sway: { "0%,100%": { transform: "rotate(-3deg)" }, "50%": { transform: "rotate(3deg)" } },
        flick: { "0%,100%": { transform: "scale(1,1)" }, "40%": { transform: "scale(.9,1.12)" }, "70%": { transform: "scale(1.05,.94)" } },
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-8px)" } },
      },
      animation: {
        rise: "rise .8s cubic-bezier(.2,.8,.2,1) both",
        sway: "sway 4.5s ease-in-out infinite",
        flick: "flick 1.6s ease-in-out infinite",
        float: "float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

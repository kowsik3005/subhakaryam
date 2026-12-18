/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: v("bg"),
        surface: v("surface"),
        raised: v("raised"),
        side: v("side"),
        ink: v("ink"),
        soft: v("soft"),
        mute: v("mute"),
        line: v("line"),
        brand: { DEFAULT: v("brand"), soft: v("brand-soft"), ink: v("brand-ink") },
        ok: { DEFAULT: v("ok"), soft: v("ok-soft") },
        warn: { DEFAULT: v("warn"), soft: v("warn-soft") },
        bad: { DEFAULT: v("bad"), soft: v("bad-soft") },
        info: { DEFAULT: v("info"), soft: v("info-soft") },
        gold: { DEFAULT: v("gold"), deep: v("gold-deep"), soft: v("gold-soft"), light: v("gold-light") },
        onbrand: v("on-brand"),
        cream: v("cream"),
        s1: v("series-1"),
        s2: v("series-2"),
      },
      fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"], display: ["Fraunces", "Georgia", "serif"] },
      boxShadow: {
        card: "0 1px 2px rgba(60,40,10,.05)",
        pop: "0 16px 48px -12px rgba(16,16,20,.28), 0 2px 6px rgba(16,16,20,.06)",
      },
      keyframes: {
        in: { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
        sheet: { from: { transform: "translateY(24px)", opacity: "0" }, to: { transform: "none", opacity: "1" } },
        fade: { from: { opacity: "0" }, to: { opacity: "1" } },
        rise: { from: { opacity: "0", transform: "translateY(12px)" }, to: { opacity: "1", transform: "none" } },
        shine: { from: { backgroundPosition: "200% 0" }, to: { backgroundPosition: "-200% 0" } },
      },
      animation: { in: "in .3s ease both", sheet: "sheet .28s cubic-bezier(.2,.8,.2,1) both", fade: "fade .2s ease both", rise: "rise .45s cubic-bezier(.2,.8,.2,1) both", shine: "shine 6s linear infinite" },
    },
  },
  plugins: [],
};

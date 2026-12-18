/** @type {import('tailwindcss').Config} */
/*
 * Brand colours and fonts live in src/index.css (the "BRAND" block at the top).
 * Change them there and the whole site follows; nothing below needs editing.
 */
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
        accent: v("accent"),
        gold: { DEFAULT: v("gold"), light: v("gold-light"), deep: v("gold-deep") },
        bronze: v("bronze"),
        cream: v("cream"),
        night: { DEFAULT: v("night"), 2: v("night-2") },
        // Older names, kept so the customer tracking page follows the brand too.
        kumkum: { DEFAULT: v("gold-deep"), 600: v("bronze"), 700: v("bronze"), 50: v("tint") },
        turmeric: { DEFAULT: v("gold-light"), 300: v("gold-light"), 100: v("tint") },
        maroon: { DEFAULT: v("night"), 900: v("night") },
        leaf: { DEFAULT: "#3f7a3a", 400: "#5fa556" },
      },
      fontFamily: {
        display: ["var(--font-display)"],
        caps: ["var(--font-caps)"],
        sans: ["var(--font-body)"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(60,35,10,.05), 0 14px 36px -10px rgba(60,35,10,.16)",
        lift: "0 2px 6px rgba(60,35,10,.08), 0 30px 60px -18px rgba(60,35,10,.35)",
        glow: "0 0 0 1px rgba(236,200,120,.35), 0 18px 50px -12px rgba(201,151,63,.55)",
      },
      transitionTimingFunction: {
        silk: "cubic-bezier(.16,1,.3,1)",
      },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(28px)" }, to: { opacity: "1", transform: "none" } },
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-12px)" } },
        spin: { to: { transform: "rotate(360deg)" } },
        marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        shimmer: { from: { backgroundPosition: "200% 50%" }, to: { backgroundPosition: "-200% 50%" } },
        pulsering: { "0%": { transform: "scale(1)", opacity: ".55" }, "100%": { transform: "scale(1.9)", opacity: "0" } },
        scrolldot: { "0%": { transform: "translateY(0)", opacity: "1" }, "80%": { transform: "translateY(14px)", opacity: "0" }, "100%": { opacity: "0" } },
        fadein: { from: { opacity: "0" }, to: { opacity: "1" } },
        pop: { "0%": { opacity: "0", transform: "scale(.94)" }, "100%": { opacity: "1", transform: "scale(1)" } },
        page: { from: { opacity: "0", transform: "translateY(14px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: {
        rise: "rise 1s cubic-bezier(.16,1,.3,1) both",
        float: "float 7s ease-in-out infinite",
        "spin-slow": "spin 60s linear infinite",
        "spin-slower": "spin 110s linear infinite reverse",
        marquee: "marquee 40s linear infinite",
        shimmer: "shimmer 8s linear infinite",
        pulsering: "pulsering 2.2s cubic-bezier(.2,.6,.3,1) infinite",
        scrolldot: "scrolldot 1.8s ease-in-out infinite",
        fadein: "fadein .5s ease both",
        pop: "pop .5s cubic-bezier(.16,1,.3,1) both",
        page: "page .6s cubic-bezier(.16,1,.3,1) both",
      },
    },
  },
  plugins: [],
};

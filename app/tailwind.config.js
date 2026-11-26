/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        dark: '#111113',
        cream: '#f5f5f0',
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
          foreground: "hsl(var(--destructive-foreground) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        xl: "calc(var(--radius) + 4px)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "cursor-blink": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0" },
        },
        "drift-1": {
          "0%": { transform: "translate(0, 0)" },
          "25%": { transform: "translate(5%, -5%)" },
          "50%": { transform: "translate(-3%, 3%)" },
          "75%": { transform: "translate(5%, 5%)" },
          "100%": { transform: "translate(0, 0)" },
        },
        "drift-2": {
          "0%": { transform: "translate(0, 0)" },
          "25%": { transform: "translate(-5%, 3%)" },
          "50%": { transform: "translate(3%, -5%)" },
          "75%": { transform: "translate(-3%, -3%)" },
          "100%": { transform: "translate(0, 0)" },
        },
        "drift-3": {
          "0%": { transform: "translate(0, 0)" },
          "25%": { transform: "translate(3%, 5%)" },
          "50%": { transform: "translate(-5%, -3%)" },
          "75%": { transform: "translate(5%, -5%)" },
          "100%": { transform: "translate(0, 0)" },
        },
      },
      animation: {
        "cursor-blink": "cursor-blink 1s step-end infinite",
        "drift-1": "drift-1 18s ease-in-out infinite",
        "drift-2": "drift-2 22s ease-in-out infinite",
        "drift-3": "drift-3 20s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}

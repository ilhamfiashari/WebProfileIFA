import { Lexend } from "next/font/google";

// Self-hosted at build time by next/font (no request to Google at runtime).
// `preload: false` keeps it off every page's critical path: the file is only
// downloaded once the dyslexia-friendly option actually selects it.
export const dyslexiaFont = Lexend({
  subsets: ["latin"],
  variable: "--font-dyslexia",
  display: "swap",
  preload: false,
});

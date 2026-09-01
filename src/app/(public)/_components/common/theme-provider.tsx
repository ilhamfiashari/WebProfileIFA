"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";

export const PUBLIC_THEMES = [
  "light",
  "dark",
  "retro",
  "cyberpunk",
  "paper",
  "aurora",
  "synthwave",
] as const;

type PublicTheme = (typeof PUBLIC_THEMES)[number];
type Theme = PublicTheme | "system";

type ThemeContextValue = {
  resolvedTheme: PublicTheme;
  setTheme: (theme: Theme) => void;
  theme: Theme;
};

const STORAGE_KEY = "theme";
const ThemeContext = createContext<ThemeContextValue | null>(null);

function isTheme(value: string | null): value is Theme {
  return value === "system" || PUBLIC_THEMES.some((theme) => theme === value);
}

function getSystemTheme(): PublicTheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveTheme(theme: Theme): PublicTheme {
  return theme === "system" ? getSystemTheme() : theme;
}

function applyTheme(theme: PublicTheme) {
  const root = document.documentElement;
  root.classList.remove(...PUBLIC_THEMES);
  root.classList.add(theme);
  root.style.colorScheme = theme === "dark" ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("system");
  const [resolvedTheme, setResolvedTheme] = useState<PublicTheme>("light");

  const updateTheme = useCallback((nextTheme: Theme) => {
    const nextResolvedTheme = resolveTheme(nextTheme);
    applyTheme(nextResolvedTheme);
    setResolvedTheme(nextResolvedTheme);
  }, []);

  useLayoutEffect(() => {
    const storedTheme = window.localStorage.getItem(STORAGE_KEY);
    const initialTheme = isTheme(storedTheme) ? storedTheme : "system";
    setThemeState(initialTheme);
    updateTheme(initialTheme);
  }, [updateTheme]);

  useEffect(() => {
    if (theme !== "system") return;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => updateTheme("system");
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, [theme, updateTheme]);

  const setTheme = useCallback(
    (nextTheme: Theme) => {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
      setThemeState(nextTheme);
      updateTheme(nextTheme);
    },
    [updateTheme],
  );

  const value = useMemo(
    () => ({ resolvedTheme, setTheme, theme }),
    [resolvedTheme, setTheme, theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}

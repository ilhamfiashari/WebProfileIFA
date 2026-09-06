"use client";

import type React from "react";
import { createContext, useState, useContext, useEffect, useCallback } from "react";

export const ADMIN_THEMES = [
  "light",
  "dark",
  "retro",
  "cyberpunk",
  "aurora",
  "synthwave",
  "paper",
] as const;

export type AdminTheme = (typeof ADMIN_THEMES)[number];
type Theme = AdminTheme | "system";

type ThemeContextType = {
  theme: Theme;
  resolvedTheme: AdminTheme;
  setTheme: (theme: Theme) => void;
};

const STORAGE_KEY = "admin-theme";
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function isTheme(value: string | null): value is Theme {
  return value === "system" || ADMIN_THEMES.some((theme) => theme === value);
}

function getSystemTheme(): AdminTheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveTheme(theme: Theme): AdminTheme {
  return theme === "system" ? getSystemTheme() : theme;
}

function applyTheme(theme: AdminTheme) {
  const root = document.documentElement;
  root.classList.remove(...ADMIN_THEMES.filter((name) => name !== "light"));
  if (theme !== "light") root.classList.add(theme);
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>("light");
  const [resolvedTheme, setResolvedTheme] = useState<AdminTheme>("light");

  const updateTheme = useCallback((nextTheme: Theme) => {
    const nextResolvedTheme = resolveTheme(nextTheme);
    applyTheme(nextResolvedTheme);
    setResolvedTheme(nextResolvedTheme);
  }, []);

  useEffect(() => {
    // This code will only run on the client side
    const storedTheme = localStorage.getItem(STORAGE_KEY);
    const initialTheme = isTheme(storedTheme) ? storedTheme : "light";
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
      try {
        localStorage.setItem(STORAGE_KEY, nextTheme);
      } catch {
        // Private-mode/blocked storage — the choice just won't persist.
      }
      setThemeState(nextTheme);
      updateTheme(nextTheme);
    },
    [updateTheme],
  );

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};

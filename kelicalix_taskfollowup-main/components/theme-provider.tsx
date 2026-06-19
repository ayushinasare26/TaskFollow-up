"use client"

import type React from "react"

import { createContext, useContext, useState, useEffect } from "react"

interface ThemeContextProps {
  theme: "light" | "dark" | "system"
  setTheme: (theme: "light" | "dark" | "system") => void
}

const ThemeContext = createContext<ThemeContextProps>({
  theme: "system",
  setTheme: () => {},
})

export const useTheme = () => useContext(ThemeContext)

interface ThemeProviderProps {
  attribute?: string
  defaultTheme?: "system" | "light" | "dark"
  enableSystem?: boolean
  disableTransitionOnChange?: boolean
  children: React.ReactNode
}

export function ThemeProvider({
  attribute = "class",
  defaultTheme = "light", // Changed from "dark" to "light"
  enableSystem = true,
  disableTransitionOnChange = false,
  children,
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<"light" | "dark" | "system">(defaultTheme)

  useEffect(() => {
    const root = window.document.documentElement
    const storedTheme = localStorage.getItem("theme") as "light" | "dark" | "system" | null

    // Initialize theme from localStorage or default
    const initialTheme = storedTheme || defaultTheme
    setTheme(initialTheme)

    // Apply theme class immediately
    if (
      initialTheme === "dark" ||
      (initialTheme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
    ) {
      root.classList.add("dark")
    } else {
      root.classList.remove("dark")
    }

    // Add transition class after initial load
    if (!disableTransitionOnChange) {
      setTimeout(() => {
        root.classList.add("transition-colors")
      }, 0)
    }
  }, [defaultTheme, disableTransitionOnChange])

  useEffect(() => {
    const root = window.document.documentElement

    // Remove transition during theme change if disabled
    if (disableTransitionOnChange) {
      root.classList.remove("transition-colors")
    }

    // Apply theme based on selection
    if (theme === "system") {
      const systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"

      if (systemTheme === "dark") {
        root.classList.add("dark")
      } else {
        root.classList.remove("dark")
      }

      // Listen for system theme changes
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
      const handleChange = (e: MediaQueryListEvent) => {
        if (e.matches) {
          root.classList.add("dark")
        } else {
          root.classList.remove("dark")
        }
      }

      mediaQuery.addEventListener("change", handleChange)
      return () => mediaQuery.removeEventListener("change", handleChange)
    } else if (theme === "dark") {
      root.classList.add("dark")
    } else {
      root.classList.remove("dark")
    }

    // Add transition back if it was removed
    if (disableTransitionOnChange) {
      setTimeout(() => {
        root.classList.add("transition-colors")
      }, 0)
    }

    localStorage.setItem("theme", theme)
  }, [theme, disableTransitionOnChange])

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>
}

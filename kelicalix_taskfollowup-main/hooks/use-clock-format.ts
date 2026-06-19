"use client"

import { useState, useEffect, useCallback } from "react"

export type ClockFormat = "12h" | "24h"

const STORAGE_KEY = "clock_format"

/**
 * Hook to manage the user's preferred clock format (12h or 24h).
 * Persists to localStorage and dispatches a custom event so all
 * components using this hook stay in sync across the app.
 */
export function useClockFormat() {
  const [clockFormat, setClockFormatState] = useState<ClockFormat>("12h")

  // Load from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return
    const stored = localStorage.getItem(STORAGE_KEY) as ClockFormat | null
    if (stored === "12h" || stored === "24h") {
      setClockFormatState(stored)
    }
  }, [])

  // Listen for changes from other components / tabs
  useEffect(() => {
    if (typeof window === "undefined") return
    const handler = () => {
      const stored = localStorage.getItem(STORAGE_KEY) as ClockFormat | null
      if (stored === "12h" || stored === "24h") {
        setClockFormatState(stored)
      }
    }
    window.addEventListener("clock:changed", handler)
    window.addEventListener("storage", handler)
    return () => {
      window.removeEventListener("clock:changed", handler)
      window.removeEventListener("storage", handler)
    }
  }, [])

  const setClockFormat = useCallback((format: ClockFormat) => {
    setClockFormatState(format)
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, format)
      window.dispatchEvent(new Event("clock:changed"))
    }
  }, [])

  /**
   * Format a Date to a time string respecting the user's clock preference.
   * Returns e.g. "3:45 PM" for 12h or "15:45" for 24h.
   */
  const formatTime = useCallback(
    (date: Date) => {
      if (clockFormat === "24h") {
        return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false })
      }
      return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
    },
    [clockFormat],
  )

  /**
   * Format a Date to a date+time string respecting the user's clock preference.
   */
  const formatDateTime = useCallback(
    (date: Date) => {
      const dateStr = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      return `${dateStr} ${formatTime(date)}`
    },
    [formatTime],
  )

  return { clockFormat, setClockFormat, formatTime, formatDateTime }
}

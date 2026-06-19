"use client"

import type React from "react"

import { createContext, useContext, useState, useEffect, useRef, type ReactNode } from "react"

interface MobileContextType {
  isMobile: boolean
  isSidebarOpen: boolean
  toggleSidebar: () => void
  closeSidebar: () => void
  sidebarRef: React.RefObject<HTMLDivElement>
}

const MobileContext = createContext<MobileContextType>({
  isMobile: false,
  isSidebarOpen: false,
  toggleSidebar: () => {},
  closeSidebar: () => {},
  sidebarRef: { current: null },
})

export function MobileProvider({ children }: { children: ReactNode }) {
  const [isMobile, setIsMobile] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const sidebarRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Check if we're on the client side
    if (typeof window !== "undefined") {
      const checkMobile = () => {
        setIsMobile(window.innerWidth < 768)
      }

      // Initial check
      checkMobile()

      // Add event listener for window resize
      window.addEventListener("resize", checkMobile)

      // Cleanup
      return () => window.removeEventListener("resize", checkMobile)
    }
  }, [])

  // Handle click outside to close sidebar
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (isMobile && isSidebarOpen && sidebarRef.current && !sidebarRef.current.contains(event.target as Node)) {
        setIsSidebarOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isMobile, isSidebarOpen])

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev)
  }

  const closeSidebar = () => {
    setIsSidebarOpen(false)
  }

  return (
    <MobileContext.Provider value={{ isMobile, isSidebarOpen, toggleSidebar, closeSidebar, sidebarRef }}>
      {children}
    </MobileContext.Provider>
  )
}

export const useMobile = () => useContext(MobileContext)

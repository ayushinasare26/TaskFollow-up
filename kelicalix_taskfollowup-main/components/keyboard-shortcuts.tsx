"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface Shortcut {
  keys: string[]
  description: string
  action: () => void
}

interface KeyboardShortcutsProviderProps {
  children: React.ReactNode
}

export function KeyboardShortcutsProvider({ children }: KeyboardShortcutsProviderProps) {
  const router = useRouter()
  const [showHelp, setShowHelp] = useState(false)

  const shortcuts: Shortcut[] = [
    { keys: ['g', 'h'], description: 'Go to Home', action: () => router.push('/home') },
    { keys: ['g', 'i'], description: 'Go to Inbox', action: () => router.push('/inbox') },
    { keys: ['g', 'c'], description: 'Go to Calendar', action: () => router.push('/calendar') },
    { keys: ['g', 'a'], description: 'Go to Analytics', action: () => router.push('/analytics') },
    { keys: ['g', 's'], description: 'Go to Settings', action: () => router.push('/settings') },
    { keys: ['g', 'p'], description: 'Go to Profile', action: () => router.push('/profile') },
    { keys: ['n', 't'], description: 'New Task', action: () => document.dispatchEvent(new CustomEvent('shortcut:new-task')) },
    { keys: ['n', 'w'], description: 'New Workspace', action: () => document.dispatchEvent(new CustomEvent('shortcut:new-workspace')) },
    { keys: ['?'], description: 'Show keyboard shortcuts', action: () => setShowHelp(true) },
    { keys: ['Escape'], description: 'Close dialog/modal', action: () => document.dispatchEvent(new CustomEvent('shortcut:escape')) },
    { keys: ['/'], description: 'Focus search', action: () => document.dispatchEvent(new CustomEvent('shortcut:search')) },
  ]

  const [keySequence, setKeySequence] = useState<string[]>([])
  const [lastKeyTime, setLastKeyTime] = useState(0)

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Ignore if typing in input/textarea
    const target = e.target as HTMLElement
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return
    }

    const key = e.key.toLowerCase()
    const now = Date.now()

    // Reset sequence if more than 1 second has passed
    if (now - lastKeyTime > 1000) {
      setKeySequence([key])
    } else {
      setKeySequence(prev => [...prev, key])
    }
    setLastKeyTime(now)

    // Check for single-key shortcuts
    if (key === '?') {
      e.preventDefault()
      setShowHelp(true)
      return
    }

    if (key === 'escape') {
      document.dispatchEvent(new CustomEvent('shortcut:escape'))
      setShowHelp(false)
      return
    }

    if (key === '/') {
      e.preventDefault()
      document.dispatchEvent(new CustomEvent('shortcut:search'))
      return
    }

    // Check for two-key shortcuts
    const currentSequence = now - lastKeyTime > 1000 ? [key] : [...keySequence, key]
    
    for (const shortcut of shortcuts) {
      if (shortcut.keys.length === 2) {
        const [first, second] = shortcut.keys
        if (currentSequence.length >= 2) {
          const lastTwo = currentSequence.slice(-2)
          if (lastTwo[0] === first && lastTwo[1] === second) {
            e.preventDefault()
            shortcut.action()
            setKeySequence([])
            return
          }
        }
      }
    }
  }, [keySequence, lastKeyTime, router, shortcuts])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return (
    <>
      {children}
      <Dialog open={showHelp} onOpenChange={setShowHelp}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Keyboard Shortcuts</DialogTitle>
            <DialogDescription>
              Use these shortcuts to navigate faster
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <h4 className="font-medium mb-2">Navigation</h4>
              <div className="space-y-2">
                {shortcuts.filter(s => s.keys[0] === 'g').map((shortcut, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{shortcut.description}</span>
                    <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">
                      {shortcut.keys.join(' + ')}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-medium mb-2">Actions</h4>
              <div className="space-y-2">
                {shortcuts.filter(s => s.keys[0] === 'n').map((shortcut, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{shortcut.description}</span>
                    <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">
                      {shortcut.keys.join(' + ')}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-medium mb-2">General</h4>
              <div className="space-y-2">
                {shortcuts.filter(s => !['g', 'n'].includes(s.keys[0])).map((shortcut, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{shortcut.description}</span>
                    <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">
                      {shortcut.keys.join(' + ')}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

// Hook to listen for keyboard shortcut events
export function useKeyboardShortcut(event: string, callback: () => void) {
  useEffect(() => {
    const handler = () => callback()
    document.addEventListener(event, handler)
    return () => document.removeEventListener(event, handler)
  }, [event, callback])
}

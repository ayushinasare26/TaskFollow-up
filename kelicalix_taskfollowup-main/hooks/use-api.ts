"use client"

import { useState, useCallback } from "react"

interface UseApiState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

interface UseApiReturn<T> extends UseApiState<T> {
  execute: (...args: any[]) => Promise<T | null>
  reset: () => void
}

export function useApi<T>(
  apiFunction: (...args: any[]) => Promise<{ data?: T; error?: string; success: boolean }>,
): UseApiReturn<T> {
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: false,
    error: null,
  })

  const execute = useCallback(
    async (...args: any[]): Promise<T | null> => {
      setState((prev) => ({ ...prev, loading: true, error: null }))

      try {
        const response = await apiFunction(...args)

        if (response.success && response.data) {
          setState({
            data: response.data,
            loading: false,
            error: null,
          })
          return response.data
        } else {
          setState({
            data: null,
            loading: false,
            error: response.error || "An error occurred",
          })
          return null
        }
      } catch (error: any) {
        setState({
          data: null,
          loading: false,
          error: error.message || "An unexpected error occurred",
        })
        return null
      }
    },
    [apiFunction],
  )

  const reset = useCallback(() => {
    setState({
      data: null,
      loading: false,
      error: null,
    })
  }, [])

  return {
    ...state,
    execute,
    reset,
  }
}

// Specialized hooks for common operations
export function useAsyncOperation() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const execute = useCallback(async (operation: () => Promise<any>) => {
    setLoading(true)
    setError(null)

    try {
      const result = await operation()
      setLoading(false)
      return result
    } catch (err: any) {
      setError(err.message || "An error occurred")
      setLoading(false)
      throw err
    }
  }, [])

  const reset = useCallback(() => {
    setLoading(false)
    setError(null)
  }, [])

  return { loading, error, execute, reset }
}

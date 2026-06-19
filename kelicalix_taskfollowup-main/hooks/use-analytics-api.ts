"use client"

import { useState, useEffect, useCallback } from "react"
import { analyticsApi } from "@/lib/api"

export interface AnalyticsData {
  totalTasks: number
  statusDistribution: {
    todo: number
    inProgress: number
    completed: number
  }
  priorityDistribution: {
    high: number
    normal: number
    low: number
  }
  completionRate: number
  averageProgress: number
}

export function useAnalyticsApi(workspaceId?: string) {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchAnalytics = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const response = await analyticsApi.getTaskAnalytics(workspaceId)

      if (response.success && response.data) {
        setAnalytics(response.data)
      } else {
        setError(response.error || "Failed to fetch analytics")
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [workspaceId])

  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])

  return {
    analytics,
    loading,
    error,
    refetch: fetchAnalytics,
  }
}

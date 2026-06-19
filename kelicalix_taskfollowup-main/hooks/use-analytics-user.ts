"use client"

import { useCallback, useEffect, useState } from 'react'
import { apiCall } from '@/lib/api'

export interface AnalyticsKpis {
  total: number
  completed: number
  inProgress: number
  todo: number
  overdue: number
  onTimeRate: number | null
  avgCompletionHours: number | null
  avgProgress: number
}

export interface AnalyticsSeriesPoint { date: string; count?: number; open?: number }

export interface AnalyticsUserResponse {
  kpis: AnalyticsKpis
  series: {
    created: AnalyticsSeriesPoint[]
    completed: AnalyticsSeriesPoint[]
    burndown: AnalyticsSeriesPoint[]
  }
  distributions: {
    status: { name: string; value: number }[]
    priority: { name: string; value: number }[]
  }
}

export function useAnalyticsUser(params?: { from?: string; to?: string; workspaceId?: string }) {
  const [data, setData] = useState<AnalyticsUserResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchAnalytics = useCallback(async () => {
    setLoading(true)
    setError(null)
    const q = new URLSearchParams()
    if (params?.from) q.set('from', params.from)
    if (params?.to) q.set('to', params.to)
    if (params?.workspaceId) q.set('workspaceId', params.workspaceId)
    const url = q.toString() ? `/api/analytics/user?${q.toString()}` : '/api/analytics/user'
    const res = await apiCall<AnalyticsUserResponse>(url)
    if (res.success && res.data) setData(res.data)
    else setError(res.error || 'Failed to load analytics')
    setLoading(false)
  }, [params?.from, params?.to, params?.workspaceId])

  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])

  return { data, loading, error, refetch: fetchAnalytics }
}

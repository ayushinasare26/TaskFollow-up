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

export interface Contributor { userId: string; name: string; avatar?: string | null; totalCount: number; completedCount: number }

export interface AnalyticsWorkspaceResponse {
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
  contributors: Contributor[]
}

export function useAnalyticsWorkspace(params: { id: string; from?: string; to?: string }) {
  const [data, setData] = useState<AnalyticsWorkspaceResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchAnalytics = useCallback(async () => {
    if (!params.id) return
    setLoading(true)
    setError(null)
    const q = new URLSearchParams({ id: params.id })
    if (params.from) q.set('from', params.from)
    if (params.to) q.set('to', params.to)
    const url = `/api/analytics/workspace?${q.toString()}`
    const res = await apiCall<AnalyticsWorkspaceResponse>(url)
    if (res.success && res.data) setData(res.data)
    else setError(res.error || 'Failed to load analytics')
    setLoading(false)
  }, [params.id, params.from, params.to])

  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])

  return { data, loading, error, refetch: fetchAnalytics }
}

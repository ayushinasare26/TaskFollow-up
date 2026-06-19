/*
// 📊 Real-time Analytics Hook - Complete Backend Implementation
// Provides real-time analytics data with automatic updates
// Uncomment during Phase 7 of implementation

"use client"

import { useState, useEffect, useCallback } from 'react'
import { getSupabaseClient } from '@/lib/supabase'
import { AnalyticsData } from '@/lib/analytics/analytics-service'

interface UseAnalyticsOptions {
  workspaceId?: string
  timeRange?: 'week' | 'month' | 'quarter' | 'year'
  refreshInterval?: number // in milliseconds
  enableRealtime?: boolean
}

export function useAnalyticsRealtime(options: UseAnalyticsOptions = {}) {
  const {
    workspaceId,
    timeRange = 'month',
    refreshInterval = 300000, // 5 minutes
    enableRealtime = true
  } = options
  
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  
  const supabase = getSupabaseClient()
  
  const fetchAnalytics = useCallback(async () => {
    try {
      setError(null)
      
      const params = new URLSearchParams({
        timeRange,
        ...(workspaceId && { workspaceId })
      })
      
      const response = await fetch(`/api/analytics?${params}`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch analytics data')
      }
      
      const analyticsData = await response.json()
      setData(analyticsData)
      setLastUpdated(new Date())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }, [workspaceId, timeRange])
  
  // Initial fetch
  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])
  
  // Set up periodic refresh
  useEffect(() => {
    if (!refreshInterval) return
    
    const interval = setInterval(fetchAnalytics, refreshInterval)
    return () => clearInterval(interval)
  }, [fetchAnalytics, refreshInterval])
  
  // Set up real-time subscriptions
  useEffect(() => {
    if (!enableRealtime) return
    
    const channels: any[] = []
    
    // Subscribe to task changes
    const taskChannel = supabase
      .channel('analytics_tasks')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tasks',
          ...(workspaceId && { filter: `workspace_id=eq.${workspaceId}` })
        },
        () => {
          // Debounce updates to avoid too frequent refreshes
          setTimeout(fetchAnalytics, 1000)
        }
      )
      .subscribe()
    
    channels.push(taskChannel)
    
    // Subscribe to subtask changes
    const subtaskChannel = supabase
      .channel('analytics_subtasks')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'subtasks'
        },
        () => {
          setTimeout(fetchAnalytics, 1000)
        }
      )
      .subscribe()
    
    channels.push(subtaskChannel)
    
    // Subscribe to meeting changes
    const meetingChannel = supabase
      .channel('analytics_meetings')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'meetings',
          ...(workspaceId && { filter: `workspace_id=eq.${workspaceId}` })
        },
        () => {
          setTimeout(fetchAnalytics, 1000)
        }
      )
      .subscribe()
    
    channels.push(meetingChannel)
    
    return () => {
      channels.forEach(channel => {
        supabase.removeChannel(channel)
      })
    }
  }, [supabase, workspaceId, enableRealtime, fetchAnalytics])
  
  const refresh = useCallback(() => {
    setLoading(true)
    fetchAnalytics()
  }, [fetchAnalytics])
  
  const exportData = useCallback(async (format: 'csv' | 'pdf' | 'excel') => {
    try {
      const response = await fetch('/api/analytics', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'export',
          data: {
            workspaceId,
            timeRange,
            format
          }
        })
      })
      
      if (!response.ok) {
        throw new Error('Failed to export data')
      }
      
      const result = await response.json()
      return result.exportUrl
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Export failed')
    }
  }, [workspaceId, timeRange])
  
  const scheduleReport = useCallback(async (
    frequency: 'daily' | 'weekly' | 'monthly',
    recipients: string[]
  ) => {
    try {
      const response = await fetch('/api/analytics', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'schedule_report',
          data: {
            workspaceId,
            frequency,
            recipients
          }
        })
      })
      
      if (!response.ok) {
        throw new Error('Failed to schedule report')
      }
      
      return true
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to schedule report')
    }
  }, [workspaceId])
  
  return {
    data,
    loading,
    error,
    lastUpdated,
    refresh,
    exportData,
    scheduleReport
  }
}
*/

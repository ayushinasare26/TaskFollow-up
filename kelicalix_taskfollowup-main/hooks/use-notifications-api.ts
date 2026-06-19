import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiCall } from '@/lib/api'
import { getSupabaseClient } from '@/lib/supabase'

export type NotificationRecord = {
  id: string
  title?: string | null
  message: string
  type?: string | null
  read: boolean
  created_at: string
  user_id: string
  related_task_id?: string | null
}

export function useNotificationsApi() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchNotifications = useCallback(async (limit = 50) => {
    setLoading(true)
    setError(null)
    const res = await apiCall<{ notifications: NotificationRecord[] }>(`/api/notifications?limit=${limit}`)
    if (res.success && res.data?.notifications) {
      setNotifications(res.data.notifications)
    } else if (!res.success) {
      setError(res.error || 'Failed to fetch notifications')
    }
    setLoading(false)
  }, [])

  const markAllRead = useCallback(async () => {
    const res = await apiCall<{ ok: boolean }>(`/api/notifications`, { method: 'PATCH' })
    if (res.success) {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    } else if (!res.success) {
      setError(res.error || 'Failed to mark all as read')
    }
  }, [])

  const markRead = useCallback(async (id: string) => {
    const res = await apiCall<{ ok: boolean }>(`/api/notifications/${id}`, { method: 'PATCH' })
    if (res.success) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
    } else if (!res.success) {
      setError(res.error || 'Failed to mark as read')
    }
  }, [])

  // Realtime subscription for new notifications
  useEffect(() => {
    const supabase = getSupabaseClient()
    let channel: ReturnType<typeof supabase.channel> | null = null
    let active = true

    const sub = async () => {
      const { data: auth } = await supabase.auth.getUser()
      const user = auth?.user
      if (!user) return
      channel = supabase
        .channel(`notif-inbox-${user.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload: any) => {
          try {
            const row: NotificationRecord = payload?.new
            if (!row || row.user_id !== user.id) return
            if (!active) return
            setNotifications((prev) => [row, ...prev])
          } catch {}
        })
        .subscribe()
    }

    sub()
    // initial fetch
    fetchNotifications().catch(() => {})
    return () => {
      active = false
      if (channel) supabase.removeChannel(channel)
    }
  }, [fetchNotifications])

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications])

  return {
    notifications,
    unreadCount,
    loading,
    error,
    fetchNotifications,
    markAllRead,
    markRead,
  }
}

"use client"

import { useEffect, useCallback, useRef } from "react"
import { getSupabaseClient } from "@/lib/supabase"
import { RealtimeChannel } from "@supabase/supabase-js"

type RealtimeEvent = 'INSERT' | 'UPDATE' | 'DELETE' | '*'

interface UseRealtimeOptions {
  table: string
  schema?: string
  event?: RealtimeEvent
  filter?: string
  onInsert?: (payload: any) => void
  onUpdate?: (payload: any) => void
  onDelete?: (payload: any) => void
  onChange?: (payload: any) => void
}

export function useRealtime({
  table,
  schema = 'public',
  event = '*',
  filter,
  onInsert,
  onUpdate,
  onDelete,
  onChange,
}: UseRealtimeOptions) {
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    const supabase = getSupabaseClient()
    
    const channelName = `realtime:${table}:${filter || 'all'}`
    
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event,
          schema,
          table,
          ...(filter ? { filter } : {}),
        },
        (payload) => {
          // Call specific handlers based on event type
          if (payload.eventType === 'INSERT' && onInsert) {
            onInsert(payload)
          } else if (payload.eventType === 'UPDATE' && onUpdate) {
            onUpdate(payload)
          } else if (payload.eventType === 'DELETE' && onDelete) {
            onDelete(payload)
          }
          
          // Always call onChange if provided
          if (onChange) {
            onChange(payload)
          }
        }
      )
      .subscribe()

    channelRef.current = channel

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
      }
    }
  }, [table, schema, event, filter, onInsert, onUpdate, onDelete, onChange])

  return channelRef.current
}

// Hook for subscribing to task changes
export function useTaskRealtime(
  workspaceId: string | undefined,
  onTaskChange: () => void
) {
  useRealtime({
    table: 'tasks',
    filter: workspaceId ? `workspace_id=eq.${workspaceId}` : undefined,
    onChange: onTaskChange,
  })
}

// Hook for subscribing to workspace changes
export function useWorkspaceRealtime(
  orgId: string | undefined,
  onWorkspaceChange: () => void
) {
  useRealtime({
    table: 'workspaces',
    filter: orgId ? `org_id=eq.${orgId}` : undefined,
    onChange: onWorkspaceChange,
  })
}

// Hook for subscribing to comment changes
export function useCommentRealtime(
  taskId: string | undefined,
  onCommentChange: () => void
) {
  useRealtime({
    table: 'task_comments',
    filter: taskId ? `task_id=eq.${taskId}` : undefined,
    onChange: onCommentChange,
  })
}

// Hook for subscribing to activity changes
export function useActivityRealtime(
  orgId: string | undefined,
  onActivityChange: () => void
) {
  useRealtime({
    table: 'activity_log',
    filter: orgId ? `org_id=eq.${orgId}` : undefined,
    onInsert: onActivityChange,
  })
}

// Presence hook for showing online users
export function usePresence(channelName: string, userId: string, userData: any) {
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    const supabase = getSupabaseClient()
    
    const channel = supabase.channel(channelName, {
      config: {
        presence: {
          key: userId,
        },
      },
    })

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState()
        console.log('Presence sync:', state)
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        console.log('User joined:', key, newPresences)
      })
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        console.log('User left:', key, leftPresences)
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track(userData)
        }
      })

    channelRef.current = channel

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
      }
    }
  }, [channelName, userId, userData])

  return channelRef.current
}

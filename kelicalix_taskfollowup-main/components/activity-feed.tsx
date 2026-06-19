"use client"

import { useState, useEffect } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, CheckCircle, MessageSquare, UserPlus, FolderPlus, Edit, Trash2 } from "lucide-react"
import { formatDistanceToNow } from "date-fns"
import { getSupabaseClient } from "@/lib/supabase"
import Link from "next/link"

interface Activity {
  id: string
  org_id: string
  workspace_id: string | null
  task_id: string | null
  user_id: string
  action: string
  entity_type: string
  entity_id: string | null
  metadata: Record<string, any>
  created_at: string
  user_profiles: {
    id: string
    username: string
    full_name: string
    avatar_url?: string
  }
  tasks?: { id: string; title: string }
  workspaces?: { id: string; name: string }
}

interface ActivityFeedProps {
  orgId?: string
  workspaceId?: string
  limit?: number
  showTitle?: boolean
}

const actionIcons: Record<string, React.ReactNode> = {
  task_created: <FolderPlus className="h-4 w-4 text-green-500" />,
  task_updated: <Edit className="h-4 w-4 text-blue-500" />,
  task_completed: <CheckCircle className="h-4 w-4 text-green-500" />,
  task_deleted: <Trash2 className="h-4 w-4 text-red-500" />,
  comment_added: <MessageSquare className="h-4 w-4 text-purple-500" />,
  member_joined: <UserPlus className="h-4 w-4 text-blue-500" />,
  workspace_created: <FolderPlus className="h-4 w-4 text-green-500" />,
}

const actionLabels: Record<string, string> = {
  task_created: "created a task",
  task_updated: "updated a task",
  task_completed: "completed a task",
  task_deleted: "deleted a task",
  comment_added: "commented on",
  member_joined: "joined the organization",
  workspace_created: "created a workspace",
}

export function ActivityFeed({ orgId, workspaceId, limit = 20, showTitle = true }: ActivityFeedProps) {
  const [activities, setActivities] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchActivities()

    // Set up realtime subscription
    const supabase = getSupabaseClient()
    const channel = supabase
      .channel('activity-feed')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity_log',
        },
        () => {
          fetchActivities()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [orgId, workspaceId])

  const fetchActivities = async () => {
    try {
      const supabase = getSupabaseClient()
      const { data: { session } } = await supabase.auth.getSession()

      const params = new URLSearchParams()
      if (orgId) params.set('orgId', orgId)
      if (workspaceId) params.set('workspaceId', workspaceId)
      params.set('limit', limit.toString())

      const response = await fetch(`/api/activity?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      })

      const data = await response.json()
      if (data.activities) {
        setActivities(data.activities)
      }
    } catch (error) {
      console.error("Error fetching activities:", error)
    } finally {
      setLoading(false)
    }
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  const renderActivityContent = (activity: Activity) => {
    const userName = activity.user_profiles?.full_name || activity.user_profiles?.username || 'Someone'
    const actionLabel = actionLabels[activity.action] || activity.action
    const taskTitle = activity.tasks?.title
    const workspaceName = activity.workspaces?.name

    return (
      <span className="text-sm">
        <span className="font-medium">{userName}</span>{' '}
        {actionLabel}
        {taskTitle && (
          <>
            {' '}
            <Link 
              href={`/workspace/${activity.workspace_id}?task=${activity.task_id}`}
              className="font-medium text-primary hover:underline"
            >
              {taskTitle}
            </Link>
          </>
        )}
        {workspaceName && activity.action === 'workspace_created' && (
          <>
            {' '}
            <Link 
              href={`/workspace/${activity.workspace_id}`}
              className="font-medium text-primary hover:underline"
            >
              {workspaceName}
            </Link>
          </>
        )}
      </span>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  return (
    <Card>
      {showTitle && (
        <CardHeader>
          <CardTitle className="text-lg">Recent Activity</CardTitle>
        </CardHeader>
      )}
      <CardContent className={showTitle ? "" : "pt-6"}>
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No recent activity
          </p>
        ) : (
          <div className="space-y-4">
            {activities.map((activity) => (
              <div key={activity.id} className="flex gap-3">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={activity.user_profiles?.avatar_url} />
                  <AvatarFallback className="text-xs">
                    {getInitials(activity.user_profiles?.full_name || activity.user_profiles?.username || 'U')}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {actionIcons[activity.action] || <Edit className="h-4 w-4" />}
                    {renderActivityContent(activity)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

"use client"

import { useState, useEffect } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Loader2, CheckCircle, MessageSquare, UserPlus, Edit, Trash2, Clock, Flag, Calendar, Users, FileText } from "lucide-react"
import { formatDistanceToNow } from "date-fns"
import { getSupabaseClient } from "@/lib/supabase"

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
}

interface TaskActivityFeedProps {
  taskId: string
  maxHeight?: string
}

const actionIcons: Record<string, React.ReactNode> = {
  task_created: <FileText className="h-4 w-4 text-green-500" />,
  task_updated: <Edit className="h-4 w-4 text-blue-500" />,
  task_completed: <CheckCircle className="h-4 w-4 text-green-500" />,
  status_changed: <Flag className="h-4 w-4 text-amber-500" />,
  priority_changed: <Flag className="h-4 w-4 text-orange-500" />,
  due_date_changed: <Calendar className="h-4 w-4 text-purple-500" />,
  assignee_added: <UserPlus className="h-4 w-4 text-blue-500" />,
  assignee_removed: <Users className="h-4 w-4 text-red-500" />,
  comment_added: <MessageSquare className="h-4 w-4 text-purple-500" />,
  subtask_added: <FileText className="h-4 w-4 text-cyan-500" />,
  subtask_completed: <CheckCircle className="h-4 w-4 text-green-500" />,
  attachment_added: <FileText className="h-4 w-4 text-indigo-500" />,
}

const actionLabels: Record<string, string> = {
  task_created: "created this task",
  task_updated: "updated this task",
  task_completed: "marked this task as completed",
  status_changed: "changed the status",
  priority_changed: "changed the priority",
  due_date_changed: "changed the due date",
  assignee_added: "added an assignee",
  assignee_removed: "removed an assignee",
  comment_added: "added a comment",
  subtask_added: "added a subtask",
  subtask_completed: "completed a subtask",
  attachment_added: "added an attachment",
}

export function TaskActivityFeed({ taskId, maxHeight = "400px" }: TaskActivityFeedProps) {
  const [activities, setActivities] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!taskId) return
    
    fetchActivities()

    // Set up realtime subscription
    const supabase = getSupabaseClient()
    const channel = supabase
      .channel(`task-activity-${taskId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity_log',
          filter: `task_id=eq.${taskId}`,
        },
        () => {
          fetchActivities()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [taskId])

  const fetchActivities = async () => {
    try {
      setLoading(true)
      const supabase = getSupabaseClient()
      const { data: { session } } = await supabase.auth.getSession()

      const response = await fetch(`/api/activity?taskId=${taskId}&limit=50`, {
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      })

      const data = await response.json()
      if (data.activities) {
        setActivities(data.activities)
      }
    } catch (error) {
      console.error("Error fetching task activities:", error)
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

  const getActionDescription = (activity: Activity) => {
    const actionLabel = actionLabels[activity.action] || activity.action.replace(/_/g, ' ')
    let details = ''
    
    if (activity.metadata) {
      if (activity.action === 'status_changed' && activity.metadata.from && activity.metadata.to) {
        details = ` from "${activity.metadata.from}" to "${activity.metadata.to}"`
      } else if (activity.action === 'priority_changed' && activity.metadata.from && activity.metadata.to) {
        details = ` from "${activity.metadata.from}" to "${activity.metadata.to}"`
      } else if (activity.action === 'comment_added' && activity.metadata.content) {
        details = `: "${activity.metadata.content.substring(0, 50)}${activity.metadata.content.length > 50 ? '...' : ''}"`
      } else if (activity.action === 'subtask_added' && activity.metadata.title) {
        details = `: "${activity.metadata.title}"`
      }
    }
    
    return actionLabel + details
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (activities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Clock className="h-12 w-12 text-muted-foreground/30 mb-3" />
        <p className="text-sm font-medium text-muted-foreground">No activity yet</p>
        <p className="text-xs text-muted-foreground/70 mt-1">Activity will appear here as changes are made</p>
      </div>
    )
  }

  return (
    <ScrollArea style={{ maxHeight }} className="pr-4">
      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />
        
        <div className="space-y-4">
          {activities.map((activity, index) => (
            <div key={activity.id} className="relative flex gap-4 pl-2">
              {/* Timeline dot */}
              <div className="absolute left-[11px] top-2 w-3 h-3 rounded-full bg-background border-2 border-primary z-10" />
              
              {/* Avatar */}
              <div className="ml-6">
                <Avatar className="h-8 w-8 border-2 border-background shadow-sm">
                  <AvatarImage src={activity.user_profiles?.avatar_url} />
                  <AvatarFallback className="text-xs bg-primary/10">
                    {getInitials(activity.user_profiles?.full_name || activity.user_profiles?.username || 'U')}
                  </AvatarFallback>
                </Avatar>
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0 pb-4">
                <div className="flex items-start gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {actionIcons[activity.action] || <Edit className="h-4 w-4 text-muted-foreground" />}
                    <span className="text-sm">
                      <span className="font-medium">
                        {activity.user_profiles?.full_name || activity.user_profiles?.username || 'Someone'}
                      </span>{' '}
                      <span className="text-muted-foreground">
                        {getActionDescription(activity)}
                      </span>
                    </span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </ScrollArea>
  )
}

"use client"

import { useMemo, useState, useEffect } from "react"
import { CheckCircle2, Clock, RefreshCw, Video, Activity, Plus, TrendingUp, Folder, Bell } from "lucide-react"
import { format, isThisWeek, formatDistanceToNow } from "date-fns"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { TaskDetailModal, type TaskDetail } from "@/components/task-detail-modal"
import { useNotificationsApi, type NotificationRecord } from "@/hooks/use-notifications-api"
import { apiCall } from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getSupabaseClient } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"

interface RecentActivity {
  id: string
  type: 'new_task' | 'progress_update' | 'status_change' | 'task_completed'
  taskId: string
  taskTitle: string
  workspaceId: string
  workspaceName: string
  workspaceColor: string
  description: string
  timestamp: Date
  progress?: number
  oldStatus?: string
  newStatus?: string
}

export default function InboxPage() {
  const { notifications, unreadCount, fetchNotifications, markAllRead, markRead } = useNotificationsApi()
  const [selectedTask, setSelectedTask] = useState<TaskDetail | null>(null)
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([])
  const [loadingActivities, setLoadingActivities] = useState(true)
  const { user } = useAuth()
  const supabase = getSupabaseClient()

  const asDate = (iso: string) => new Date(iso)

  // Load recent activities from user's workspaces
  useEffect(() => {
    const loadRecentActivities = async () => {
      if (!user?.id) return
      setLoadingActivities(true)
      
      try {
        const currentOrgId = localStorage.getItem('current_org_id')
        if (!currentOrgId) return

        // Get user's workspaces (either as member or owner)
        const { data: workspaceMembers } = await supabase
          .from('workspace_members' as any)
          .select('workspace_id')
          .eq('user_id' as any, user.id as any)

        const { data: ownedWorkspaces } = await supabase
          .from('workspaces' as any)
          .select('id')
          .eq('created_by' as any, user.id as any)
          .eq('org_id' as any, currentOrgId as any)

        const workspaceIds = [
          ...(workspaceMembers || []).map((m: any) => m.workspace_id),
          ...(ownedWorkspaces || []).map((w: any) => w.id),
        ].filter((id, index, self) => self.indexOf(id) === index) // unique

        if (workspaceIds.length === 0) {
          setRecentActivities([])
          setLoadingActivities(false)
          return
        }

        // Get workspace details
        const { data: workspacesData } = await supabase
          .from('workspaces' as any)
          .select('id, name, color')
          .in('id' as any, workspaceIds as any)

        const workspaceMap = new Map((workspacesData || []).map((w: any) => [w.id, w]))

        // Get recent tasks (created in last 7 days)
        const sevenDaysAgo = new Date()
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

        const { data: recentTasks } = await supabase
          .from('tasks' as any)
          .select('id, title, workspace_id, created_at, status, progress, updated_at')
          .in('workspace_id' as any, workspaceIds as any)
          .gte('created_at' as any, sevenDaysAgo.toISOString() as any)
          .order('created_at' as any, { ascending: false })
          .limit(20)

        // Get recently updated tasks (updated in last 3 days, but not just created)
        const threeDaysAgo = new Date()
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3)

        const { data: updatedTasks } = await supabase
          .from('tasks' as any)
          .select('id, title, workspace_id, created_at, status, progress, updated_at')
          .in('workspace_id' as any, workspaceIds as any)
          .gte('updated_at' as any, threeDaysAgo.toISOString() as any)
          .order('updated_at' as any, { ascending: false })
          .limit(20)

        const activities: RecentActivity[] = []

        // Add new task activities
        for (const task of (recentTasks || [])) {
          const ws = workspaceMap.get(task.workspace_id)
          if (!ws) continue
          
          activities.push({
            id: `new-${task.id}`,
            type: 'new_task',
            taskId: task.id,
            taskTitle: task.title,
            workspaceId: task.workspace_id,
            workspaceName: ws.name,
            workspaceColor: ws.color || 'bg-gray-500',
            description: `New task created`,
            timestamp: new Date(task.created_at),
          })
        }

        // Add progress/status update activities
        for (const task of (updatedTasks || [])) {
          const ws = workspaceMap.get(task.workspace_id)
          if (!ws) continue
          
          // Skip if it's a brand new task (created same time as updated)
          const createdAt = new Date(task.created_at).getTime()
          const updatedAt = new Date(task.updated_at).getTime()
          if (Math.abs(updatedAt - createdAt) < 60000) continue // within 1 minute
          
          if (task.status === 'completed') {
            activities.push({
              id: `completed-${task.id}`,
              type: 'task_completed',
              taskId: task.id,
              taskTitle: task.title,
              workspaceId: task.workspace_id,
              workspaceName: ws.name,
              workspaceColor: ws.color || 'bg-gray-500',
              description: `Task completed`,
              timestamp: new Date(task.updated_at),
            })
          } else if (task.progress > 0) {
            activities.push({
              id: `progress-${task.id}`,
              type: 'progress_update',
              taskId: task.id,
              taskTitle: task.title,
              workspaceId: task.workspace_id,
              workspaceName: ws.name,
              workspaceColor: ws.color || 'bg-gray-500',
              description: `Progress updated to ${task.progress}%`,
              timestamp: new Date(task.updated_at),
              progress: task.progress,
            })
          }
        }

        // Sort by timestamp and deduplicate
        const uniqueActivities = activities
          .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
          .filter((activity, index, self) => 
            index === self.findIndex(a => a.taskId === activity.taskId && a.type === activity.type)
          )
          .slice(0, 15)

        setRecentActivities(uniqueActivities)
      } catch (e) {
        console.error('Error loading recent activities:', e)
      } finally {
        setLoadingActivities(false)
      }
    }

    loadRecentActivities()
  }, [user?.id, supabase])

  const handleNotificationClick = async (notification: NotificationRecord) => {
    await markRead(notification.id)
    if (notification.related_task_id) {
      const res = await apiCall<any>(`/api/tasks/${notification.related_task_id}`)
      const task = (res.success ? (res.data as any)?.task : null) || null
      if (task) {
        const td: TaskDetail = {
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          startDate: task.createdAt || task.created_at ? new Date(task.createdAt || task.created_at) : new Date(),
          dueDate: task.dueDate || task.due_date ? new Date(task.dueDate || task.due_date) : new Date(),
          members:
            task.task_assignees?.map((assignee: any) => ({
              id: assignee.user_profiles?.id || assignee.user_id,
              name: assignee.user_profiles?.username || assignee.user_profiles?.full_name || "Unknown",
              role: "member" as const,
              avatar: assignee.user_profiles?.avatar_url,
            })) || [],
          priority: task.priority,
          groupId: task.workspaceId || task.workspace_id,
          progress: task.progress,
          subtasks:
            task.subtasks?.map((subtask: any) => ({
              id: subtask.id,
              title: subtask.title,
              completed: subtask.status === "completed",
            })) || [],
          isMeeting: task.isMeeting || task.is_meeting,
          meetingLink: task.meetingLink || task.meeting_link,
        }
        setSelectedTask(td)
        setIsTaskModalOpen(true)
      }
    }
  }

  const thisWeekNotifications = useMemo(
    () => notifications.filter((n) => isThisWeek(asDate(n.created_at), { weekStartsOn: 0 })),
    [notifications],
  )
  const earlierNotifications = useMemo(
    () => notifications.filter((n) => !isThisWeek(asDate(n.created_at), { weekStartsOn: 0 })),
    [notifications],
  )

  const formatNotificationTime = (date: Date) => {
    const now = new Date()
    const diffInDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))

    if (diffInDays === 0) {
      return format(date, "h:mm a") // Today at 2:30 PM
    } else if (diffInDays === 1) {
      return "Yesterday"
    } else if (diffInDays < 7) {
      return format(date, "EEEE") // Monday, Tuesday, etc.
    } else {
      return format(date, "MMM d") // Mar 15
    }
  }

  const renderNotificationList = (notificationList: NotificationRecord[]) => {
    if (notificationList.length === 0) {
      return <p className="text-center text-muted-foreground py-4">No notifications</p>
    }

    return notificationList.map((notification) => (
      <div
        key={notification.id}
        className={`flex items-start justify-between rounded-lg border p-4 transition-colors ${
          !notification.read ? "bg-muted" : ""
        } ${(notification.type === "meeting" || notification.type === "reminder") ? "border-red-300 bg-red-50 dark:bg-red-950" : ""} cursor-pointer`}
        onClick={() => handleNotificationClick(notification)}
      >
        <div className="flex items-start gap-4">
          {notification.type === "task" || notification.type === "task_updated" ? (
            <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
          ) : notification.type === "mention" ? (
            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
              @
            </div>
          ) : notification.type === "meeting" || notification.type === "reminder" ? (
            <Video
              className={`h-5 w-5 ${notification.type === "meeting" ? "text-red-500" : "text-amber-500"} mt-0.5`}
            />
          ) : (
            <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
          )}
          <div>
            <p className={`${!notification.read ? "font-medium" : ""}`}>{notification.message}</p>
            <p className="text-xs text-muted-foreground">{formatNotificationTime(asDate(notification.created_at))}</p>
          </div>
        </div>
        {!notification.read && <div className="h-2 w-2 rounded-full bg-primary" />}
      </div>
    ))
  }

  const updateTaskStatus = async (_id: string, _status: "todo" | "inProgress" | "completed") => {}
  const updateTaskProgress = async (_id: string, _progress: number) => {}

  const getActivityIcon = (type: RecentActivity['type']) => {
    switch (type) {
      case 'new_task':
        return <Plus className="h-4 w-4 text-green-500" />
      case 'task_completed':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />
      case 'progress_update':
        return <TrendingUp className="h-4 w-4 text-blue-500" />
      default:
        return <Activity className="h-4 w-4 text-muted-foreground" />
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Inbox</h1>
        <div className="flex items-center gap-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="icon" onClick={() => fetchNotifications()}>
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Refresh notifications</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Button variant="outline" onClick={() => markAllRead()} disabled={unreadCount === 0}>
            Mark all as read
          </Button>
        </div>
      </div>

      {notifications.some((n) => n.type === "meeting" && !n.read) && (
        <Alert variant="destructive" className="bg-red-50 dark:bg-red-950 border-red-300">
          <Video className="h-4 w-4" />
          <AlertTitle>Meeting Starting Soon!</AlertTitle>
          <AlertDescription>
            You have a meeting starting in less than 15 minutes. Please prepare to join.
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="notifications" className="space-y-4">
        <TabsList>
          <TabsTrigger value="notifications" className="gap-2">
            <Bell className="h-4 w-4" />
            Notifications
            {unreadCount > 0 && (
              <Badge variant="destructive" className="ml-1 h-5 px-1.5">
                {unreadCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="recent" className="gap-2">
            <Activity className="h-4 w-4" />
            Recent Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
              <CardDescription>Stay updated with your tasks and mentions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {notifications.length === 0 ? (
                <div className="text-center py-8">
                  <Bell className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                  <p className="text-muted-foreground">No notifications yet</p>
                  <p className="text-sm text-muted-foreground/70">You'll see updates here when something happens</p>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    <h3 className="text-sm font-medium text-muted-foreground">This Week</h3>
                    <div className="space-y-2">{renderNotificationList(thisWeekNotifications)}</div>
                  </div>

                  {earlierNotifications.length > 0 && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-medium text-muted-foreground">Earlier</h3>
                      <div className="space-y-2">{renderNotificationList(earlierNotifications)}</div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recent">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest updates from your workspaces</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingActivities ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : recentActivities.length === 0 ? (
                <div className="text-center py-8">
                  <Activity className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                  <p className="text-muted-foreground">No recent activity</p>
                  <p className="text-sm text-muted-foreground/70">Activity from your workspaces will appear here</p>
                </div>
              ) : (
                <ScrollArea className="h-[400px] pr-4">
                  <div className="space-y-3">
                    {recentActivities.map((activity) => (
                      <div
                        key={activity.id}
                        className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
                        onClick={async () => {
                          const res = await apiCall<any>(`/api/tasks/${activity.taskId}`)
                          const task = (res.success ? (res.data as any)?.task : null) || null
                          if (task) {
                            const td: TaskDetail = {
                              id: task.id,
                              title: task.title,
                              description: task.description,
                              status: task.status,
                              startDate: task.created_at ? new Date(task.created_at) : new Date(),
                              dueDate: task.due_date ? new Date(task.due_date) : new Date(),
                              members: task.task_assignees?.map((a: any) => ({
                                id: a.user_profiles?.id || a.user_id,
                                name: a.user_profiles?.full_name || a.user_profiles?.username || 'Unknown',
                                role: 'member' as const,
                                avatar: a.user_profiles?.avatar_url,
                              })) || [],
                              priority: task.priority || 'normal',
                              groupId: task.workspace_id,
                              progress: task.progress || 0,
                              isMeeting: task.is_meeting || false,
                              meetingLink: task.meeting_link,
                            }
                            setSelectedTask(td)
                            setIsTaskModalOpen(true)
                          }
                        }}
                      >
                        <div className="mt-0.5">
                          {getActivityIcon(activity.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium truncate">{activity.taskTitle}</span>
                            {activity.type === 'task_completed' && (
                              <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                                Completed
                              </Badge>
                            )}
                            {activity.type === 'new_task' && (
                              <Badge variant="secondary" className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                                New
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <div className={`h-2 w-2 rounded-full ${activity.workspaceColor}`} />
                              <span>{activity.workspaceName}</span>
                            </div>
                            <span>•</span>
                            <span>{activity.description}</span>
                          </div>
                          {activity.progress !== undefined && activity.type === 'progress_update' && (
                            <div className="mt-2 w-full bg-muted rounded-full h-1.5">
                              <div 
                                className="bg-primary h-1.5 rounded-full transition-all" 
                                style={{ width: `${activity.progress}%` }}
                              />
                            </div>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDistanceToNow(activity.timestamp, { addSuffix: true })}
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <TaskDetailModal
        task={selectedTask}
        open={isTaskModalOpen}
        onOpenChange={setIsTaskModalOpen}
        onStatusChange={updateTaskStatus}
        onProgressChange={updateTaskProgress}
      />
    </div>
  )
}

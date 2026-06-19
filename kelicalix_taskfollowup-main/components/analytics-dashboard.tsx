"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  BarChart3, 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  Users,
  Calendar,
  AlertTriangle,
  Loader2
} from "lucide-react"
import { getSupabaseClient } from "@/lib/supabase"
import { format, subDays, startOfWeek, endOfWeek, eachDayOfInterval } from "date-fns"

interface AnalyticsDashboardProps {
  orgId?: string
  workspaceId?: string
}

interface TaskStats {
  total: number
  completed: number
  inProgress: number
  todo: number
  overdue: number
  completionRate: number
}

interface MemberStats {
  userId: string
  name: string
  avatar?: string
  tasksCompleted: number
  tasksAssigned: number
  completionRate: number
}

export function AnalyticsDashboard({ orgId, workspaceId }: AnalyticsDashboardProps) {
  const [loading, setLoading] = useState(true)
  const [taskStats, setTaskStats] = useState<TaskStats>({
    total: 0,
    completed: 0,
    inProgress: 0,
    todo: 0,
    overdue: 0,
    completionRate: 0,
  })
  const [memberStats, setMemberStats] = useState<MemberStats[]>([])
  const [weeklyData, setWeeklyData] = useState<{ day: string; completed: number; created: number }[]>([])

  useEffect(() => {
    fetchAnalytics()
  }, [orgId, workspaceId])

  const fetchAnalytics = async () => {
    setLoading(true)
    try {
      const supabase = getSupabaseClient()
      const { data: { session } } = await supabase.auth.getSession()
      
      if (!session) return

      // Fetch tasks
      let query = supabase.from('tasks').select(`
        id,
        status,
        priority,
        due_date,
        created_at,
        created_by,
        workspace_id,
        workspaces!inner(org_id),
        task_assignees(
          user_id,
          user_profiles(id, full_name, username, avatar_url)
        )
      `)

      if (workspaceId) {
        query = query.eq('workspace_id', workspaceId)
      } else if (orgId) {
        query = query.eq('workspaces.org_id', orgId)
      }

      const { data: tasks, error } = await query

      if (error) {
        console.error('Error fetching tasks:', error)
        return
      }

      // Calculate task stats
      const now = new Date()
      const completed = tasks?.filter(t => t.status === 'done').length || 0
      const inProgress = tasks?.filter(t => t.status === 'in_progress').length || 0
      const todo = tasks?.filter(t => t.status === 'todo').length || 0
      const overdue = tasks?.filter(t => 
        t.due_date && 
        new Date(t.due_date) < now && 
        t.status !== 'done'
      ).length || 0
      const total = tasks?.length || 0

      setTaskStats({
        total,
        completed,
        inProgress,
        todo,
        overdue,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      })

      // Calculate member stats
      const memberMap = new Map<string, MemberStats>()
      
      tasks?.forEach(task => {
        task.task_assignees?.forEach((assignee: any) => {
          const userId = assignee.user_id
          const profile = assignee.user_profiles
          
          if (!memberMap.has(userId)) {
            memberMap.set(userId, {
              userId,
              name: profile?.full_name || profile?.username || 'Unknown',
              avatar: profile?.avatar_url,
              tasksCompleted: 0,
              tasksAssigned: 0,
              completionRate: 0,
            })
          }
          
          const stats = memberMap.get(userId)!
          stats.tasksAssigned++
          if (task.status === 'done') {
            stats.tasksCompleted++
          }
        })
      })

      const memberStatsArray = Array.from(memberMap.values()).map(m => ({
        ...m,
        completionRate: m.tasksAssigned > 0 ? Math.round((m.tasksCompleted / m.tasksAssigned) * 100) : 0,
      })).sort((a, b) => b.tasksCompleted - a.tasksCompleted)

      setMemberStats(memberStatsArray)

      // Calculate weekly data
      const weekStart = startOfWeek(now)
      const weekEnd = endOfWeek(now)
      const days = eachDayOfInterval({ start: weekStart, end: weekEnd })

      const weekly = days.map(day => {
        const dayStr = format(day, 'yyyy-MM-dd')
        const completed = tasks?.filter(t => 
          t.status === 'done' && 
          format(new Date(t.created_at), 'yyyy-MM-dd') === dayStr
        ).length || 0
        const created = tasks?.filter(t => 
          format(new Date(t.created_at), 'yyyy-MM-dd') === dayStr
        ).length || 0

        return {
          day: format(day, 'EEE'),
          completed,
          created,
        }
      })

      setWeeklyData(weekly)
    } catch (error) {
      console.error('Error fetching analytics:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tasks</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{taskStats.total}</div>
            <p className="text-xs text-muted-foreground">
              Across all workspaces
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{taskStats.completed}</div>
            <Progress value={taskStats.completionRate} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-1">
              {taskStats.completionRate}% completion rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <Clock className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{taskStats.inProgress}</div>
            <p className="text-xs text-muted-foreground">
              Currently being worked on
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500">{taskStats.overdue}</div>
            <p className="text-xs text-muted-foreground">
              Past due date
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Weekly Chart */}
      <Card>
        <CardHeader>
          <CardTitle>This Week</CardTitle>
          <CardDescription>Tasks created and completed this week</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-2 h-32">
            {weeklyData.map((day, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full flex gap-1 justify-center items-end h-24">
                  <div 
                    className="w-3 bg-blue-500 rounded-t"
                    style={{ height: `${Math.max(day.created * 10, 4)}px` }}
                    title={`${day.created} created`}
                  />
                  <div 
                    className="w-3 bg-green-500 rounded-t"
                    style={{ height: `${Math.max(day.completed * 10, 4)}px` }}
                    title={`${day.completed} completed`}
                  />
                </div>
                <span className="text-xs text-muted-foreground">{day.day}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-center gap-4 mt-4 text-xs">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-blue-500 rounded" />
              <span>Created</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-green-500 rounded" />
              <span>Completed</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Team Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Team Performance
          </CardTitle>
          <CardDescription>Task completion by team member</CardDescription>
        </CardHeader>
        <CardContent>
          {memberStats.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No task assignments yet
            </p>
          ) : (
            <div className="space-y-4">
              {memberStats.slice(0, 10).map((member) => (
                <div key={member.userId} className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">
                    {member.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium truncate">{member.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {member.tasksCompleted}/{member.tasksAssigned} tasks
                      </span>
                    </div>
                    <Progress value={member.completionRate} className="h-2" />
                  </div>
                  <span className="text-sm font-medium w-12 text-right">
                    {member.completionRate}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

"use client"

import { useState, useEffect } from "react"
import { 
  Users, 
  CheckCircle2, 
  Clock, 
  TrendingUp,
  Search,
  Loader2,
  Award,
  Target,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react"
import { format, subDays } from "date-fns"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "sonner"
import { getSupabaseClient } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"

interface MemberContribution {
  user_id: string
  full_name: string
  username: string
  email: string
  avatar_url?: string
  role: string
  total_tasks: number
  completed_tasks: number
  in_progress_tasks: number
  workspaces_count: number
  completion_rate: number
  last_activity?: string
}

export default function AdminContributionsPage() {
  const { user } = useAuth()
  const supabase = getSupabaseClient()
  
  const [members, setMembers] = useState<MemberContribution[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [sortBy, setSortBy] = useState<'tasks' | 'completed' | 'rate'>('completed')
  const [timeRange, setTimeRange] = useState<'week' | 'month' | 'all'>('month')
  const [stats, setStats] = useState({
    totalMembers: 0,
    avgCompletion: 0,
    topPerformer: '',
    totalCompleted: 0,
  })

  useEffect(() => {
    loadContributions()
  }, [timeRange])

  const loadContributions = async () => {
    setLoading(true)
    try {
      const orgId = localStorage.getItem('current_org_id')
      if (!orgId) return

      // Get all org members
      const { data: orgMembers, error: membersError } = await supabase
        .from('org_members' as any)
        .select('user_id, role')
        .eq('org_id' as any, orgId as any)

      if (membersError) throw membersError

      // Fetch user profiles separately
      const userIds = (orgMembers || []).map((m: any) => m.user_id)
      const { data: profiles } = await supabase
        .from('user_profiles' as any)
        .select('id, full_name, username, email, avatar_url')
        .in('id' as any, userIds as any)
      
      const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]))

      // Calculate time range filter
      let fromDate: Date | null = null
      if (timeRange === 'week') {
        fromDate = subDays(new Date(), 7)
      } else if (timeRange === 'month') {
        fromDate = subDays(new Date(), 30)
      }

      const contributions: MemberContribution[] = []
      let totalCompleted = 0

      for (const member of (orgMembers || []) as any[]) {
        const userId = member.user_id
        const profile = profileMap.get(userId)

        // Get task assignments for this user
        const { data: assignmentRows } = await supabase
          .from('task_assignees' as any)
          .select('task_id')
          .eq('user_id' as any, userId as any)

        const taskIds = (assignmentRows || []).map((a: any) => a.task_id)
        
        let userTasks: any[] = []
        if (taskIds.length > 0) {
          let taskQuery = supabase
            .from('tasks' as any)
            .select('id, status, created_at, updated_at')
            .in('id' as any, taskIds as any)
          
          if (fromDate) {
            taskQuery = taskQuery.gte('created_at' as any, fromDate.toISOString() as any)
          }
          
          const { data: tasksData } = await taskQuery
          userTasks = tasksData || []
        }

        const totalTasks = userTasks.length
        const completedTasks = userTasks.filter((t: any) => t.status === 'completed').length
        const inProgressTasks = userTasks.filter((t: any) => t.status === 'in_progress').length
        const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

        totalCompleted += completedTasks

        // Get workspace count
        const { count: wsCount } = await supabase
          .from('workspace_members' as any)
          .select('*', { count: 'exact', head: true })
          .eq('user_id' as any, userId as any)

        // Get last activity
        const lastTask = userTasks
          .sort((a: any, b: any) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())[0]

        contributions.push({
          user_id: userId,
          full_name: profile?.full_name || profile?.username || 'Unknown',
          username: profile?.username || '',
          email: profile?.email || '',
          avatar_url: profile?.avatar_url,
          role: member.role,
          total_tasks: totalTasks,
          completed_tasks: completedTasks,
          in_progress_tasks: inProgressTasks,
          workspaces_count: wsCount || 0,
          completion_rate: completionRate,
          last_activity: lastTask?.updated_at,
        })
      }

      // Sort contributions
      contributions.sort((a, b) => {
        if (sortBy === 'tasks') return b.total_tasks - a.total_tasks
        if (sortBy === 'completed') return b.completed_tasks - a.completed_tasks
        return b.completion_rate - a.completion_rate
      })

      // Calculate stats
      const avgCompletion = contributions.length > 0
        ? Math.round(contributions.reduce((sum, m) => sum + m.completion_rate, 0) / contributions.length)
        : 0
      const topPerformer = contributions.length > 0 ? contributions[0].full_name : ''

      setMembers(contributions)
      setStats({
        totalMembers: contributions.length,
        avgCompletion,
        topPerformer,
        totalCompleted,
      })
    } catch (e) {
      console.error('Error loading contributions:', e)
      toast.error('Failed to load member contributions')
    } finally {
      setLoading(false)
    }
  }

  const filteredMembers = members.filter(m =>
    m.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.email.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'owner': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
      case 'admin': return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Member Contributions</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Analyze member activity and task completion across the organization</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { icon: <Users className="h-4 w-4" />, value: stats.totalMembers, label: "Total Members", color: "text-blue-500", bg: "bg-blue-500/10", isText: false },
          { icon: <CheckCircle2 className="h-4 w-4" />, value: stats.totalCompleted, label: "Tasks Completed", color: "text-emerald-500", bg: "bg-emerald-500/10", isText: false },
          { icon: <Target className="h-4 w-4" />, value: `${stats.avgCompletion}%`, label: "Avg Completion", color: "text-violet-500", bg: "bg-violet-500/10", isText: false },
          { icon: <Award className="h-4 w-4" />, value: stats.topPerformer || '-', label: "Top Performer", color: "text-amber-500", bg: "bg-amber-500/10", isText: true },
        ].map((stat) => (
          <Card key={stat.label} className="shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className={`p-2 rounded-lg ${stat.bg} ${stat.color} w-fit mb-3`}>{stat.icon}</div>
              <p className={`${stat.isText ? 'text-base truncate' : 'text-2xl'} font-bold tracking-tight ${stat.color}`}>{stat.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Members Table */}
      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <TrendingUp className="h-5 w-5 text-emerald-500" />
              </div>
              <div>
                <CardTitle className="text-lg">Member Activity</CardTitle>
                <CardDescription>Individual contribution metrics</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Select value={timeRange} onValueChange={(v: any) => setTimeRange(v)}>
                <SelectTrigger className="w-32 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="week">Last 7 days</SelectItem>
                  <SelectItem value="month">Last 30 days</SelectItem>
                  <SelectItem value="all">All time</SelectItem>
                </SelectContent>
              </Select>
              <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                <SelectTrigger className="w-36 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="completed">Most Completed</SelectItem>
                  <SelectItem value="tasks">Most Tasks</SelectItem>
                  <SelectItem value="rate">Completion Rate</SelectItem>
                </SelectContent>
              </Select>
              <div className="relative w-48">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-9"
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No members found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Workspaces</TableHead>
                  <TableHead>Tasks</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>In Progress</TableHead>
                  <TableHead>Completion Rate</TableHead>
                  <TableHead>Last Activity</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMembers.map((member, index) => (
                  <TableRow key={member.user_id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {index < 3 && member.completed_tasks > 0 && (
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                            index === 0 ? 'bg-yellow-100 text-yellow-700' :
                            index === 1 ? 'bg-gray-100 text-gray-700' :
                            'bg-orange-100 text-orange-700'
                          }`}>
                            {index + 1}
                          </div>
                        )}
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={member.avatar_url} />
                          <AvatarFallback className="text-xs">
                            {getInitials(member.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{member.full_name}</p>
                          <p className="text-xs text-muted-foreground">{member.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getRoleBadgeColor(member.role)}>
                        {member.role}
                      </Badge>
                    </TableCell>
                    <TableCell>{member.workspaces_count}</TableCell>
                    <TableCell>{member.total_tasks}</TableCell>
                    <TableCell>
                      <span className="text-green-600 font-medium">{member.completed_tasks}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-yellow-600">{member.in_progress_tasks}</span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 w-28">
                        <Progress value={member.completion_rate} className="h-2" />
                        <span className="text-xs text-muted-foreground w-10">
                          {member.completion_rate}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {member.last_activity 
                        ? format(new Date(member.last_activity), 'MMM d, h:mm a')
                        : '-'
                      }
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

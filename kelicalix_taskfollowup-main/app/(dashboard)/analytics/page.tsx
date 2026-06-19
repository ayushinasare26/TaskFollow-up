"use client"

import { useState, useMemo } from "react"
import { format, subMonths } from "date-fns"
import {
  BarChart, Clock, TrendingUp, Users, Activity, CheckCircle2, AlertCircle, Target,
  Loader2, Zap, PieChart as PieChartIcon, LineChart as LineChartIcon
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { useAnalyticsUser } from "@/hooks/use-analytics-user"
import { useWorkspacesApi } from "@/hooks/use-workspaces-api"
import { Bar, Pie, Line } from "@/components/ui/chart"

export default function AnalyticsPage() {
  const [selectedTimeRange, setSelectedTimeRange] = useState<string>("all")
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>("all")
  const { workspaces } = useWorkspacesApi()

  // Compute API date range
  const fromIso = useMemo(() => {
    const now = new Date()
    if (selectedTimeRange === 'week') return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
    if (selectedTimeRange === 'month') return subMonths(now, 1).toISOString()
    if (selectedTimeRange === 'quarter') return subMonths(now, 3).toISOString()
    return undefined
  }, [selectedTimeRange])

  const { data: uaData, loading: uaLoading, error: uaError } = useAnalyticsUser({
    from: fromIso,
    workspaceId: selectedWorkspace !== 'all' ? selectedWorkspace : undefined,
  })

  // Derived data from API response
  const kpis = uaData?.kpis
  const total = kpis?.total ?? 0
  const completed = kpis?.completed ?? 0
  const inProgress = kpis?.inProgress ?? 0
  const todo = kpis?.todo ?? 0
  const overdue = kpis?.overdue ?? 0
  const onTimeRate = kpis?.onTimeRate
  const avgProgress = kpis?.avgProgress ?? 0
  const avgCompletionHours = kpis?.avgCompletionHours
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0

  // Status distribution from API
  const statusChartData = useMemo(() => {
    if (!uaData?.distributions.status) return []
    const colorMap: Record<string, string> = {
      todo: '#3b82f6',
      inProgress: '#f59e0b',
      completed: '#22c55e',
    }
    return uaData.distributions.status.map((d) => ({
      name: d.name === 'todo' ? 'To Do' : d.name === 'inProgress' ? 'In Progress' : d.name === 'completed' ? 'Completed' : d.name,
      value: d.value,
      color: colorMap[d.name] || '#8b5cf6',
    }))
  }, [uaData])

  // Priority distribution from API
  const priorityChartData = useMemo(() => {
    if (!uaData?.distributions.priority) return []
    const colorMap: Record<string, string> = {
      high: '#ef4444',
      normal: '#3b82f6',
      low: '#22c55e',
    }
    return uaData.distributions.priority.map((d) => ({
      name: d.name.charAt(0).toUpperCase() + d.name.slice(1),
      value: d.value,
      color: colorMap[d.name] || '#8b5cf6',
    }))
  }, [uaData])

  // Activity trend (created vs completed per day) from API series
  const activityTrendData = useMemo(() => {
    if (!uaData?.series) return []
    const cMap = new Map<string, number>()
    const dMap = new Map<string, number>()
    for (const p of (uaData.series.created || [])) cMap.set(p.date, (p.count || 0))
    for (const p of (uaData.series.completed || [])) dMap.set(p.date, (p.count || 0))
    const allDates = Array.from(new Set([...Array.from(cMap.keys()), ...Array.from(dMap.keys())])).sort()
    return allDates.slice(-14).map((date) => ({
      name: format(new Date(date), 'MMM d'),
      created: cMap.get(date) || 0,
      completed: dMap.get(date) || 0,
    }))
  }, [uaData])

  // Cumulative trend for area chart
  const cumulativeTrendData = useMemo(() => {
    if (!uaData?.series) return []
    const cMap = new Map<string, number>()
    const dMap = new Map<string, number>()
    for (const p of (uaData.series.created || [])) cMap.set(p.date, (p.count || 0))
    for (const p of (uaData.series.completed || [])) dMap.set(p.date, (p.count || 0))
    const allDates = Array.from(new Set([...Array.from(cMap.keys()), ...Array.from(dMap.keys())])).sort()
    let cumCreated = 0
    let cumCompleted = 0
    return allDates.map((date) => {
      cumCreated += cMap.get(date) || 0
      cumCompleted += dMap.get(date) || 0
      return {
        name: format(new Date(date), 'MMM d'),
        'Total Created': cumCreated,
        'Total Completed': cumCompleted,
      }
    })
  }, [uaData])

  // Empty state
  const hasData = total > 0

  return (
    <div className="space-y-8 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground text-sm mt-1">Your tasks and productivity at a glance</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={selectedTimeRange} onValueChange={setSelectedTimeRange}>
            <SelectTrigger className="w-[140px] h-9 text-sm">
              <SelectValue placeholder="Time range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Last Week</SelectItem>
              <SelectItem value="month">Last Month</SelectItem>
              <SelectItem value="quarter">Last Quarter</SelectItem>
              <SelectItem value="all">All Time</SelectItem>
            </SelectContent>
          </Select>
          <Select value={selectedWorkspace} onValueChange={setSelectedWorkspace}>
            <SelectTrigger className="w-[180px] h-9 text-sm">
              <SelectValue placeholder="Workspace" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Workspaces</SelectItem>
              {(workspaces || []).map((ws: any) => (
                <SelectItem key={ws.id} value={String(ws.id)}>
                  {ws.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Loading */}
      {uaLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Error */}
      {uaError && !uaLoading && (
        <Card>
          <CardContent className="py-10 text-center">
            <AlertCircle className="h-8 w-8 text-destructive mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{uaError}</p>
          </CardContent>
        </Card>
      )}

      {/* Main content — only show when not loading */}
      {!uaLoading && !uaError && (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "Total Tasks", value: total, icon: BarChart, color: "text-blue-500", bg: "bg-blue-500/10" },
              { label: "Completed", value: completed, icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-500/10" },
              { label: "In Progress", value: inProgress, icon: Activity, color: "text-amber-500", bg: "bg-amber-500/10" },
              { label: "To Do", value: todo, icon: Clock, color: "text-slate-500", bg: "bg-slate-500/10" },
              { label: "Overdue", value: overdue, icon: AlertCircle, color: "text-red-500", bg: "bg-red-500/10" },
              { label: "Avg Progress", value: `${avgProgress}%`, icon: Zap, color: "text-violet-500", bg: "bg-violet-500/10" },
            ].map((kpi) => (
              <Card key={kpi.label}>
                <CardContent className="p-4 flex flex-col gap-2">
                  <div className={`p-2 rounded-lg ${kpi.bg} w-fit`}>
                    <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
                  </div>
                  <div>
                    <p className="text-2xl font-bold tracking-tight">{kpi.value}</p>
                    <p className="text-xs text-muted-foreground">{kpi.label}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Completion rate + On-time rate + Avg completion time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-medium text-muted-foreground">Completion Rate</p>
                  <Target className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="text-3xl font-bold">{completionRate}%</p>
                <Progress value={completionRate} className="h-2 mt-3" />
                <p className="text-xs text-muted-foreground mt-2">{completed} of {total} tasks completed</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-medium text-muted-foreground">On-time Rate</p>
                  <TrendingUp className="h-4 w-4 text-blue-500" />
                </div>
                <p className="text-3xl font-bold">{onTimeRate !== null && onTimeRate !== undefined ? `${onTimeRate}%` : '—'}</p>
                <Progress value={onTimeRate ?? 0} className="h-2 mt-3" />
                <p className="text-xs text-muted-foreground mt-2">
                  {onTimeRate !== null && onTimeRate !== undefined
                    ? 'Percentage of tasks completed before their due date'
                    : 'No completed tasks with due dates yet'}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-medium text-muted-foreground">Avg Completion Time</p>
                  <Clock className="h-4 w-4 text-violet-500" />
                </div>
                <p className="text-3xl font-bold">
                  {avgCompletionHours !== null && avgCompletionHours !== undefined
                    ? avgCompletionHours < 24
                      ? `${avgCompletionHours}h`
                      : `${Math.round(avgCompletionHours / 24)}d`
                    : '—'}
                </p>
                <p className="text-xs text-muted-foreground mt-4">
                  {avgCompletionHours !== null && avgCompletionHours !== undefined
                    ? 'Average time from creation to completion'
                    : 'No completed tasks to measure yet'}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 1: Status Donut + Priority Donut + Activity Bar */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <PieChartIcon className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-sm font-semibold">Status Breakdown</CardTitle>
                </div>
                <CardDescription className="text-xs">Tasks by current status</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                {statusChartData.length > 0 && statusChartData.some(d => d.value > 0) ? (
                  <Pie
                    data={statusChartData}
                    nameField="name"
                    valueField="value"
                    colorField="color"
                    innerRadius={40}
                    outerRadius={75}
                    legend
                  />
                ) : (
                  <div className="h-full flex items-center justify-center">
                    <p className="text-sm text-muted-foreground">No tasks yet</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-sm font-semibold">Priority Breakdown</CardTitle>
                </div>
                <CardDescription className="text-xs">Tasks by priority level</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                {priorityChartData.length > 0 && priorityChartData.some(d => d.value > 0) ? (
                  <Pie
                    data={priorityChartData}
                    nameField="name"
                    valueField="value"
                    colorField="color"
                    innerRadius={40}
                    outerRadius={75}
                    legend
                  />
                ) : (
                  <div className="h-full flex items-center justify-center">
                    <p className="text-sm text-muted-foreground">No tasks yet</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart className="h-4 w-4 text-muted-foreground" />
                    <CardTitle className="text-sm font-semibold">Daily Activity</CardTitle>
                  </div>
                  <Badge variant="outline" className="text-[10px] h-5">
                    {selectedTimeRange === 'week' ? '7d' : selectedTimeRange === 'month' ? '30d' : selectedTimeRange === 'quarter' ? '90d' : 'All'}
                  </Badge>
                </div>
                <CardDescription className="text-xs">Tasks created vs completed per day</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                {activityTrendData.length > 0 ? (
                  <Bar
                    data={activityTrendData}
                    xField="name"
                    yFields={["created", "completed"]}
                    colors={["#3b82f6", "#22c55e"]}
                    legend
                    stacked={false}
                  />
                ) : (
                  <div className="h-full flex items-center justify-center">
                    <p className="text-sm text-muted-foreground">No activity data yet</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 2: Cumulative trend (area) */}
          {cumulativeTrendData.length > 1 && (
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <LineChartIcon className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-sm font-semibold">Cumulative Progress</CardTitle>
                </div>
                <CardDescription className="text-xs">Running total of tasks created and completed over time</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <Line
                  data={cumulativeTrendData}
                  xField="name"
                  yFields={["Total Created", "Total Completed"]}
                  colors={["#3b82f6", "#22c55e"]}
                  legend
                  area
                  grid
                />
              </CardContent>
            </Card>
          )}

          {/* Status detail cards */}
          {hasData && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {statusChartData.map((item) => {
                const pct = total > 0 ? Math.round((item.value / total) * 100) : 0
                return (
                  <Card key={item.name}>
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                          <span className="text-sm font-medium">{item.name}</span>
                        </div>
                        <Badge variant="secondary" className="text-xs">{pct}%</Badge>
                      </div>
                      <p className="text-3xl font-bold">{item.value}</p>
                      <Progress value={pct} className="h-1.5 mt-3" />
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}

          {/* Priority detail cards */}
          {hasData && priorityChartData.some(d => d.value > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {priorityChartData.map((item) => {
                const pct = total > 0 ? Math.round((item.value / total) * 100) : 0
                return (
                  <Card key={item.name}>
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                          <span className="text-sm font-medium">{item.name} Priority</span>
                        </div>
                        <Badge variant="secondary" className="text-xs">{pct}%</Badge>
                      </div>
                      <p className="text-3xl font-bold">{item.value}</p>
                      <Progress value={pct} className="h-1.5 mt-3" />
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}

          {/* Empty state when no data */}
          {!hasData && (
            <Card>
              <CardContent className="py-16 text-center">
                <BarChart className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-1">No analytics data yet</h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Create tasks in your workspaces and they will appear here. Try selecting &quot;All Time&quot; or a different workspace.
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

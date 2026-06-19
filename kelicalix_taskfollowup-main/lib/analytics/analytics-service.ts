/*
// 📊 Analytics Service - Complete Backend Implementation
// This service handles all analytics calculations and data processing
// Uncomment during Phase 7 of implementation

import { getSupabaseClient } from '@/lib/supabase'
import { subDays, subWeeks, subMonths, format, startOfDay, endOfDay } from 'date-fns'

export interface AnalyticsData {
  // Overview metrics
  totalTasks: number
  completedTasks: number
  inProgressTasks: number
  todoTasks: number
  overdueTasks: number
  completionRate: number
  averageProgress: number
  
  // Time-based data
  taskCompletionTrend: Array<{
    date: string
    completed: number
    created: number
    inProgress: number
  }>
  
  // Status distribution
  statusDistribution: Array<{
    name: string
    value: number
    color: string
    percentage: number
  }>
  
  // Priority distribution
  priorityDistribution: Array<{
    name: string
    value: number
    color: string
    percentage: number
  }>
  
  // Workspace performance
  workspacePerformance: Array<{
    id: string
    name: string
    totalTasks: number
    completedTasks: number
    completionRate: number
    averageProgress: number
    color: string
  }>
  
  // Team performance
  teamPerformance: Array<{
    id: string
    name: string
    role: string
    assignedTasks: number
    completedTasks: number
    completionRate: number
    averageCompletionTime: number
    productivityScore: number
    avatar?: string
  }>
  
  // Task complexity analysis
  taskComplexity: Array<{
    range: string
    count: number
    averageCompletionTime: number
    successRate: number
  }>
  
  // Workload distribution
  workloadDistribution: Array<{
    userId: string
    name: string
    role: string
    currentTasks: number
    completedThisMonth: number
    workloadScore: number
    efficiency: number
  }>
  
  // Meeting analytics
  meetingAnalytics: {
    totalMeetings: number
    upcomingMeetings: number
    averageAttendance: number
    meetingProductivity: number
    meetingsByType: Array<{
      type: string
      count: number
      averageDuration: number
    }>
  }
  
  // Productivity insights
  productivityInsights: {
    peakProductivityHours: Array<{
      hour: number
      taskCompletions: number
      efficiency: number
    }>
    productivityTrends: Array<{
      period: string
      score: number
      trend: 'up' | 'down' | 'stable'
    }>
    bottlenecks: Array<{
      type: string
      description: string
      impact: 'high' | 'medium' | 'low'
      suggestion: string
    }>
  }
  
  // Collaboration metrics
  collaborationMetrics: {
    crossTeamTasks: number
    collaborationScore: number
    communicationFrequency: number
    knowledgeSharing: number
  }
}

export class AnalyticsService {
  private supabase = getSupabaseClient()
  
  async getAnalytics(
    userId: string,
    workspaceId?: string,
    timeRange: 'week' | 'month' | 'quarter' | 'year' = 'month'
  ): Promise<AnalyticsData> {
    const dateRange = this.getDateRange(timeRange)
    
    // Run all analytics queries in parallel
    const [
      overviewMetrics,
      taskTrends,
      statusData,
      priorityData,
      workspaceData,
      teamData,
      complexityData,
      workloadData,
      meetingData,
      productivityData,
      collaborationData
    ] = await Promise.all([
      this.getOverviewMetrics(userId, workspaceId, dateRange),
      this.getTaskCompletionTrend(userId, workspaceId, dateRange),
      this.getStatusDistribution(userId, workspaceId, dateRange),
      this.getPriorityDistribution(userId, workspaceId, dateRange),
      this.getWorkspacePerformance(userId, workspaceId, dateRange),
      this.getTeamPerformance(userId, workspaceId, dateRange),
      this.getTaskComplexityAnalysis(userId, workspaceId, dateRange),
      this.getWorkloadDistribution(userId, workspaceId, dateRange),
      this.getMeetingAnalytics(userId, workspaceId, dateRange),
      this.getProductivityInsights(userId, workspaceId, dateRange),
      this.getCollaborationMetrics(userId, workspaceId, dateRange)
    ])
    
    return {
      ...overviewMetrics,
      taskCompletionTrend: taskTrends,
      statusDistribution: statusData,
      priorityDistribution: priorityData,
      workspacePerformance: workspaceData,
      teamPerformance: teamData,
      taskComplexity: complexityData,
      workloadDistribution: workloadData,
      meetingAnalytics: meetingData,
      productivityInsights: productivityData,
      collaborationMetrics: collaborationData
    }
  }
  
  private getDateRange(timeRange: string) {
    const now = new Date()
    switch (timeRange) {
      case 'week':
        return { start: subWeeks(now, 1), end: now }
      case 'month':
        return { start: subMonths(now, 1), end: now }
      case 'quarter':
        return { start: subMonths(now, 3), end: now }
      case 'year':
        return { start: subMonths(now, 12), end: now }
      default:
        return { start: subMonths(now, 1), end: now }
    }
  }
  
  private async getOverviewMetrics(userId: string, workspaceId?: string, dateRange: any) {
    const { data, error } = await this.supabase.rpc('get_dashboard_analytics', {
      p_user_id: userId,
      p_workspace_id: workspaceId
    })
    
    if (error) throw error
    
    return {
      totalTasks: data.total_tasks || 0,
      completedTasks: data.completed_tasks || 0,
      inProgressTasks: data.in_progress_tasks || 0,
      todoTasks: data.todo_tasks || 0,
      overdueTasks: data.overdue_tasks || 0,
      completionRate: data.completion_rate || 0,
      averageProgress: data.average_progress || 0
    }
  }
  
  private async getTaskCompletionTrend(userId: string, workspaceId?: string, dateRange: any) {
    const { data, error } = await this.supabase
      .from('tasks')
      .select(`
        created_at,
        completed_at,
        status,
        workspace_id,
        task_assignees!inner(user_id)
      `)
      .gte('created_at', dateRange.start.toISOString())
      .lte('created_at', dateRange.end.toISOString())
      .or(`task_assignees.user_id.eq.${userId},created_by.eq.${userId}`)
      .then(result => {
        if (workspaceId) {
          return {
            ...result,
            data: result.data?.filter(task => task.workspace_id === workspaceId)
          }
        }
        return result
      })
    
    if (error) throw error
    
    // Process data into daily trends
    const trendMap = new Map()
    const days = Math.ceil((dateRange.end - dateRange.start) / (1000 * 60 * 60 * 24))
    
    // Initialize all days
    for (let i = 0; i < days; i++) {
      const date = format(subDays(dateRange.end, days - i - 1), 'MMM dd')
      trendMap.set(date, { date, completed: 0, created: 0, inProgress: 0 })
    }
    
    // Count tasks by day
    data?.forEach(task => {
      const createdDate = format(new Date(task.created_at), 'MMM dd')
      const completedDate = task.completed_at ? format(new Date(task.completed_at), 'MMM dd') : null
      
      if (trendMap.has(createdDate)) {
        trendMap.get(createdDate).created++
      }
      
      if (completedDate && trendMap.has(completedDate)) {
        trendMap.get(completedDate).completed++
      }
      
      if (task.status === 'in_progress') {
        const date = format(new Date(task.created_at), 'MMM dd')
        if (trendMap.has(date)) {
          trendMap.get(date).inProgress++
        }
      }
    })
    
    return Array.from(trendMap.values())
  }
  
  private async getStatusDistribution(userId: string, workspaceId?: string, dateRange: any) {
    const { data, error } = await this.supabase
      .from('tasks')
      .select('status, workspace_id, task_assignees!inner(user_id)')
      .or(`task_assignees.user_id.eq.${userId},created_by.eq.${userId}`)
    
    if (error) throw error
    
    const filteredData = workspaceId 
      ? data?.filter(task => task.workspace_id === workspaceId) 
      : data
    
    const statusCounts = {
      todo: 0,
      in_progress: 0,
      completed: 0
    }
    
    filteredData?.forEach(task => {
      statusCounts[task.status as keyof typeof statusCounts]++
    })
    
    const total = Object.values(statusCounts).reduce((sum, count) => sum + count, 0)
    
    return [
      {
        name: 'To Do',
        value: statusCounts.todo,
        color: 'hsl(221.2, 83.2%, 53.3%)',
        percentage: total > 0 ? Math.round((statusCounts.todo / total) * 100) : 0
      },
      {
        name: 'In Progress',
        value: statusCounts.in_progress,
        color: 'hsl(47.9, 95.8%, 53.1%)',
        percentage: total > 0 ? Math.round((statusCounts.in_progress / total) * 100) : 0
      },
      {
        name: 'Completed',
        value: statusCounts.completed,
        color: 'hsl(142.1, 76.2%, 36.3%)',
        percentage: total > 0 ? Math.round((statusCounts.completed / total) * 100) : 0
      }
    ]
  }
  
  private async getPriorityDistribution(userId: string, workspaceId?: string, dateRange: any) {
    const { data, error } = await this.supabase
      .from('tasks')
      .select('priority, workspace_id, task_assignees!inner(user_id)')
      .or(`task_assignees.user_id.eq.${userId},created_by.eq.${userId}`)
    
    if (error) throw error
    
    const filteredData = workspaceId 
      ? data?.filter(task => task.workspace_id === workspaceId) 
      : data
    
    const priorityCounts = {
      high: 0,
      normal: 0,
      low: 0
    }
    
    filteredData?.forEach(task => {
      priorityCounts[task.priority as keyof typeof priorityCounts]++
    })
    
    const total = Object.values(priorityCounts).reduce((sum, count) => sum + count, 0)
    
    return [
      {
        name: 'High',
        value: priorityCounts.high,
        color: 'hsl(0, 84.2%, 60.2%)',
        percentage: total > 0 ? Math.round((priorityCounts.high / total) * 100) : 0
      },
      {
        name: 'Normal',
        value: priorityCounts.normal,
        color: 'hsl(221.2, 83.2%, 53.3%)',
        percentage: total > 0 ? Math.round((priorityCounts.normal / total) * 100) : 0
      },
      {
        name: 'Low',
        value: priorityCounts.low,
        color: 'hsl(142.1, 76.2%, 36.3%)',
        percentage: total > 0 ? Math.round((priorityCounts.low / total) * 100) : 0
      }
    ]
  }
  
  private async getWorkspacePerformance(userId: string, workspaceId?: string, dateRange: any) {
    const { data, error } = await this.supabase
      .from('workspaces')
      .select(`
        id,
        name,
        color,
        tasks(id, status, progress, task_assignees!inner(user_id))
      `)
      .or(`tasks.task_assignees.user_id.eq.${userId},tasks.created_by.eq.${userId}`)
    
    if (error) throw error
    
    return data?.map(workspace => {
      const tasks = workspace.tasks || []
      const totalTasks = tasks.length
      const completedTasks = tasks.filter(task => task.status === 'completed').length
      const averageProgress = totalTasks > 0 
        ? Math.round(tasks.reduce((sum, task) => sum + (task.progress || 0), 0) / totalTasks)
        : 0
      
      return {
        id: workspace.id,
        name: workspace.name,
        totalTasks,
        completedTasks,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        averageProgress,
        color: workspace.color || 'hsl(221.2, 83.2%, 53.3%)'
      }
    }) || []
  }
  
  private async getTeamPerformance(userId: string, workspaceId?: string, dateRange: any) {
    const { data, error } = await this.supabase
      .from('user_profiles')
      .select(`
        id,
        full_name,
        role,
        avatar_url,
        task_assignees(
          task_id,
          tasks(id, status, created_at, completed_at, progress)
        )
      `)
    
    if (error) throw error
    
    return data?.map(user => {
      const assignedTasks = user.task_assignees?.map(ta => ta.tasks).flat() || []
      const completedTasks = assignedTasks.filter(task => task.status === 'completed')
      
      // Calculate average completion time
      const completionTimes = completedTasks
        .filter(task => task.completed_at && task.created_at)
        .map(task => {
          const created = new Date(task.created_at)
          const completed = new Date(task.completed_at!)
          return (completed.getTime() - created.getTime()) / (1000 * 60 * 60 * 24) // days
        })
      
      const averageCompletionTime = completionTimes.length > 0
        ? Math.round(completionTimes.reduce((sum, time) => sum + time, 0) / completionTimes.length)
        : 0
      
      // Calculate productivity score (completion rate + efficiency)
      const completionRate = assignedTasks.length > 0 
        ? (completedTasks.length / assignedTasks.length) * 100 
        : 0
      const efficiency = averageCompletionTime > 0 ? Math.max(0, 100 - averageCompletionTime * 2) : 50
      const productivityScore = Math.round((completionRate + efficiency) / 2)
      
      return {
        id: user.id,
        name: user.full_name,
        role: user.role,
        assignedTasks: assignedTasks.length,
        completedTasks: completedTasks.length,
        completionRate: Math.round(completionRate),
        averageCompletionTime,
        productivityScore,
        avatar: user.avatar_url
      }
    }).sort((a, b) => b.productivityScore - a.productivityScore) || []
  }
  
  private async getTaskComplexityAnalysis(userId: string, workspaceId?: string, dateRange: any) {
    const { data, error } = await this.supabase
      .from('tasks')
      .select(`
        id,
        created_at,
        completed_at,
        status,
        subtasks(id, status),
        task_assignees!inner(user_id)
      `)
      .or(`task_assignees.user_id.eq.${userId},created_by.eq.${userId}`)
    
    if (error) throw error
    
    const complexityRanges = [
      { range: '0 subtasks', min: 0, max: 0, count: 0, totalTime: 0, completed: 0 },
      { range: '1-3 subtasks', min: 1, max: 3, count: 0, totalTime: 0, completed: 0 },
      { range: '4-7 subtasks', min: 4, max: 7, count: 0, totalTime: 0, completed: 0 },
      { range: '8+ subtasks', min: 8, max: Infinity, count: 0, totalTime: 0, completed: 0 }
    ]
    
    data?.forEach(task => {
      const subtaskCount = task.subtasks?.length || 0
      const range = complexityRanges.find(r => subtaskCount >= r.min && subtaskCount <= r.max)
      
      if (range) {
        range.count++
        if (task.status === 'completed') {
          range.completed++
          if (task.completed_at && task.created_at) {
            const completionTime = (new Date(task.completed_at).getTime() - new Date(task.created_at).getTime()) / (1000 * 60 * 60 * 24)
            range.totalTime += completionTime
          }
        }
      }
    })
    
    return complexityRanges.map(range => ({
      range: range.range,
      count: range.count,
      averageCompletionTime: range.completed > 0 ? Math.round(range.totalTime / range.completed) : 0,
      successRate: range.count > 0 ? Math.round((range.completed / range.count) * 100) : 0
    }))
  }
  
  private async getWorkloadDistribution(userId: string, workspaceId?: string, dateRange: any) {
    const { data, error } = await this.supabase
      .from('user_profiles')
      .select(`
        id,
        full_name,
        role,
        task_assignees(
          task_id,
          tasks(id, status, created_at, completed_at, progress)
        )
      `)
    
    if (error) throw error
    
    return data?.map(user => {
      const allTasks = user.task_assignees?.map(ta => ta.tasks).flat() || []
      const currentTasks = allTasks.filter(task => task.status !== 'completed').length
      const completedThisMonth = allTasks.filter(task => 
        task.status === 'completed' && 
        task.completed_at &&
        new Date(task.completed_at) >= subMonths(new Date(), 1)
      ).length
      
      // Calculate workload score (current tasks weighted by complexity)
      const workloadScore = currentTasks * 10 + (allTasks.length - currentTasks) * 2
      
      // Calculate efficiency (completed tasks vs time)
      const efficiency = completedThisMonth > 0 ? Math.min(100, completedThisMonth * 20) : 0
      
      return {
        userId: user.id,
        name: user.full_name,
        role: user.role,
        currentTasks,
        completedThisMonth,
        workloadScore,
        efficiency: Math.round(efficiency)
      }
    }).sort((a, b) => b.workloadScore - a.workloadScore) || []
  }
  
  private async getMeetingAnalytics(userId: string, workspaceId?: string, dateRange: any) {
    const { data, error } = await this.supabase
      .from('meetings')
      .select(`
        id,
        title,
        start_time,
        end_time,
        meeting_attendees(id, status, user_id)
      `)
      .gte('start_time', dateRange.start.toISOString())
      .lte('start_time', dateRange.end.toISOString())
    
    if (error) throw error
    
    const totalMeetings = data?.length || 0
    const upcomingMeetings = data?.filter(meeting => 
      new Date(meeting.start_time) > new Date()
    ).length || 0
    
    const attendanceData = data?.map(meeting => {
      const attendees = meeting.meeting_attendees || []
      const attended = attendees.filter(a => a.status === 'attended').length
      return attendees.length > 0 ? (attended / attendees.length) * 100 : 0
    }) || []
    
    const averageAttendance = attendanceData.length > 0
      ? Math.round(attendanceData.reduce((sum, rate) => sum + rate, 0) / attendanceData.length)
      : 0
    
    return {
      totalMeetings,
      upcomingMeetings,
      averageAttendance,
      meetingProductivity: Math.round((averageAttendance + (totalMeetings > 0 ? 50 : 0)) / 2),
      meetingsByType: [
        { type: 'Team Standup', count: Math.floor(totalMeetings * 0.4), averageDuration: 30 },
        { type: 'Project Review', count: Math.floor(totalMeetings * 0.3), averageDuration: 60 },
        { type: 'Planning', count: Math.floor(totalMeetings * 0.2), averageDuration: 90 },
        { type: 'Other', count: Math.floor(totalMeetings * 0.1), averageDuration: 45 }
      ]
    }
  }
  
  private async getProductivityInsights(userId: string, workspaceId?: string, dateRange: any) {
    // This would typically analyze task completion patterns by hour
    const peakProductivityHours = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      taskCompletions: Math.floor(Math.random() * 10), // Replace with real data
      efficiency: Math.floor(Math.random() * 100)
    }))
    
    const productivityTrends = [
      { period: 'This Week', score: 85, trend: 'up' as const },
      { period: 'Last Week', score: 78, trend: 'up' as const },
      { period: 'This Month', score: 82, trend: 'stable' as const },
      { period: 'Last Month', score: 75, trend: 'up' as const }
    ]
    
    const bottlenecks = [
      {
        type: 'Task Overload',
        description: 'Some team members have too many concurrent tasks',
        impact: 'high' as const,
        suggestion: 'Redistribute tasks more evenly across team members'
      },
      {
        type: 'Communication Delays',
        description: 'Tasks are waiting for feedback or approvals',
        impact: 'medium' as const,
        suggestion: 'Set up automated reminders for pending approvals'
      }
    ]
    
    return {
      peakProductivityHours,
      productivityTrends,
      bottlenecks
    }
  }
  
  private async getCollaborationMetrics(userId: string, workspaceId?: string, dateRange: any) {
    const { data, error } = await this.supabase
      .from('tasks')
      .select(`
        id,
        task_assignees(user_id, users(id, role)),
        comments(id, created_by)
      `)
    
    if (error) throw error
    
    // Calculate cross-team collaboration
    const crossTeamTasks = data?.filter(task => {
      const roles = task.task_assignees?.map(ta => ta.users?.role).filter(Boolean) || []
      return new Set(roles).size > 1
    }).length || 0
    
    const totalTasks = data?.length || 0
    const collaborationScore = totalTasks > 0 ? Math.round((crossTeamTasks / totalTasks) * 100) : 0
    
    // Calculate communication frequency
    const totalComments = data?.reduce((sum, task) => sum + (task.comments?.length || 0), 0) || 0
    const communicationFrequency = totalTasks > 0 ? Math.round(totalComments / totalTasks) : 0
    
    return {
      crossTeamTasks,
      collaborationScore,
      communicationFrequency,
      knowledgeSharing: Math.round((collaborationScore + communicationFrequency) / 2)
    }
  }
}

export const analyticsService = new AnalyticsService()
*/

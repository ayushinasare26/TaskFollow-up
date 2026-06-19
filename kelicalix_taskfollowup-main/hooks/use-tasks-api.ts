"use client"

import { useState, useEffect, useCallback } from "react"
import { taskApi } from "@/lib/api"
import { useApi } from "@/hooks/use-api"

const isDev = process.env.NODE_ENV !== 'production'

export interface Task {
  id: string
  title: string
  description: string
  status: "todo" | "inProgress" | "completed"
  priority: "low" | "normal" | "high"
  dueDate: Date
  createdAt: Date
  updatedAt: Date
  workspaceId: string
  createdBy: string
  progress: number
  isMeeting?: boolean
  meetingLink?: string
  isRecurring?: boolean
  recurrenceSeriesId?: string
  recurrenceFrequency?: "weekly"
  recurrenceActive?: boolean
  task_assignees?: Array<{
    user_id: string
    role?: string
    user_profiles?: {
      id: string
      username: string
      full_name: string
      avatar_url?: string
    }
  }>
  subtasks?: any[]
  // For task creation
  assignees?: Array<{ id: string; role: string }>
}

export function useTasksApi(opts?: { workspaceId?: string; my?: boolean }) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // API hooks
  const createTaskApi = useApi(taskApi.createTask)
  const updateTaskApi = useApi(taskApi.updateTask)
  const deleteTaskApi = useApi(taskApi.deleteTask)
  const updateStatusApi = useApi(taskApi.updateTaskStatus)
  const updateProgressApi = useApi(taskApi.updateTaskProgress)

  // Fetch tasks - filter by current org's workspaces when my=true
  const fetchTasks = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      let orgId: string | undefined = undefined
      
      // When fetching "my tasks", filter by workspaces in the current org
      if (opts?.my && !opts?.workspaceId) {
        orgId = typeof window !== 'undefined' ? localStorage.getItem('current_org_id') || undefined : undefined
        if (!orgId) {
          // No org selected = no tasks
          if (isDev) console.log('[useTasksApi] No org selected, returning empty tasks')
          setTasks([])
          setLoading(false)
          return
        }
      }
      
      const response = await taskApi.getTasks({ 
        workspaceId: opts?.workspaceId, 
        orgId,
        my: opts?.my 
      })

      if (response.success && response.data) {
        // Transform data to match frontend interface
        const transformedTasks = response.data.map(transformTaskFromApi)
        setTasks(transformedTasks)
      } else {
        setError(response.error || "Failed to fetch tasks")
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [opts?.workspaceId, opts?.my])

  // Transform API data to frontend format
  const transformTaskFromApi = (apiTask: any): Task => ({
    id: apiTask.id,
    title: apiTask.title,
    description: apiTask.description || "",
    status: mapStatusFromApi(apiTask.status),
    priority: apiTask.priority || "normal",
    progress: apiTask.progress || 0,
    dueDate: new Date(apiTask.due_date || Date.now()),
    createdAt: new Date(apiTask.created_at),
    updatedAt: new Date(apiTask.updated_at || apiTask.created_at),
    workspaceId: apiTask.workspace_id,
    createdBy: apiTask.created_by,
    isMeeting: apiTask.is_meeting ?? false,
    meetingLink: apiTask.meeting_link,
    isRecurring: apiTask.recurrence_active ?? false,
    recurrenceSeriesId: apiTask.recurrence_series_id,
    recurrenceFrequency: apiTask.recurrence_frequency,
    recurrenceActive: apiTask.recurrence_active ?? false,
    task_assignees: apiTask.task_assignees || [],
    subtasks: apiTask.subtasks || [],
  })

  // Transform frontend data to API format
  const transformTaskToApi = (task: Partial<Task> & { assignees?: any[]; subtasks?: any[] }) => {
    // Handle dueDate - could be Date object or string
    let dueDate = task.dueDate
    if (dueDate instanceof Date) {
      dueDate = dueDate.toISOString() as any
    }
    
    return {
      title: task.title,
      description: task.description,
      status: mapStatusToApi(task.status),
      priority: task.priority,
      progress: task.progress,
      due_date: dueDate,
      workspace_id: task.workspaceId,
      created_by: task.createdBy,
      is_meeting: task.isMeeting,
      meeting_link: task.meetingLink,
      is_recurring: task.isRecurring,
      recurrence_active: task.recurrenceActive,
      recurrence_frequency: task.recurrenceFrequency,
      // Pass through assignees and subtasks for task creation
      assignees: task.assignees,
      subtasks: task.subtasks,
    }
  }

  // Status mapping helpers
  const mapStatusFromApi = (status: string): "todo" | "inProgress" | "completed" => {
    switch (status) {
      case "in_progress":
        return "inProgress"
      case "completed":
        return "completed"
      default:
        return "todo"
    }
  }

  const mapStatusToApi = (status?: string): string => {
    switch (status) {
      case "inProgress":
        return "in_progress"
      case "completed":
        return "completed"
      default:
        return "todo"
    }
  }

  // CRUD operations
  const createTask = useCallback(
    async (taskData: Partial<Task> & { assignees?: any[]; subtasks?: any[] }) => {
      const apiData = transformTaskToApi(taskData)
      const result = await createTaskApi.execute(apiData)

      if (result) {
        await fetchTasks() // Refresh tasks
        return transformTaskFromApi(result)
      }
      return null
    },
    [createTaskApi, fetchTasks],
  )

  const updateTask = useCallback(
    async (taskId: string, updates: Partial<Task>) => {
      const apiUpdates = transformTaskToApi(updates)
      const result = await updateTaskApi.execute(taskId, apiUpdates)

      if (result) {
        setTasks((prev) => prev.map((task) => (task.id === taskId ? { ...task, ...updates } : task)))
        return transformTaskFromApi(result)
      }
      return null
    },
    [updateTaskApi],
  )

  const deleteTask = useCallback(
    async (taskId: string) => {
      const result = await deleteTaskApi.execute(taskId)

      if (result !== null) {
        setTasks((prev) => prev.filter((task) => task.id !== taskId))
        return true
      }
      return false
    },
    [deleteTaskApi],
  )

  const updateTaskStatus = useCallback(
    async (taskId: string, status: "todo" | "inProgress" | "completed") => {
      const apiStatus = mapStatusToApi(status)
      const result = await updateStatusApi.execute(taskId, apiStatus)

      if (result) {
        setTasks((prev) => prev.map((task) => (task.id === taskId ? { ...task, status } : task)))
        return true
      }
      return false
    },
    [updateStatusApi],
  )

  const updateTaskProgress = useCallback(
    async (taskId: string, progress: number) => {
      const result = await updateProgressApi.execute(taskId, progress)

      if (result) {
        setTasks((prev) => prev.map((task) => (task.id === taskId ? { ...task, progress } : task)))
        return true
      }
      return false
    },
    [updateProgressApi],
  )

  const cancelRecurringTasks = useCallback(
    async (taskId: string) => {
      const result = await updateTaskApi.execute(taskId, { recurrence_active: false })

      if (result) {
        await fetchTasks()
        return transformTaskFromApi(result)
      }
      return null
    },
    [updateTaskApi, fetchTasks],
  )

  // Initial fetch and listen for org changes
  useEffect(() => {
    fetchTasks()
    
    // Listen for org changes - clear state immediately and refetch
    const handler = () => {
      // Clear tasks immediately to prevent showing old org's data
      setTasks([])
      setError(null)
      fetchTasks()
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('org:changed', handler)
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('org:changed', handler)
      }
    }
  }, [fetchTasks])

  return {
    tasks,
    loading: loading || createTaskApi.loading || updateTaskApi.loading || deleteTaskApi.loading,
    error: error || createTaskApi.error || updateTaskApi.error || deleteTaskApi.error,
    createTask,
    updateTask,
    deleteTask,
    updateTaskStatus,
    updateTaskProgress,
    cancelRecurringTasks,
    refetch: fetchTasks,
  }
}

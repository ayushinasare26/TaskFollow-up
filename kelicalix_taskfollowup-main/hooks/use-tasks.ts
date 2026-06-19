"use client"

import { useState, useEffect } from "react"
import { getSupabaseClient } from "@/lib/supabase"

interface SubTask {
  id: string
  title: string
  completed: boolean
  assignedMembers?: any[]
}

interface TaskMember {
  id: string
  name: string
  role: "incharge" | "sub-incharge" | "member"
  avatar?: string
}

interface Task {
  id: string
  title: string
  description: string
  status: "todo" | "inProgress" | "completed"
  startDate: Date
  dueDate: Date
  members: TaskMember[]
  priority?: "low" | "normal" | "high"
  groupId?: string
  progress: number
  subtasks: SubTask[]
  isMeeting?: boolean
  meetingLink?: string
}

// Helper function to map database status to UI status
const mapStatus = (status: string): "todo" | "inProgress" | "completed" => {
  switch (status) {
    case "todo":
      return "todo"
    case "in_progress":
      return "inProgress"
    case "completed":
      return "completed"
    default:
      return "todo"
  }
}

export function useTasks(workspaceId?: string) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchTasks = async () => {
      try {
        setLoading(true)
        const supabase = getSupabaseClient()

        let query = supabase.from("tasks").select(`
            *,
            assignees:task_assignees(
              user_profiles(id, username, avatar_url, full_name)
            ),
            subtasks(
              id,
              title,
              status,
              priority,
              due_date
            )
          `)

        if (workspaceId) {
          query = query.eq("workspace_id", workspaceId)
        }

        const { data, error } = await query.order("created_at", { ascending: false })

        if (error) {
          throw error
        }

        // Transform the data to match our Task interface
        const formattedTasks = (data as any[]).map((item: any) => {
          // Map assignees to members
          const members = (item.assignees || []).map((assignee: any) => ({
            id: assignee.user_profiles.id,
            name: assignee.user_profiles.username || assignee.user_profiles.full_name,
            role: assignee.role || "member",
            avatar: assignee.user_profiles.avatar_url,
          }))

          // Map subtasks
          const subtasks = (item.subtasks || []).map((subtask: any) => ({
            id: subtask.id,
            title: subtask.title,
            completed: subtask.status === "completed",
            assignedMembers: [],
          }))

          return {
            id: item.id,
            title: item.title,
            description: item.description || "",
            status: mapStatus(item.status),
            startDate: new Date(item.created_at),
            dueDate: new Date(item.due_date || Date.now() + 7 * 24 * 60 * 60 * 1000),
            members,
            priority: item.priority as "low" | "normal" | "high" | undefined,
            groupId: item.workspace_id,
            progress: item.progress || 0,
            subtasks,
            isMeeting: item.is_meeting || false,
            meetingLink: item.meeting_link,
          }
        })

        setTasks(formattedTasks)
      } catch (err) {
        console.error("Error fetching tasks:", err)
        setError("Failed to fetch tasks")
      } finally {
        setLoading(false)
      }
    }

    fetchTasks()
  }, [workspaceId])

  // Helper function to map UI status to database status
  const mapStatusToDb = (status: "todo" | "inProgress" | "completed"): string => {
    switch (status) {
      case "todo":
        return "todo"
      case "inProgress":
        return "in_progress"
      case "completed":
        return "completed"
      default:
        return "todo"
    }
  }

  const addTask = async (taskData: Partial<Task>) => {
    try {
      setLoading(true)
      const supabase = getSupabaseClient()

      // Get the current user
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setError("User not authenticated")
        return null
      }

      // Prepare the task data for insertion
      const dbTaskData = {
        title: taskData.title,
        description: taskData.description,
        status: mapStatusToDb(taskData.status || "todo"),
        priority: taskData.priority,
        due_date: taskData.dueDate?.toISOString(),
        workspace_id: taskData.groupId || workspaceId,
        created_by: user.id,
        progress: taskData.progress || 0,
        is_meeting: taskData.isMeeting || false,
        meeting_link: taskData.meetingLink,
      }

      // Insert the task
      const { data: task, error: taskError } = await supabase.from("tasks").insert(dbTaskData as any).select().single()

      if (taskError) {
        throw taskError
      }

      // Add assignees if provided
      if (taskData.members && taskData.members.length > 0) {
        const assigneeData = taskData.members.map((member) => ({
          task_id: (task as any).id,
          user_id: member.id,
          role: member.role,
        }))

        const { error: assigneeError } = await supabase.from("task_assignees").insert(assigneeData as any)

        if (assigneeError) {
          throw assigneeError
        }
      }

      // Add subtasks if provided
      if (taskData.subtasks && taskData.subtasks.length > 0) {
        const subtaskData = taskData.subtasks.map((subtask) => ({
          title: subtask.title,
          status: subtask.completed ? "completed" : "todo",
          task_id: (task as any).id,
          created_by: user.id,
        }))

        const { error: subtaskError } = await supabase.from("subtasks").insert(subtaskData as any)

        if (subtaskError) {
          throw subtaskError
        }
      }

      // Fetch the newly created task with all its relations
      const { data: newTask, error: fetchError } = await supabase
        .from("tasks")
        .select(`
          *,
          assignees:task_assignees(
            users(id, username, avatar_url)
          ),
          subtasks(
            id,
            title,
            status,
            priority,
            due_date,
            subtask_assignees(
              users(id, username, avatar_url)
            )
          )
        `)
        .eq("id", task.id)
        .single()

      if (fetchError) {
        throw fetchError
      }

      // Transform the data to match our Task interface
      const formattedTask = {
        id: newTask.id,
        title: newTask.title,
        description: newTask.description || "",
        status: mapStatus(newTask.status),
        startDate: new Date(newTask.created_at),
        dueDate: new Date(newTask.due_date || Date.now() + 7 * 24 * 60 * 60 * 1000),
        members: newTask.assignees.map((assignee: any) => ({
          id: assignee.users.id,
          name: assignee.users.username,
          role: assignee.role || "member",
          avatar: assignee.users.avatar_url,
        })),
        priority: newTask.priority as "low" | "normal" | "high" | undefined,
        groupId: newTask.workspace_id,
        progress: newTask.progress || 0,
        subtasks: newTask.subtasks.map((subtask: any) => ({
          id: subtask.id,
          title: subtask.title,
          completed: subtask.status === "completed",
          assignedMembers: subtask.subtask_assignees.map((assignee: any) => ({
            id: assignee.users.id,
            name: assignee.users.username,
            avatar: assignee.users.avatar_url,
          })),
        })),
        isMeeting: newTask.is_meeting || false,
        meetingLink: newTask.meeting_link,
      }

      // Add the new task to the state
      setTasks([formattedTask, ...tasks])

      return formattedTask
    } catch (err) {
      console.error("Error adding task:", err)
      setError("Failed to add task")
      return null
    } finally {
      setLoading(false)
    }
  }

  const updateTask = async (taskId: string, taskData: Partial<Task>) => {
    try {
      setLoading(true)
      const supabase = getSupabaseClient()

      // Prepare the task data for update
      const dbTaskData: any = {}

      if (taskData.title) dbTaskData.title = taskData.title
      if (taskData.description) dbTaskData.description = taskData.description
      if (taskData.status) dbTaskData.status = mapStatusToDb(taskData.status)
      if (taskData.priority) dbTaskData.priority = taskData.priority
      if (taskData.dueDate) dbTaskData.due_date = taskData.dueDate.toISOString()
      if (taskData.progress !== undefined) dbTaskData.progress = taskData.progress
      if (taskData.isMeeting !== undefined) dbTaskData.is_meeting = taskData.isMeeting
      if (taskData.meetingLink) dbTaskData.meeting_link = taskData.meetingLink

      // Update the task
      const { error: taskError } = await supabase.from("tasks").update(dbTaskData).eq("id", taskId)

      if (taskError) {
        throw taskError
      }

      // Update the task in the state
      setTasks(tasks.map((task) => (task.id === taskId ? { ...task, ...taskData } : task)))

      return true
    } catch (err) {
      console.error("Error updating task:", err)
      setError("Failed to update task")
      return false
    } finally {
      setLoading(false)
    }
  }

  const deleteTask = async (taskId: string) => {
    try {
      setLoading(true)
      const supabase = getSupabaseClient()

      // Delete the task
      const { error } = await supabase.from("tasks").delete().eq("id", taskId)

      if (error) {
        throw error
      }

      // Remove the task from the state
      setTasks(tasks.filter((task) => task.id !== taskId))

      return true
    } catch (err) {
      console.error("Error deleting task:", err)
      setError("Failed to delete task")
      return false
    } finally {
      setLoading(false)
    }
  }

  return { tasks, loading, error, addTask, updateTask, deleteTask }
}

export function useAllTasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchAllTasks = async () => {
      try {
        setLoading(true)
        const supabase = getSupabaseClient()

        const { data, error } = await supabase
          .from("tasks")
          .select(`
            *,
            assignees:task_assignees(
              users(id, username, avatar_url)
            ),
            subtasks(
              id,
              title,
              status,
              priority,
              due_date,
              subtask_assignees(
                users(id, username, avatar_url)
              )
            )
          `)
          .order("created_at", { ascending: false })

        if (error) {
          throw error
        }

        // Transform the data to match our Task interface
        const formattedTasks = data.map((item) => {
          // Map assignees to members
          const members = item.assignees.map((assignee: any) => ({
            id: assignee.users.id,
            name: assignee.users.username,
            role: assignee.role || "member",
            avatar: assignee.users.avatar_url,
          }))

          // Map subtasks
          const subtasks = item.subtasks.map((subtask: any) => ({
            id: subtask.id,
            title: subtask.title,
            completed: subtask.status === "completed",
            assignedMembers: subtask.subtask_assignees.map((assignee: any) => ({
              id: assignee.users.id,
              name: assignee.users.username,
              avatar: assignee.users.avatar_url,
            })),
          }))

          return {
            id: item.id,
            title: item.title,
            description: item.description || "",
            status: mapStatus(item.status),
            startDate: new Date(item.created_at),
            dueDate: new Date(item.due_date || Date.now() + 7 * 24 * 60 * 60 * 1000),
            members,
            priority: item.priority as "low" | "normal" | "high" | undefined,
            groupId: item.workspace_id,
            progress: item.progress || 0,
            subtasks,
            isMeeting: item.is_meeting || false,
            meetingLink: item.meeting_link,
          }
        })

        setTasks(formattedTasks)
      } catch (err) {
        console.error("Error fetching all tasks:", err)
        setError("Failed to fetch tasks")
      } finally {
        setLoading(false)
      }
    }

    fetchAllTasks()
  }, [])

  return { tasks, loading, error }
}

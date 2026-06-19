// This service handles synchronizing tasks with calendars
// In a real app, this would interact with a database

import type { TaskDetail } from "@/components/task-detail-modal"

// Store tasks by workspace ID
const workspaceCalendars: Record<string, TaskDetail[]> = {}

// Store tasks by user ID
const userCalendars: Record<string, TaskDetail[]> = {}

export const TaskCalendarService = {
  // Add a task to workspace and user calendars
  addTaskToCalendars: (task: TaskDetail) => {
    // Add to workspace calendar
    if (task.groupId) {
      if (!workspaceCalendars[task.groupId]) {
        workspaceCalendars[task.groupId] = []
      }
      workspaceCalendars[task.groupId].push(task)
    }

    // Add to each member's calendar
    task.members.forEach((member) => {
      if (!userCalendars[member.id]) {
        userCalendars[member.id] = []
      }
      userCalendars[member.id].push(task)
    })

    console.log("Task added to calendars:", {
      workspace: task.groupId,
      members: task.members.map((m) => m.id),
    })

    return { workspaceCalendars, userCalendars }
  },

  // Update a task in all calendars
  updateTaskInCalendars: (task: TaskDetail) => {
    // Update in workspace calendar
    if (task.groupId && workspaceCalendars[task.groupId]) {
      workspaceCalendars[task.groupId] = workspaceCalendars[task.groupId].map((t) => (t.id === task.id ? task : t))
    }

    // Update in each member's calendar
    Object.keys(userCalendars).forEach((userId) => {
      if (userCalendars[userId].some((t) => t.id === task.id)) {
        userCalendars[userId] = userCalendars[userId].map((t) => (t.id === task.id ? task : t))
      }
    })

    // Add to new members' calendars
    task.members.forEach((member) => {
      if (!userCalendars[member.id]) {
        userCalendars[member.id] = []
      }

      if (!userCalendars[member.id].some((t) => t.id === task.id)) {
        userCalendars[member.id].push(task)
      }
    })

    return { workspaceCalendars, userCalendars }
  },

  // Remove a task from all calendars
  removeTaskFromCalendars: (taskId: string) => {
    // Remove from workspace calendars
    Object.keys(workspaceCalendars).forEach((workspaceId) => {
      workspaceCalendars[workspaceId] = workspaceCalendars[workspaceId].filter((t) => t.id !== taskId)
    })

    // Remove from user calendars
    Object.keys(userCalendars).forEach((userId) => {
      userCalendars[userId] = userCalendars[userId].filter((t) => t.id !== taskId)
    })

    return { workspaceCalendars, userCalendars }
  },

  // Get tasks for a workspace calendar
  getWorkspaceCalendarTasks: (workspaceId: string) => {
    return workspaceCalendars[workspaceId] || []
  },

  // Get tasks for a user calendar
  getUserCalendarTasks: (userId: string) => {
    return userCalendars[userId] || []
  },

  // Get all tasks for all calendars
  getAllCalendarTasks: () => {
    const allTasks = new Set<TaskDetail>()

    // Add workspace tasks
    Object.values(workspaceCalendars).forEach((tasks) => {
      tasks.forEach((task) => allTasks.add(task))
    })

    // Add user tasks
    Object.values(userCalendars).forEach((tasks) => {
      tasks.forEach((task) => allTasks.add(task))
    })

    return Array.from(allTasks)
  },
}

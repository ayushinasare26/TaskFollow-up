// Utility functions for transforming data between API and frontend formats

export function transformTaskFromApi(apiTask: any) {
  return {
    id: apiTask.id,
    title: apiTask.title,
    description: apiTask.description || "",
    status: mapStatusFromApi(apiTask.status),
    priority: apiTask.priority || "normal",
    progress: apiTask.progress || 0,
    dueDate: new Date(apiTask.due_date || Date.now()),
    startDate: new Date(apiTask.created_at),
    createdAt: new Date(apiTask.created_at),
    workspaceId: apiTask.workspace_id,
    groupId: apiTask.workspace_id, // For backward compatibility
    createdBy: apiTask.created_by,
    isMeeting: apiTask.is_meeting || false,
    meetingLink: apiTask.meeting_link,
    members:
      apiTask.assignees?.map((a: any) => ({
        id: a.users.id,
        name: a.users.username,
        role: a.role || "member",
        avatar: a.users.avatar_url,
        email: a.users.email,
      })) || [],
    subtasks:
      apiTask.subtasks?.map((s: any) => ({
        id: s.id,
        title: s.title,
        completed: s.status === "completed",
        description: s.description,
        priority: s.priority,
        progress: s.progress || 0,
        dueDate: s.due_date ? new Date(s.due_date) : undefined,
        assignedMembers:
          s.subtask_assignees?.map((a: any) => ({
            id: a.users.id,
            name: a.users.username,
            avatar: a.users.avatar_url,
          })) || [],
      })) || [],
  }
}

export function transformTaskToApi(task: any) {
  return {
    title: task.title,
    description: task.description,
    status: mapStatusToApi(task.status),
    priority: task.priority,
    progress: task.progress,
    due_date: task.dueDate?.toISOString(),
    workspace_id: task.workspaceId || task.groupId,
    is_meeting: task.isMeeting,
    meeting_link: task.meetingLink,
  }
}

export function mapStatusFromApi(status: string) {
  switch (status) {
    case "in_progress":
      return "inProgress"
    case "completed":
      return "completed"
    default:
      return "todo"
  }
}

export function mapStatusToApi(status: string) {
  switch (status) {
    case "inProgress":
      return "in_progress"
    case "completed":
      return "completed"
    default:
      return "todo"
  }
}

export function transformWorkspaceFromApi(apiWorkspace: any) {
  return {
    id: apiWorkspace.id,
    name: apiWorkspace.name,
    color: apiWorkspace.color,
    description: apiWorkspace.description,
    createdAt: new Date(apiWorkspace.created_at),
    createdBy: apiWorkspace.created_by,
    members:
      apiWorkspace.members?.map((m: any) => ({
        id: m.users.id,
        name: m.users.username,
        role: m.role,
        avatar: m.users.avatar_url,
        email: m.users.email,
      })) || [],
  }
}

// API endpoints
export const API_ENDPOINTS = {
  TASKS: "/api/tasks",
  WORKSPACES: "/api/workspaces",
  USERS: "/api/users",
  SUBTASKS: "/api/subtasks",
  ANALYTICS: "/api/analytics",
} as const

// Task statuses
export const TASK_STATUS = {
  TODO: "todo",
  IN_PROGRESS: "in_progress",
  COMPLETED: "completed",
} as const

// Task priorities
export const TASK_PRIORITY = {
  LOW: "low",
  NORMAL: "normal",
  HIGH: "high",
} as const

// Workspace roles
export const WORKSPACE_ROLES = {
  ADMIN: "admin",
  MEMBER: "member",
  VIEWER: "viewer",
} as const

// Default colors for workspaces
export const WORKSPACE_COLORS = [
  "bg-blue-500",
  "bg-green-500",
  "bg-purple-500",
  "bg-yellow-500",
  "bg-red-500",
  "bg-indigo-500",
  "bg-pink-500",
  "bg-teal-500",
] as const

// Pagination defaults
export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
} as const

// Date formats
export const DATE_FORMATS = {
  DISPLAY: "MMM d, yyyy",
  INPUT: "yyyy-MM-dd",
  DATETIME: "MMM d, yyyy 'at' h:mm a",
} as const

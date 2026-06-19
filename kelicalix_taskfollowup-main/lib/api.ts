// Types for API responses
import { getSupabaseClient } from '@/lib/supabase'
export interface ApiResponse<T> {
  data?: T
  error?: string
  success: boolean
}

// Helper function for API calls
export async function apiCall<T>(url: string, options?: RequestInit): Promise<ApiResponse<T>> {
  try {
    // Attach Supabase user JWT when available for RLS
    const supabase = getSupabaseClient()
    const { data: sessionData } = await supabase.auth.getSession()
    const accessToken = sessionData?.session?.access_token

    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...options?.headers,
      },
      ...options,
    })

    const data = await response.json()

    if (!response.ok) {
      const debugStr = data?.debug ? ` | debug=${JSON.stringify(data.debug)}` : ''
      const errMsg = (data?.error || 'API call failed') + debugStr
      try { console.error('API error:', url, errMsg) } catch {}
      return { error: errMsg, success: false }
    }

    return { data: data.tasks || data.task || data.workspaces || data.workspace || data, success: true }
  } catch (error: any) {
    return { error: error.message, success: false }
  }
}

// Task API functions
export const taskApi = {
  // Get tasks with optional filters
  async getTasks(opts?: { workspaceId?: string; workspaceIds?: string[]; orgId?: string; my?: boolean }): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams()
    if (opts?.workspaceId) params.set('workspaceId', opts.workspaceId)
    if (opts?.workspaceIds?.length) params.set('workspaceIds', opts.workspaceIds.join(','))
    if (opts?.orgId) params.set('orgId', opts.orgId)
    if (opts?.my) params.set('my', '1')
    const qs = params.toString()
    const url = qs ? `/api/tasks?${qs}` : '/api/tasks'
    return apiCall<any[]>(url)
  },

  // Create a new task
  async createTask(taskData: any): Promise<ApiResponse<any>> {
    return apiCall<any>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(taskData),
    })
  },

  // Update a task
  async updateTask(taskId: string, updates: any): Promise<ApiResponse<any>> {
    return apiCall<any>(`/api/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    })
  },

  // Delete a task
  async deleteTask(taskId: string): Promise<ApiResponse<any>> {
    return apiCall<any>(`/api/tasks/${taskId}`, {
      method: 'DELETE',
    })
  },

  // Update task status
  async updateTaskStatus(taskId: string, status: string): Promise<ApiResponse<any>> {
    return apiCall<any>(`/api/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    })
  },

  // Update task progress
  async updateTaskProgress(taskId: string, progress: number): Promise<ApiResponse<any>> {
    return apiCall<any>(`/api/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({ progress }),
    })
  },
}

// Workspace API functions
export const workspaceApi = {
  // Get all workspaces
  async getWorkspaces(orgId?: string): Promise<ApiResponse<any[]>> {
    const url = orgId ? `/api/workspaces?orgId=${encodeURIComponent(orgId)}` : '/api/workspaces'
    console.log('workspaceApi.getWorkspaces - fetching:', url)
    // apiCall already extracts 'workspaces' from response at line 35
    const res = await apiCall<any[]>(url)
    console.log('workspaceApi.getWorkspaces - result:', res.success, 'data length:', Array.isArray(res.data) ? res.data.length : 'not array', res.data)
    if (!res.success) return { success: false, error: res.error }
    // res.data is already the workspaces array (extracted by apiCall)
    return { success: true, data: Array.isArray(res.data) ? res.data : [] }
  },

  // Get a single workspace by ID
  async getWorkspace(workspaceId: string): Promise<ApiResponse<any>> {
    return apiCall<any>(`/api/workspaces/${workspaceId}`)
  },

  // Create a new workspace
  async createWorkspace(workspaceData: any): Promise<ApiResponse<any>> {
    return apiCall<any>('/api/workspaces', {
      method: 'POST',
      body: JSON.stringify(workspaceData),
    })
  },

  // Update a workspace
  async updateWorkspace(workspaceId: string, updates: any): Promise<ApiResponse<any>> {
    return apiCall<any>(`/api/workspaces/${workspaceId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    })
  },

  // Delete a workspace
  async deleteWorkspace(workspaceId: string): Promise<ApiResponse<any>> {
    return apiCall<any>(`/api/workspaces/${workspaceId}`, {
      method: 'DELETE',
    })
  },
}

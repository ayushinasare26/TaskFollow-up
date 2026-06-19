"use client"

import { useState, useEffect, useCallback } from "react"
import { workspaceApi } from "@/lib/api"
import { useApi } from "@/hooks/use-api"

export interface Workspace {
  id: string
  name: string
  color: string
  description?: string
  createdAt: Date
  createdBy: string
  members: any[]
  role: string
  isPersonal?: boolean
}

export function useWorkspacesApi() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // API hooks
  const createWorkspaceApi = useApi(workspaceApi.createWorkspace)
  const getWorkspaceApi = useApi(workspaceApi.getWorkspace)
  const deleteWorkspaceApi = useApi(workspaceApi.deleteWorkspace)

  // Fetch workspaces
  const fetchWorkspaces = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      // Use current_org_id which is set by org-select page
      const orgId = typeof window !== 'undefined' ? window.localStorage.getItem('current_org_id') || undefined : undefined
      console.log('Fetching workspaces for org:', orgId)
      const response = await workspaceApi.getWorkspaces(orgId)

      if (response.success && response.data) {
        const transformedWorkspaces = response.data.map((workspace: any) => ({
          id: workspace.id,
          name: workspace.name,
          color: workspace.color,
          description: workspace.description,
          createdAt: new Date(workspace.created_at),
          createdBy: workspace.created_by,
          members: workspace.workspace_members || [],
          role: 'member', // Default role, will be determined by membership
          isPersonal: !!workspace.is_personal,
        }))
        setWorkspaces(transformedWorkspaces)
      } else {
        setError(response.error || "Failed to fetch workspaces")
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  // Create workspace
  const createWorkspace = useCallback(
    async (workspaceData: {
      name: string
      color: string
      description?: string
      orgId?: string | null
    }) => {
      const result = await createWorkspaceApi.execute({ 
        name: workspaceData.name, 
        color: workspaceData.color, 
        description: workspaceData.description,
        orgId: workspaceData.orgId 
      })

      if (result) {
        await fetchWorkspaces() // Refresh workspaces
        return result
      }
      return null
    },
    [createWorkspaceApi, fetchWorkspaces],
  )

  // Get workspace details
  const getWorkspace = useCallback(
    async (workspaceId: string) => {
      return await getWorkspaceApi.execute(workspaceId)
    },
    [getWorkspaceApi.execute],
  )

  // Delete workspace
  const deleteWorkspace = useCallback(
    async (workspaceId: string) => {
      const result = await deleteWorkspaceApi.execute(workspaceId)
      if (result) {
        await fetchWorkspaces() // Refresh workspaces
        return true
      }
      return false
    },
    [deleteWorkspaceApi, fetchWorkspaces],
  )

  // Initial fetch
  useEffect(() => {
    fetchWorkspaces()
    // Listen for org changes - clear state immediately and refetch
    const handler = () => {
      // Clear workspaces immediately to prevent showing old org's data
      setWorkspaces([])
      setError(null)
      fetchWorkspaces()
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('org:changed', handler)
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('org:changed', handler)
      }
    }
  }, [fetchWorkspaces])

  return {
    workspaces,
    loading: loading || createWorkspaceApi.loading || deleteWorkspaceApi.loading,
    error: error || createWorkspaceApi.error || deleteWorkspaceApi.error,
    createWorkspace,
    getWorkspace,
    deleteWorkspace,
    refetch: fetchWorkspaces,
  }
}

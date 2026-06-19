"use client"

import { useState, useEffect } from "react"
import { getSupabaseClient } from "@/lib/supabase"

interface Workspace {
  id: string
  name: string
  color: string
}

export function useWorkspaces() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchWorkspaces = async () => {
      try {
        setLoading(true)
        const supabase = getSupabaseClient()

        // Get the current user
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (!user) {
          setError("User not authenticated")
          setLoading(false)
          return
        }

        // Get workspaces where the user is a member
        const { data, error } = await supabase
          .from("workspace_members")
          .select(`
            workspace_id,
            workspaces(id, name, color)
          `)
          .eq("user_id", user.id)

        if (error) {
          throw error
        }

        // Transform the data to match our Workspace interface
        const formattedWorkspaces = data.map((item) => ({
          id: item.workspaces.id,
          name: item.workspaces.name,
          color: item.workspaces.color,
        }))

        setWorkspaces(formattedWorkspaces)
      } catch (err) {
        console.error("Error fetching workspaces:", err)
        setError("Failed to fetch workspaces")
      } finally {
        setLoading(false)
      }
    }

    fetchWorkspaces()
  }, [])

  const addWorkspace = async (name: string) => {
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

      // Generate a random color
      const colors = [
        "bg-red-500",
        "bg-blue-500",
        "bg-green-500",
        "bg-purple-500",
        "bg-yellow-500",
        "bg-pink-500",
        "bg-indigo-500",
        "bg-teal-500",
      ]
      const color = colors[Math.floor(Math.random() * colors.length)]

      // Insert the workspace
      const { data: workspace, error: workspaceError } = await supabase
        .from("workspaces")
        .insert({ name, color, created_by: user.id })
        .select()
        .single()

      if (workspaceError) {
        throw workspaceError
      }

      // Add the user as a member with 'admin' role
      const { error: memberError } = await supabase.from("workspace_members").insert({
        workspace_id: workspace.id,
        user_id: user.id,
        role: "admin",
      })

      if (memberError) {
        throw memberError
      }

      // Add the new workspace to the state
      setWorkspaces([...workspaces, { id: workspace.id, name: workspace.name, color: workspace.color }])

      return workspace
    } catch (err) {
      console.error("Error adding workspace:", err)
      setError("Failed to add workspace")
      return null
    } finally {
      setLoading(false)
    }
  }

  return { workspaces, loading, error, addWorkspace }
}

"use client"

import { useState, useEffect } from "react"
import { getSupabaseClient } from "@/lib/supabase"

interface User {
  id: string
  username: string
  email: string
  avatar_url?: string
  created_at: string
}

export function useUsers() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setLoading(true)
        const supabase = getSupabaseClient()

        const { data, error } = await supabase.from("users").select("*").order("username", { ascending: true })

        if (error) {
          throw error
        }

        setUsers(data || [])
      } catch (err) {
        console.error("Error fetching users:", err)
        setError("Failed to fetch users")
      } finally {
        setLoading(false)
      }
    }

    fetchUsers()
  }, [])

  return { users, loading, error }
}

import { createClient } from "@supabase/supabase-js"

// Create a single supabase client for the browser
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string

// Client-side singleton
let supabaseClient: ReturnType<typeof createClient> | null = null

export const getSupabaseClient = () => {
  if (!supabaseClient) {
    // Use sessionStorage so a fresh browser restart does NOT auto-login with the last account
    const options: any = {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Use localStorage to persist session across reloads and tabs, preventing soft-locks
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
      },
    }
    supabaseClient = createClient(supabaseUrl, supabaseAnonKey, options)
  }
  return supabaseClient
}

// Server-side client (for server components and API routes)
export const createServerSupabaseClient = () => {
  return createClient(
    process.env.SUPABASE_URL || (process.env.NEXT_PUBLIC_SUPABASE_URL as string),
    process.env.SUPABASE_ANON_KEY || (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string),
  )
}

// Server-side client with per-request auth token (for RLS under user context)
export const createServerSupabaseClientFromHeaders = (headers: Headers) => {
  const token = headers.get('authorization')?.replace('Bearer ', '')
  const client = createClient(
    process.env.SUPABASE_URL || (process.env.NEXT_PUBLIC_SUPABASE_URL as string),
    process.env.SUPABASE_ANON_KEY || (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string),
    {
      global: {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
    },
  )
  return client
}

// Service role client - bypasses RLS (use only in server-side API routes)
export const createServiceRoleClient = () => {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  
  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set")
  }
  if (!supabaseUrl) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set")
  }
  
  return createClient(supabaseUrl, serviceRoleKey)
}

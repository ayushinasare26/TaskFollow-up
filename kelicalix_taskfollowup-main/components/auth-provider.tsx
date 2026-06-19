"use client"

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { User } from "@supabase/supabase-js"
import { getSupabaseClient } from "@/lib/supabase"

interface UserProfile {
  id: string
  username: string
  full_name: string
  email: string
  role: string
  department?: string
  avatar_url?: string
}

interface AuthContextType {
  isAuthenticated: boolean
  user: User | null
  userProfile: UserProfile | null
  login: (email: string, password: string) => Promise<{ error?: string }>
  signup: (email: string, password: string, userData: Partial<UserProfile>) => Promise<{ error?: string }>
  logout: () => Promise<void>
  loading: boolean
  currentContext: { mode: "personal" | "institution"; institutionId?: string }
  setCurrentContext: (ctx: { mode: "personal" | "institution"; institutionId?: string }) => void
  refreshProfile: () => Promise<void>
  forceLogout: () => void // Emergency logout that clears everything
}

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  user: null,
  userProfile: null,
  login: async () => ({ error: "Not implemented" }),
  signup: async () => ({ error: "Not implemented" }),
  logout: async () => {},
  loading: true,
  currentContext: { mode: "personal" },
  setCurrentContext: () => {},
  refreshProfile: async () => {},
  forceLogout: () => {},
})

export const useAuth = () => useContext(AuthContext)

const isDev = process.env.NODE_ENV !== 'production'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentContext, setCurrentContextState] = useState<{ mode: "personal" | "institution"; institutionId?: string }>({ mode: "personal" })
  const router = useRouter()
  const pathname = usePathname()
  const supabase = getSupabaseClient()

  // Define a public refresh function for profile consumers
  const refreshProfile = async () => {
    if (user?.id) {
      await fetchUserProfile(user.id)
    }
  }

  // Emergency force logout - clears all state and storage without async calls
  const forceLogout = useCallback(() => {
    if (isDev) console.log('Force logout triggered')
    try {
      // Clear all auth-related localStorage
      if (typeof window !== 'undefined') {
        localStorage.removeItem('current_context')
        localStorage.removeItem('current_org_id')
        localStorage.removeItem('current_org')
        localStorage.removeItem('selectedOrgId')
        // Clear Supabase auth storage
        const keys = Object.keys(localStorage)
        keys.forEach(key => {
          if (key.startsWith('sb-') || key.includes('supabase')) {
            localStorage.removeItem(key)
          }
        })
      }
    } catch (e) {
      console.error('Error clearing storage:', e)
    }
    
    // Reset state
    setUser(null)
    setUserProfile(null)
    setLoading(false)
    setCurrentContextState({ mode: 'personal' })
    
    // Hard redirect
    if (typeof window !== 'undefined') {
      window.location.href = '/login'
    }
  }, [])

  // Check authentication status on mount
  useEffect(() => {
    let cancelled = false
    let fallbackTimer: ReturnType<typeof setTimeout>
    
    const getSession = async () => {
      try {
        if (isDev) console.log('Auth: Getting session...')
        const { data: { session }, error } = await supabase.auth.getSession()
        
        if (error) {
          console.error('Auth: Session error:', error)
          if (!cancelled) setLoading(false)
          return
        }
        
        if (cancelled) return
        
        if (isDev) console.log('Auth: Session found:', !!session?.user)
        setUser(session?.user ?? null)

        if (session?.user) {
          // Fetch profile with timeout
          const profilePromise = fetchUserProfile(session.user.id)
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Profile fetch timeout')), 5000)
          )
          
          try {
            await Promise.race([profilePromise, timeoutPromise])
          } catch (e) {
            if (isDev) console.warn('Auth: Profile fetch failed or timed out:', e)
          }
        }

        // Load current context from localStorage
        try {
          const saved = typeof window !== 'undefined' ? window.localStorage.getItem('current_context') : null
          if (saved) {
            setCurrentContextState(JSON.parse(saved))
          }
        } catch {}
      } catch (e) {
        console.error('Auth: getSession error', e)
      } finally {
        if (!cancelled) {
          if (isDev) console.log('Auth: Initialization complete')
          setLoading(false)
        }
      }
    }

    getSession()

    // Safety: if for any reason getSession hangs, unblock the UI after 2 seconds
    fallbackTimer = setTimeout(() => {
      if (!cancelled) {
        if (isDev) console.warn('Auth: Fallback timeout triggered - unblocking UI')
        setLoading(false)
      }
    }, 2000)

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (isDev) console.log('Auth: State change:', event)
      setUser(session?.user ?? null)

      if (session?.user) {
        // Don't block on profile fetch during auth state changes
        fetchUserProfile(session.user.id).catch(e => {
          if (isDev) console.warn('Auth: Profile fetch error on state change:', e)
        })
      } else {
        setUserProfile(null)
      }

      setLoading(false)
    })

    return () => {
      cancelled = true
      if (fallbackTimer) clearTimeout(fallbackTimer)
      subscription.unsubscribe()
    }
  }, [])

  // Note: Org checking is now handled by /org-select page

  // Fetch user profile from database
  const fetchUserProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error) {
        console.error('Error fetching user profile:', error)
        return
      }

      setUserProfile(data)
    } catch (error) {
      console.error('Error fetching user profile:', error)
    }
  }

  // Handle redirects after initialization
  useEffect(() => {
    if (loading) return
    const isAuthenticated = !!user
    
    // Public routes that don't need authentication
    const publicRoutes = ["/", "/login", "/signup", "/pricing", "/forgot-password", "/reset-password", "/privacy-policy", "/terms", "/faq", "/contact"]
    const isPublicRoute = publicRoutes.includes(pathname || "")
    
    // Auth flow routes (need auth but not org)
    const authFlowRoutes = ["/onboarding", "/org-select", "/accept-invite"]
    const isAuthFlowRoute = authFlowRoutes.some(r => (pathname || "").startsWith(r))
    
    // If not authenticated and trying to access protected route
    if (!isAuthenticated && !isPublicRoute && !isAuthFlowRoute) {
      router.push("/login")
      return
    }
    
    // If authenticated and on login/signup, redirect to org-select
    if (isAuthenticated && (pathname === "/login" || pathname === "/signup")) {
      router.push("/org-select")
    }
  }, [user, pathname, router, loading])

  // Login function
  const login = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        return { error: error.message }
      }

      return {}
    } catch (error) {
      return { error: "An unexpected error occurred" }
    }
  }

  // Signup function
  const signup = async (email: string, password: string, userData: Partial<UserProfile>) => {
    try {
      const appUrl =
        (typeof window !== 'undefined' ? window.location.origin : null) ||
        process.env.NEXT_PUBLIC_APP_URL ||
        process.env.NEXT_PUBLIC_SITE_URL ||
        'https://task-flow-beta-v0-bc58.vercel.app'

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          // Send users back to our callback route so we can exchange ?code=... and then redirect.
          emailRedirectTo: `${appUrl}/auth/callback?next=/login?verified=true`,
        },
      })

      if (error) {
        return { error: error.message }
      }

      // If email confirmation is required, there will be no session yet.
      const { data: sessionData } = await supabase.auth.getSession()
      const hasSession = !!sessionData.session

      if (data.user && hasSession) {
        // Determine college by email domain unless super-dev
        const domain = email.split('@')[1]
        const isSuperDev = email === 'amritanshsingh2085@gmail.com'

        // Fetch college by domain
        let collegeId: string | null = null
        if (!isSuperDev && domain) {
          const { data: college } = await supabase
            .from('colleges')
            .select('id,email_domain')
            .eq('email_domain', domain)
            .maybeSingle<{ id: string; email_domain: string }>()
          collegeId = (college as { id: string } | null)?.id ?? null
        }

        // Create user profile (college_id will also be set by DB trigger for safety)
        const profileData: any = {
          id: data.user.id,
          email,
          username: userData.username || email.split('@')[0],
          full_name: userData.full_name || '',
          role: userData.role || 'student',
          department: userData.department || null,
        }
        if (collegeId) profileData.college_id = collegeId

        const { error: profileError } = await supabase.from('user_profiles').insert(profileData)
        if (profileError) {
          console.error('Error creating user profile:', profileError)
          return { error: 'Account created but profile setup failed' }
        }

        // Attach a default role via user_roles (use 'staff' unless provided)
        try {
          if (isSuperDev) {
            // Super-dev: no college bound role required; optionally grant across colleges if needed
          } else if (collegeId) {
            // Get desired role name, default staff
            const desiredRole = (userData.role as string) || 'staff'
            const { data: role } = await supabase
              .from('roles')
              .select('id,name')
              .eq('name', desiredRole)
              .maybeSingle<{ id: string; name: string }>()
            if ((role as { id: string } | null)?.id) {
              await supabase.from('user_roles').insert({
                user_id: data.user.id,
                role_id: (role as { id: string }).id,
                college_id: collegeId,
              } as any)
            }
          }
        } catch (e) {
          console.warn('user_roles default assignment warning:', e)
        }

        return { emailConfirmation: false }
      }

      // No session yet → likely email confirmation required
      return { emailConfirmation: true }
    } catch (error) {
      return { error: "An unexpected error occurred" }
    }
  }

  // Logout function
  const logout = async () => {
    try {
      // Clear any persisted context
      try { if (typeof window !== 'undefined') window.localStorage.removeItem('current_context') } catch {}
      await supabase.auth.signOut()
    } finally {
      setUser(null)
      setUserProfile(null)
      setCurrentContextState({ mode: 'personal' })
      // Hard redirect to ensure clean state
      if (typeof window !== 'undefined') {
        window.location.assign('/login')
      } else {
        router.push('/login')
      }
    }
  }

  // Setter that persists current context
  const setCurrentContext = (ctx: { mode: "personal" | "institution"; institutionId?: string }) => {
    setCurrentContextState(ctx)
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('current_context', JSON.stringify(ctx))
      }
    } catch {}
  }

  // Public routes that don't need authentication or dashboard layout
  const publicRoutes = ["/", "/login", "/signup", "/pricing", "/accept-invite"]
  const authFlowRoutes = ["/onboarding", "/org-select"]
  const isPublicRoute = publicRoutes.includes(pathname || "")
  const isAuthFlowRoute = authFlowRoutes.includes(pathname || "")
  const isAuthenticated = !!user

  return (
    <AuthContext.Provider 
      value={{ 
        isAuthenticated, 
        user, 
        userProfile, 
        login, 
        signup, 
        logout, 
        loading,
        currentContext,
        setCurrentContext,
        refreshProfile,
        forceLogout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

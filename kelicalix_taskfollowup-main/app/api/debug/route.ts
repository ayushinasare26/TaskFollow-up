import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

function isSuperAdmin(email: string): boolean {
  const superEmail = process.env.SUPER_ADMIN_EMAIL
  return !!superEmail && email === superEmail
}

/**
 * SECURITY: Debug endpoint restricted to super-admin only.
 * Requires valid auth token + super-admin email check.
 * Rate limited to prevent abuse.
 */
export async function GET(request: Request) {
  try {
    // OWASP: Rate limit sensitive endpoints aggressively
    const rl = rateLimit(request, { name: 'debug:GET', ...RATE_LIMITS.SENSITIVE })
    if (rl) return rl

    // OWASP: Require authentication
    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // OWASP: Restrict to super-admin only (configured via SUPER_ADMIN_EMAIL env var)
    if (!isSuperAdmin(user.email || '')) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const serviceClient = createServiceRoleClient()

    // Get ALL task_assignees
    const { data: allAssignees, error: allAssigneesError } = await serviceClient
      .from('task_assignees')
      .select('*')
      .order('assigned_at', { ascending: false })
      .limit(30)

    // Get recent tasks with their assignees
    const { data: tasks, error: tasksError } = await serviceClient
      .from('tasks')
      .select(`
        id,
        title,
        created_by,
        college_id,
        created_at,
        task_assignees(id, user_id, role, college_id)
      `)
      .order('created_at', { ascending: false })
      .limit(15)

    // Get all user profiles (redact email for safety)
    const { data: profiles, error: profilesError } = await serviceClient
      .from('user_profiles')
      .select('id, username, full_name, college_id')

    // Get workspace members with profiles
    const { data: workspaceMembers, error: workspaceMembersError } = await serviceClient
      .from('workspace_members')
      .select(`
        id, user_id, workspace_id, role,
        user_profiles(id, username, full_name, avatar_url)
      `)

    return NextResponse.json({
      allAssignees: { count: allAssignees?.length || 0, data: allAssignees, error: allAssigneesError?.message },
      tasks: { count: tasks?.length || 0, data: tasks, error: tasksError?.message },
      profiles: { count: profiles?.length || 0, data: profiles, error: profilesError?.message },
      workspaceMembers: { count: workspaceMembers?.length || 0, data: workspaceMembers, error: workspaceMembersError?.message },
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

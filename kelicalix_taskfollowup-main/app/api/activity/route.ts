import { NextResponse } from "next/server"
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from "@/lib/supabase"
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit"

// GET - Fetch activity feed
export async function GET(request: Request) {
  try {
    // OWASP: Rate limit read endpoints
    const rl = rateLimit(request, { name: 'activity:GET', ...RATE_LIMITS.READ })
    if (rl) return rl

    const supabase = createServerSupabaseClientFromHeaders(new Headers(request.headers))
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const url = new URL(request.url)
    const orgId = url.searchParams.get('orgId')
    const workspaceId = url.searchParams.get('workspaceId')
    const taskId = url.searchParams.get('taskId')
    const limit = parseInt(url.searchParams.get('limit') || '50')
    const offset = parseInt(url.searchParams.get('offset') || '0')

    const serviceClient = createServiceRoleClient()

    // Get user's org if not provided
    let targetOrgId = orgId
    if (!targetOrgId) {
      const { data: membership } = await serviceClient
        .from('org_members')
        .select('org_id')
        .eq('user_id', user.id)
        .limit(1)
        .single()
      targetOrgId = membership?.org_id
    }

    if (!targetOrgId) {
      return NextResponse.json({ error: "No organization found" }, { status: 400 })
    }

    let query = serviceClient
      .from('activity_log')
      .select(`
        id,
        org_id,
        workspace_id,
        task_id,
        user_id,
        action,
        entity_type,
        entity_id,
        metadata,
        created_at,
        user_profiles!activity_log_user_id_fkey(
          id,
          username,
          full_name,
          avatar_url
        ),
        tasks(id, title),
        workspaces(id, name)
      `)
      .eq('org_id', targetOrgId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (workspaceId) {
      query = query.eq('workspace_id', workspaceId)
    }

    if (taskId) {
      query = query.eq('task_id', taskId)
    }

    const { data: activities, error } = await query

    if (error) {
      console.error('Error fetching activity:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ activities })
  } catch (error) {
    console.error("Error fetching activity:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

// Helper function to log activity (can be imported by other routes)
export async function logActivity(params: {
  orgId: string
  workspaceId?: string
  taskId?: string
  userId: string
  action: string
  entityType: string
  entityId?: string
  metadata?: Record<string, any>
}) {
  const serviceClient = createServiceRoleClient()
  
  const { error } = await serviceClient.from('activity_log').insert({
    org_id: params.orgId,
    workspace_id: params.workspaceId || null,
    task_id: params.taskId || null,
    user_id: params.userId,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId || null,
    metadata: params.metadata || {},
  })

  if (error) {
    console.error('Error logging activity:', error)
  }
}
